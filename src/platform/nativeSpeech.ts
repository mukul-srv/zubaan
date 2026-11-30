import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export interface ZubaanSpeechPlugin {
  available(): Promise<{ available: boolean; onDevice?: boolean }>
  start(options: { language: string; preferOffline: boolean }): Promise<void>
  stop(): Promise<void>
  addListener(event: 'partial' | 'final', listener: (data: { text: string }) => void): Promise<PluginListenerHandle>
  addListener(event: 'level', listener: (data: { level: number }) => void): Promise<PluginListenerHandle>
  addListener(event: 'error', listener: (data: { code: string }) => void): Promise<PluginListenerHandle>
}

/**
 * Native speech recognition owned by Zubaan: Android SpeechRecognizer / iOS SFSpeechRecognizer,
 * preferring on-device recognition and streaming real microphone loudness for the waveform.
 */
export const ZubaanSpeech = registerPlugin<ZubaanSpeechPlugin>('ZubaanSpeech')
