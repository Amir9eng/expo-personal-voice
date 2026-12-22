# How expo-personal-voice works

Notes for reading the Swift in `ios/`, written for someone who knows TypeScript.

| File | What it does |
|---|---|
| `ExpoPersonalVoiceModule.swift` | What JS can call |
| `Speaker.swift` | Says things out loud, and tells JS when each word starts and when it's done |
| `Utterances.swift` | Builds what Apple speaks, lists the voices, asks for permission |
| `SpeechFile.swift` | Speaks into an audio file instead |
| `VoiceRecords.swift` | The options JS sends, and the errors |

## 1. Turning a delegate into a promise

Apple's speech synthesizer doesn't return anything when you call `speak()`. It calls you back later, through a **delegate**: an object with methods like `didStart`, `willSpeakRangeOfSpeechString` and `didFinish`. It's like passing an object full of event handlers.

JS wants a promise that resolves when the speech is done. So `Speaker` keeps a dictionary of waiting callers, keyed by the utterance (the thing being said):

```swift
return await withCheckedContinuation { done in
  waiting[ObjectIdentifier(utterance)] = (id, done)
  synthesizer.speak(utterance)
}
```

A **continuation** is the `resolve` function of a `new Promise((resolve) => …)`. `didFinish` finds it in the dictionary and calls `done.resume(returning: "finished")`. Each continuation must be resumed exactly once: never is a promise that hangs forever, twice is a crash.

One trap: `stopSpeaking` only reports the utterance that was playing. The ones queued behind it are dropped without a callback. So `stop()` resumes every waiting continuation itself, with `"stopped"`.

## 2. One thread for the speaker

`Speaker` is marked `@MainActor`: everything in it runs on the main thread, one thing at a time, so the dictionary needs no lock. Apple's callbacks come from other threads, so they're `nonisolated` and hop over with `Task { @MainActor in … }`.

The first build warned: *converting `@MainActor () -> Bool` to `() throws -> Bool` loses global actor 'MainActor'*. I had written `AsyncFunction("pause") { @MainActor () -> Bool in … }`, but Expo stores the closure as an ordinary function, which drops the "run on the main thread" part. Then `pause()` could have touched the synthesizer from any thread. The fix is an `async` closure that `await`s the speaker: `await` really goes to the main thread and back.

## 3. Heard with the silent switch on

iOS decides what an app's sound does through its **audio session**. The default category goes quiet with the silent switch. For someone who talks through the app, that would mute their voice. So, before speaking:

```swift
try session.setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
try session.setActive(true)
```

- `.playback`: plays with the silent switch on.
- `.spokenAudio`: tells iOS it's speech, not music.
- `.duckOthers`: other audio gets quieter while we talk.

When nothing is left to say, `setActive(false, options: .notifyOthersOnDeactivation)` tells other apps they can be loud again.

## 4. Word positions are JS string positions

`willSpeakRangeOfSpeechString` gives an `NSRange`, counted in UTF-16 code units. JS strings are UTF-16 too, so `text.slice(start, start + length)` gives exactly the word, even with emoji in the text. A Swift `String` counts differently (by visible characters), so the range is passed on untouched.

## 5. Speaking into a file

`synthesizer.write(utterance) { buffer in … }` gives the sound in small pieces (buffers) on a background thread, and an empty buffer at the end. The file is created with the first piece, because only then is the sample rate known. `AVAudioFile` finishes the file when it's released.

It uses its own synthesizer, so a voice note being made never mixes with what's being said out loud. The pieces arrive on another thread, so the file and the frame count sit behind a lock.

I wasn't sure Apple would allow writing a Personal Voice to a file. It does: a voice note in my own voice played fine on WhatsApp.

## 6. Making the example

The example is a small talk board (AAC). Things learned while testing it on a phone:

- The first version had the text box at the bottom: the keyboard covered it.
- The second put typing behind a "Type" tab, off the screen to the right. Nobody would find it.
- The third types straight into the sentence bar at the top, like the "To" field of an email. Return makes a chip, Backspace on an empty bar removes one.
- Tile colours follow the Fitzgerald key, the colour code most talk boards use: people yellow, actions green, feelings blue, things orange, social words pink.
