import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export interface ZubaanSpeechPlugin {
  available(): Promise<{ available: boolean; onDevice?: boolean }>
  start(options: { language: string; preferOffline: boolean }): Promise<void>
  stop(): Promise<void>
  /**
   * WAV (16 kHz mono PCM16) of everything the plugin recorded since the last takeAudio()/discardAudio(),
   * then clears it. Audio accumulates across start()/stop() cycles. Clips up to ~2 MB of PCM (~65 s) come
   * back as base64; longer ones as `path`, an absolute file path to a WAV in the cache dir that the caller
   * must read and delete. Neither is set (or base64 is null) when nothing was recorded, e.g. Android < 13
   * or when the recogniser refused Zubaan's own audio source.
   */
  takeAudio(): Promise<{ base64?: string | null; path?: string; sampleRate: number }>
  /** Clears the recorded audio without returning it. */
  discardAudio(): Promise<void>
  addListener(event: 'partial' | 'final', listener: (data: { text: string }) => void): Promise<PluginListenerHandle>
  addListener(event: 'level', listener: (data: { level: number }) => void): Promise<PluginListenerHandle>
  addListener(event: 'error', listener: (data: { code: string }) => void): Promise<PluginListenerHandle>
}

/**
 * Native speech recognition owned by Zubaan: Android SpeechRecognizer / iOS SFSpeechRecognizer,
 * preferring on-device recognition and streaming real microphone loudness for the waveform.
 */
export const ZubaanSpeech = registerPlugin<ZubaanSpeechPlugin>('ZubaanSpeech')
