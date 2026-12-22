import ExpoModulesCore

public class ExpoPersonalVoiceModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExpoPersonalVoice")

    Events("onSpeechStart", "onSpeechWord", "onSpeechDone")

    OnCreate { [weak self] in
      let send: (String, [String: Any]) -> Void = { event, payload in self?.sendEvent(event, payload) }
      Task { @MainActor in Speaker.shared.send = send }
    }

    OnDestroy {
      Task { @MainActor in
        Speaker.shared.stop()
        Speaker.shared.send = nil
      }
    }

    Function("isPersonalVoiceSupported") { () -> Bool in
      if #available(iOS 17.0, *) { return true }
      return false
    }

    Function("getAuthorizationStatus") { () -> String in
      Voices.authorizationStatus
    }

    AsyncFunction("requestAuthorization") { () async -> String in
      await Voices.requestAuthorization()
    }

    AsyncFunction("getVoices") { () -> [[String: Any]] in
      Voices.all()
    }

    // Speaker lives on the main thread (`@MainActor`). From these `async` closures, `await` hops there and back.
    // A plain `@MainActor` closure isn't enough: Expo stores it as an ordinary function, which drops the guarantee.
    AsyncFunction("speak") { (text: String, options: SpeakOptions, id: String) async throws -> String in
      try await Speaker.shared.speak(text, options, id: id)
    }

    AsyncFunction("stop") { () async in
      await Speaker.shared.stop()
    }

    AsyncFunction("pause") { () async -> Bool in
      await Speaker.shared.pause()
    }

    AsyncFunction("resume") { () async -> Bool in
      await Speaker.shared.resume()
    }

    AsyncFunction("isSpeaking") { () async -> Bool in
      await Speaker.shared.isSpeaking
    }

    AsyncFunction("synthesizeToFile") { (text: String, options: SpeakOptions, format: String) async throws -> String in
      guard format == "m4a" || format == "wav" else { throw InvalidFormatException(format) }
      return try await SpeechFile.write(text, options, format: format).absoluteString
    }
  }
}
