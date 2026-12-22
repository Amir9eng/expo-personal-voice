import { CodedError } from 'expo';

import type {
  AuthorizationStatus,
  GetVoicesOptions,
  SpeakCallbacks,
  SpeakOptions,
  SpeakResult,
  SynthesizeOptions,
  Voice,
} from './ExpoPersonalVoice.types';
import NativeModule, { type NativeSpeakOptions } from './ExpoPersonalVoiceModule';

export * from './ExpoPersonalVoice.types';

/** `true` on iOS 17 and later, where people can record a Personal Voice. */
export function isPersonalVoiceSupported(): boolean {
  return NativeModule?.isPersonalVoiceSupported() ?? false;
}

export function getAuthorizationStatus(): AuthorizationStatus {
  return NativeModule?.getAuthorizationStatus() ?? 'unsupported';
}

/**
 * Asks the user if this app may speak with their Personal Voice. iOS shows its alert only once; after that this
 * answers at once with the saved choice.
 */
export async function requestAuthorization(): Promise<AuthorizationStatus> {
  return (await NativeModule?.requestAuthorization()) ?? 'unsupported';
}

/** Every voice on the device. A Personal Voice is only in the list after `requestAuthorization()` said yes. */
export async function getVoices({ language }: GetVoicesOptions = {}): Promise<Voice[]> {
  const voices = (await NativeModule?.getVoices()) ?? [];
  if (!language) return voices;
  const prefix = language.toLowerCase();
  return voices.filter((voice) => voice.language.toLowerCase().startsWith(prefix));
}

/** The user's own voices. Empty until they recorded one and allowed this app to use it. */
export async function getPersonalVoices(): Promise<Voice[]> {
  return (await getVoices()).filter((voice) => voice.isPersonal);
}

const callbacks = new Map<string, SpeakCallbacks>();
let nextId = 0;

NativeModule?.addListener('onSpeechStart', ({ id }) => callbacks.get(id)?.onStart?.());
NativeModule?.addListener('onSpeechWord', ({ id, start, length }) =>
  callbacks.get(id)?.onWord?.({ start, length })
);

/**
 * Says the text out loud, also with the silent switch on. Resolves when it's done: `finished`, or `stopped` if
 * `stop()` came first. Calls made while speaking wait their turn.
 */
export async function speak(
  text: string,
  { onStart, onWord, ...options }: SpeakOptions & SpeakCallbacks = {}
): Promise<SpeakResult> {
  const id = `speech-${++nextId}`;
  callbacks.set(id, { onStart, onWord });
  try {
    return await native().speak(text, nativeOptions(options), id);
  } finally {
    callbacks.delete(id);
  }
}

/** Stops now, and drops everything that was waiting to be said. */
export async function stop(): Promise<void> {
  await NativeModule?.stop();
}

/** Pauses after the current word. Returns `false` if nothing was playing. */
export async function pause(): Promise<boolean> {
  return (await NativeModule?.pause()) ?? false;
}

export async function resume(): Promise<boolean> {
  return (await NativeModule?.resume()) ?? false;
}

export async function isSpeaking(): Promise<boolean> {
  return (await NativeModule?.isSpeaking()) ?? false;
}

/**
 * Speaks into an audio file instead of the speaker, and returns its `file://` uri in the cache folder. Share it as
 * a voice message, or play it later. Nothing is heard while it's made.
 */
export async function synthesizeToFile(
  text: string,
  { format = 'm4a', ...options }: SynthesizeOptions = {}
): Promise<string> {
  return await native().synthesizeToFile(text, nativeOptions(options), format);
}

function nativeOptions(options: SpeakOptions): NativeSpeakOptions {
  return {
    voiceId: options.voiceId ?? null,
    rate: options.rate ?? 1,
    pitch: options.pitch ?? 1,
    volume: options.volume ?? 1,
    ssml: options.ssml ?? false,
    duckOthers: options.duckOthers ?? true,
  };
}

function native() {
  if (!NativeModule) {
    throw new CodedError('ERR_UNAVAILABLE', 'expo-personal-voice is only available on iOS.');
  }
  return NativeModule;
}
