/**
 * Whether this app may use the user's Personal Voice.
 * - `notDetermined`: not asked yet. Call `requestAuthorization()`.
 * - `denied`: the user said no. They can change it in Settings → Accessibility → Personal Voice.
 * - `unsupported`: this device or iOS version has no Personal Voice (Simulator, iOS 16, Android, web).
 */
export type AuthorizationStatus = 'notDetermined' | 'denied' | 'unsupported' | 'authorized';

export type Voice = {
  /** Pass it to `speak()` as `voiceId`. */
  id: string;
  name: string;
  /** BCP 47, like `en-US`. */
  language: string;
  /** `enhanced` and `premium` voices sound better but must be downloaded in Settings first. */
  quality: 'default' | 'enhanced' | 'premium';
  /** The user's own voice, recorded on their iPhone. Only listed once they allowed this app to use it. */
  isPersonal: boolean;
  /** A fun voice, like a robot or a bubble. Usually not what you want for talking. */
  isNovelty: boolean;
};

export type GetVoicesOptions = {
  /** Only voices whose language starts with this, like `en` or `en-GB`. */
  language?: string;
};

export type SpeakOptions = {
  /** A voice from `getVoices()`. Default: the system voice for the current language. */
  voiceId?: string;
  /** 1 is normal speed, 0.5 half, 2 double. */
  rate?: number;
  /** 0.5 (low) to 2 (high). Default 1. */
  pitch?: number;
  /** 0 to 1. Default 1. */
  volume?: number;
  /** The text is SSML markup, for pauses, emphasis and pronunciation. `pitch` doesn't apply then. */
  ssml?: boolean;
  /** Make other audio quieter while speaking (`true`, default), or play along with it (`false`). */
  duckOthers?: boolean;
};

export type SpeakCallbacks = {
  onStart?(): void;
  /** Called before each word. `text.slice(start, start + length)` is the word. */
  onWord?(word: { start: number; length: number }): void;
};

/** `finished`: everything was said. `stopped`: `stop()` came first. */
export type SpeakResult = 'finished' | 'stopped';

export type SynthesizeOptions = SpeakOptions & {
  /** `m4a` (default) is small and plays everywhere. `wav` is bigger and uncompressed. */
  format?: 'm4a' | 'wav';
};
