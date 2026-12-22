# expo-personal-voice

**Let your app speak with the user's own voice.** People who may lose their ability to speak, for example because of ALS, can record their voice on their iPhone with Apple's Personal Voice. This package lets an Expo or React Native app talk with it, if they allow it. It works with Apple's other voices too.

```tsx
import { getPersonalVoices, requestAuthorization, speak } from 'expo-personal-voice';

if ((await requestAuthorization()) === 'authorized') {
  const [myVoice] = await getPersonalVoices();
  await speak('Could I have some water, please?', { voiceId: myVoice?.id });
}
```

<img src="https://raw.githubusercontent.com/Amir9eng/expo-personal-voice/main/docs/say-it.png" width="260" alt="The example app: a talk board with colour-coded word tiles, a sentence bar where the part being spoken is outlined, and a big Speak button" />

- **The user's own voice**, or any voice on the device.
- **Heard with the silent switch on.** For someone who talks through your app, it's their voice, not a sound effect. Music gets quieter while it speaks, then comes back.
- **Word by word:** a callback for each word, to highlight it as it's said.
- **Save it as a file** (m4a or wav) to send as a voice message. This works with a Personal Voice too.
- Stop, pause and resume. Speech queues up if you call `speak()` while it's talking.
- No config plugin or Info.plist key needed. Fully typed.

| Platform | Supported |
|---|---|
| iOS 17+ | ✅ Personal Voice and all other voices |
| iOS 16.4 – 16.x | Other voices work. Personal Voice status is `unsupported` |
| iOS Simulator | Other voices work. There's no Personal Voice to record there |
| Android, web | `speak()` rejects with `ERR_UNAVAILABLE`, the rest returns empty or `unsupported` |

You need a [development build](https://docs.expo.dev/develop/development-builds/introduction/); it doesn't work in Expo Go.

## Installation

```bash
npx expo install expo-personal-voice
npx expo run:ios --device
```

## Before you start: record a Personal Voice

On the iPhone: **Settings → Accessibility → Personal Voice → Create a Personal Voice**. Read the phrases out loud in a quiet room. iOS then prepares the voice on the device, best with the iPhone locked and charging. Until it's ready, it isn't listed.

## Usage

### Ask, then find the voice

```ts
import { getAuthorizationStatus, getPersonalVoices, requestAuthorization } from 'expo-personal-voice';

getAuthorizationStatus(); // 'notDetermined' | 'denied' | 'unsupported' | 'authorized'

const status = await requestAuthorization(); // iOS asks once. After that, the saved answer comes back at once.
const voices = await getPersonalVoices(); // [] until they allowed it, or if they haven't recorded one
```

If the answer is `denied`, tell the user where to change it: Settings → Accessibility → Personal Voice → Allow Apps to Request to Use.

### Speak

```ts
const result = await speak('I would like to go outside', {
  voiceId: voice.id,
  rate: 1, //    1 is normal speed, 0.5 half, 2 double
  pitch: 1, //   0.5 to 2
  onWord: ({ start, length }) => highlight(start, length), // text.slice(start, start + length) is the word
});
// 'finished', or 'stopped' if stop() came first

await stop(); // also drops anything that was waiting to be said
await pause(); // after the current word
await resume();
```

Set `duckOthers: false` to play along with other audio instead of making it quieter. For pauses, emphasis and pronunciation, pass [SSML](https://www.w3.org/TR/speech-synthesis11/) and `ssml: true`.

### Other voices

```ts
const english = await getVoices({ language: 'en' });
// [{ id, name, language: 'en-GB', quality: 'default' | 'enhanced' | 'premium', isPersonal, isNovelty }]
```

`enhanced` and `premium` voices sound better, but users have to download them in Settings → Accessibility → Spoken Content → Voices first.

### Save as a voice message

```ts
import * as Sharing from 'expo-sharing';

const uri = await synthesizeToFile('Happy birthday! I love you.', { voiceId: voice.id });
await Sharing.shareAsync(uri, { mimeType: 'audio/mp4' });
```

Nothing is heard while the file is made. It goes to the cache folder, so copy it somewhere else to keep it. `format: 'wav'` gives an uncompressed file.

## API

| Function | Returns |
|---|---|
| `isPersonalVoiceSupported()` | `true` on iOS 17 and later |
| `getAuthorizationStatus()` | `AuthorizationStatus` |
| `requestAuthorization()` | `Promise<AuthorizationStatus>` |
| `getVoices({ language? })` | `Promise<Voice[]>` |
| `getPersonalVoices()` | `Promise<Voice[]>`, only the user's own |
| `speak(text, { voiceId?, rate?, pitch?, volume?, ssml?, duckOthers?, onStart?, onWord? })` | `Promise<'finished' \| 'stopped'>` |
| `stop()`, `pause()`, `resume()`, `isSpeaking()` | |
| `synthesizeToFile(text, { format?, ...speak options })` | `Promise<string>`, a `file://` uri |

### Errors

Every error has a `code`:

| Code | Why |
|---|---|
| `ERR_UNAVAILABLE` | Android or web |
| `ERR_VOICE_NOT_FOUND` | No voice with that id. A Personal Voice is only there after the user allowed it |
| `ERR_INVALID_SSML` | `ssml: true`, but the markup couldn't be read |
| `ERR_AUDIO_SESSION` | iOS wouldn't start the audio, for example during a phone call |
| `ERR_NOTHING_WRITTEN` | The voice produced no sound, so no file was made |
| `ERR_FILE_WRITE`, `ERR_INVALID_FORMAT` | The file couldn't be written, or the format isn't `m4a` or `wav` |

## Testing

`npm test` runs the JS tests. The Swift side was tested by hand on an iPhone 15 Pro with iOS 27.2: a Personal Voice, Apple's voices, the silent switch, music getting quieter, stopping, and voice notes sent over WhatsApp.

## Example app

`example/` is **Say it**, a small talk board like the ones people who can't speak use: tap words in colour-coded categories to build a sentence, or type it, and say it with your own voice. Words light up as they're spoken, and the sentence can be sent as a voice note.

```bash
cd example
npm install
npx expo run:ios --device
```

## License

MIT
