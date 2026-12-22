import { NativeModule, requireOptionalNativeModule } from 'expo';

import type { AuthorizationStatus, SpeakResult, Voice } from './ExpoPersonalVoice.types';

export type NativeEvents = {
  onSpeechStart(event: { id: string }): void;
  onSpeechWord(event: { id: string; start: number; length: number }): void;
  onSpeechDone(event: { id: string; result: SpeakResult }): void;
};

export type NativeSpeakOptions = {
  voiceId: string | null;
  rate: number;
  pitch: number;
  volume: number;
  ssml: boolean;
  duckOthers: boolean;
};

declare class ExpoPersonalVoiceModule extends NativeModule<NativeEvents> {
  isPersonalVoiceSupported(): boolean;
  getAuthorizationStatus(): AuthorizationStatus;
  requestAuthorization(): Promise<AuthorizationStatus>;
  getVoices(): Promise<Voice[]>;
  speak(text: string, options: NativeSpeakOptions, id: string): Promise<SpeakResult>;
  stop(): Promise<void>;
  pause(): Promise<boolean>;
  resume(): Promise<boolean>;
  isSpeaking(): Promise<boolean>;
  synthesizeToFile(text: string, options: NativeSpeakOptions, format: string): Promise<string>;
}

// `null` on Android and web, so importing the package never crashes there.
export default requireOptionalNativeModule<ExpoPersonalVoiceModule>('ExpoPersonalVoice');
