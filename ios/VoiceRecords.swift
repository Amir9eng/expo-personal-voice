import ExpoModulesCore

// What JS sends in. `Record` turns a JS object into a Swift struct, and checks the types on the way.

struct SpeakOptions: Record {
  @Field var voiceId: String?
  /// 1 is normal speed, 0.5 half, 2 double.
  @Field var rate: Double = 1
  /// 0.5 (low) to 2 (high). 1 is the voice's own pitch.
  @Field var pitch: Double = 1
  @Field var volume: Double = 1
  /// The text is SSML markup.
  @Field var ssml: Bool = false
  /// Make other apps' audio quieter while speaking (`true`), or play along with it (`false`).
  @Field var duckOthers: Bool = true
}

// Errors. JS `error.code` comes from the class name: VoiceNotFoundException → "ERR_VOICE_NOT_FOUND".

final class VoiceNotFoundException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "There's no voice '\(param)' on this device. A Personal Voice is only listed after the user allowed it."
  }
}

final class InvalidSsmlException: Exception, @unchecked Sendable {
  override var reason: String { "The SSML markup couldn't be read." }
}

final class AudioSessionException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "The audio couldn't start: \(param)" }
}

final class NothingWrittenException: Exception, @unchecked Sendable {
  override var reason: String { "The voice produced no sound, so no file was written." }
}

final class FileWriteException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "The audio file couldn't be written: \(param)" }
}

final class InvalidFormatException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "'\(param)' isn't a format. Use 'm4a' or 'wav'." }
}
