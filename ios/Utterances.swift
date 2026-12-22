import AVFoundation

enum Utterances {
  /// Builds what Apple speaks: the text, the voice and how it sounds.
  static func make(_ text: String, _ options: SpeakOptions) throws -> AVSpeechUtterance {
    let utterance: AVSpeechUtterance
    if options.ssml {
      // SSML: text with tags for pauses, emphasis and pronunciation. Apple returns nil for markup it can't read.
      guard let parsed = AVSpeechUtterance(ssmlRepresentation: text) else { throw InvalidSsmlException() }
      utterance = parsed
    } else {
      utterance = AVSpeechUtterance(string: text)
    }

    if let voiceId = options.voiceId {
      guard let voice = AVSpeechSynthesisVoice(identifier: voiceId) else { throw VoiceNotFoundException(voiceId) }
      utterance.voice = voice
    }

    // JS speaks in multiples of normal speed (1 = normal), like expo-speech. Apple uses 0 to 1, with 0.5 as normal.
    let rate = Float(options.rate) * AVSpeechUtteranceDefaultSpeechRate
    utterance.rate = min(max(rate, AVSpeechUtteranceMinimumSpeechRate), AVSpeechUtteranceMaximumSpeechRate)
    utterance.pitchMultiplier = Float(min(max(options.pitch, 0.5), 2))
    utterance.volume = Float(min(max(options.volume, 0), 1))
    return utterance
  }
}

enum Voices {
  static func all() -> [[String: Any]] {
    AVSpeechSynthesisVoice.speechVoices().map { voice in
      var isPersonal = false
      var isNovelty = false
      if #available(iOS 17.0, *) {
        isPersonal = voice.voiceTraits.contains(.isPersonalVoice)
        isNovelty = voice.voiceTraits.contains(.isNoveltyVoice)
      }
      return [
        "id": voice.identifier,
        "name": voice.name,
        "language": voice.language,
        "quality": quality(voice.quality),
        "isPersonal": isPersonal,
        "isNovelty": isNovelty,
      ]
    }
  }

  private static func quality(_ quality: AVSpeechSynthesisVoiceQuality) -> String {
    switch quality {
    case .enhanced: "enhanced"
    case .premium: "premium"
    default: "default"
    }
  }

  // Personal Voice exists from iOS 17. Before that there's nothing to ask for.

  static var authorizationStatus: String {
    guard #available(iOS 17.0, *) else { return "unsupported" }
    return name(AVSpeechSynthesizer.personalVoiceAuthorizationStatus)
  }

  /// Shows Apple's "Allow this app to use your Personal Voice?" alert, once. After that it answers at once.
  static func requestAuthorization() async -> String {
    guard #available(iOS 17.0, *) else { return "unsupported" }
    return name(await AVSpeechSynthesizer.requestPersonalVoiceAuthorization())
  }

  @available(iOS 17.0, *)
  private static func name(_ status: AVSpeechSynthesizer.PersonalVoiceAuthorizationStatus) -> String {
    switch status {
    case .authorized: "authorized"
    case .denied: "denied"
    case .unsupported: "unsupported"
    case .notDetermined: "notDetermined"
    @unknown default: "unsupported"
    }
  }
}
