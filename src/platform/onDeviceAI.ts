import { Capacitor, registerPlugin } from '@capacitor/core'

export type OnDeviceStatus = 'available' | 'downloadable' | 'downloading' | 'unavailable'

export type NativeAIEngine = 'apple-intelligence' | 'gemini-nano' | 'none'

export interface OnDeviceAvailability {
  status: OnDeviceStatus
  engine: NativeAIEngine
  /** Machine-readable reason when unavailable, e.g. deviceNotEligible, appleIntelligenceNotEnabled, aicoreMissing. */
  reason?: string
}

export interface GenerateOptions {
  instructions: string
  prompt: string
  temperature?: number
  maxOutputTokens?: number
}

/**
 * Native bridge to the phone's own language model:
 * iOS → Apple Foundation Models (Apple Intelligence), Android → Gemini Nano via ML Kit GenAI / AICore.
 * Also owns the Android foreground service that keeps the microphone alive in the background.
 */
export interface OnDeviceAIPlugin {
  availability(): Promise<OnDeviceAvailability>
  download(): Promise<OnDeviceAvailability>
  generate(options: GenerateOptions): Promise<{ text: string }>
  startListeningService(options: { title: string; body: string }): Promise<void>
  stopListeningService(): Promise<void>
}

export const OnDeviceAI = registerPlugin<OnDeviceAIPlugin>('OnDeviceAI')

export function hasNativeAI(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('OnDeviceAI')
}
