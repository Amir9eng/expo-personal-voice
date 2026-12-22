import AVFoundation
import os

/// Speaks into a file instead of the speaker, for example to send it as a voice message.
///
/// Apple hands over the sound in small pieces (buffers) on a background thread. An empty piece means "that's all".
final class SpeechFile: @unchecked Sendable {
  // A synthesizer of its own, so a file being written never mixes with what's being said out loud.
  // `@unchecked Sendable`: its state only changes inside the lock.
  private let synthesizer = AVSpeechSynthesizer()
  private let state = OSAllocatedUnfairLock(initialState: State())

  private struct State {
    var file: AVAudioFile?
    var frames: AVAudioFramePosition = 0
    var failure: Error?
  }

  static func write(_ text: String, _ options: SpeakOptions, format: String) async throws -> URL {
    let utterance = try Utterances.make(text, options)
    let url = FileManager.default.temporaryDirectory
      .appending(path: "speech-\(UUID().uuidString).\(format)")
    let writer = SpeechFile()  // kept alive by the closure below until Apple is done

    return try await withCheckedThrowingContinuation { done in
      writer.synthesizer.write(utterance) { buffer in
        guard let buffer = buffer as? AVAudioPCMBuffer else { return }
        if buffer.frameLength > 0 {
          writer.append(buffer, to: url, format: format)
          return
        }
        // The last, empty buffer: finish the file.
        let result = writer.close()
        switch result {
        case .success(let frames) where frames > 0: done.resume(returning: url)
        case .success: done.resume(throwing: NothingWrittenException())
        case .failure(let error): done.resume(throwing: error)
        }
      }
    }
  }

  private func append(_ buffer: AVAudioPCMBuffer, to url: URL, format: String) {
    state.withLock { state in
      guard state.failure == nil else { return }
      do {
        if state.file == nil {
          // The file is made with the first piece, because only then do we know the sample rate.
          state.file = try AVAudioFile(
            forWriting: url, settings: Self.settings(format, buffer.format),
            commonFormat: buffer.format.commonFormat, interleaved: buffer.format.isInterleaved)
        }
        try state.file?.write(from: buffer)
        state.frames += AVAudioFramePosition(buffer.frameLength)
      } catch {
        state.failure = FileWriteException(error.localizedDescription)
      }
    }
  }

  private func close() -> Result<AVAudioFramePosition, Error> {
    state.withLock { state in
      state.file = nil  // AVAudioFile finishes writing when it's released
      if let failure = state.failure { return .failure(failure) }
      return .success(state.frames)
    }
  }

  /// m4a (AAC) is small and plays everywhere. wav is bigger but needs no decoding.
  private static func settings(_ format: String, _ source: AVAudioFormat) -> [String: Any] {
    var settings: [String: Any] = [
      AVSampleRateKey: source.sampleRate,
      AVNumberOfChannelsKey: source.channelCount,
    ]
    if format == "wav" {
      settings[AVFormatIDKey] = kAudioFormatLinearPCM
      settings[AVLinearPCMBitDepthKey] = 16
      settings[AVLinearPCMIsFloatKey] = false
      settings[AVLinearPCMIsBigEndianKey] = false
    } else {
      settings[AVFormatIDKey] = kAudioFormatMPEG4AAC
      settings[AVEncoderBitRateKey] = 64_000
    }
    return settings
  }
}
