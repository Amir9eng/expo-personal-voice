import AVFoundation

/// Speaks out loud. One synthesizer for the whole app: Apple queues what it's given and says it in order.
///
/// `@MainActor`: everything here runs on the main thread, one thing at a time, so the dictionary of waiting
/// callers needs no lock. Apple's callbacks arrive on other threads and hop over with `Task { @MainActor in }`.
@MainActor
final class Speaker: NSObject, AVSpeechSynthesizerDelegate {
  static let shared = Speaker()

  /// Set by the module: sends an event to JS.
  var send: ((_ event: String, _ payload: [String: Any]) -> Void)?

  private let synthesizer = AVSpeechSynthesizer()
  private var waiting: [ObjectIdentifier: (id: String, done: CheckedContinuation<String, Never>)] = [:]
  private var duckOthers = true

  override private init() {
    super.init()
    synthesizer.delegate = self
  }

  var isSpeaking: Bool { synthesizer.isSpeaking }

  /// Resolves with "finished" when the text was said, or "stopped" if `stop()` came first.
  func speak(_ text: String, _ options: SpeakOptions, id: String) async throws -> String {
    let utterance = try Utterances.make(text, options)
    try startAudio(duckOthers: options.duckOthers)
    return await withCheckedContinuation { done in
      waiting[ObjectIdentifier(utterance)] = (id, done)
      synthesizer.speak(utterance)
    }
  }

  func stop() {
    synthesizer.stopSpeaking(at: .immediate)
    // Apple only reports the utterance that was playing. The queued ones are dropped silently, so answer them here.
    let all = waiting
    waiting.removeAll()
    for (id, done) in all.values {
      send?("onSpeechDone", ["id": id, "result": "stopped"])
      done.resume(returning: "stopped")
    }
    stopAudio()
  }

  func pause() -> Bool { synthesizer.pauseSpeaking(at: .word) }

  func resume() -> Bool { synthesizer.continueSpeaking() }

  // MARK: Apple's callbacks

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didStart utterance: AVSpeechUtterance) {
    let key = ObjectIdentifier(utterance)
    Task { @MainActor in
      if let id = self.waiting[key]?.id { self.send?("onSpeechStart", ["id": id]) }
    }
  }

  nonisolated func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer, willSpeakRangeOfSpeechString range: NSRange, utterance: AVSpeechUtterance
  ) {
    // NSRange counts UTF-16 units, like JS string indexes, so `text.slice(start, start + length)` works in JS.
    let key = ObjectIdentifier(utterance)
    Task { @MainActor in
      if let id = self.waiting[key]?.id {
        self.send?("onSpeechWord", ["id": id, "start": range.location, "length": range.length])
      }
    }
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
    let key = ObjectIdentifier(utterance)
    Task { @MainActor in self.finish(key, "finished") }
  }

  nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
    let key = ObjectIdentifier(utterance)
    Task { @MainActor in self.finish(key, "stopped") }
  }

  private func finish(_ key: ObjectIdentifier, _ result: String) {
    guard let (id, done) = waiting.removeValue(forKey: key) else { return }
    send?("onSpeechDone", ["id": id, "result": result])
    done.resume(returning: result)
    if waiting.isEmpty { stopAudio() }
  }

  // MARK: Audio session

  /// `.playback` so the voice is heard with the silent switch on: for someone who talks through the app, this IS
  /// their voice. `.spokenAudio` tells iOS it's speech. Other audio gets quieter (ducked) or plays along (mixed).
  private func startAudio(duckOthers: Bool) throws {
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playback, mode: .spokenAudio, options: duckOthers ? [.duckOthers] : [.mixWithOthers])
      try session.setActive(true)
    } catch {
      throw AudioSessionException(error.localizedDescription)
    }
  }

  /// Lets other apps' audio come back to full volume.
  private func stopAudio() {
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }
}
