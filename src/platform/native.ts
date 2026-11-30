import { AppLauncher } from '@capacitor/app-launcher'
import type { PluginListenerHandle } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { TextToSpeech } from '@capacitor-community/text-to-speech'
import { setShareAdapter } from '../services/share/platform'
import { setSpeechEngine, type RecognitionErrorCode, type SpeechEngine } from '../services/speech/recognition'
import { ZubaanSpeech } from './nativeSpeech'
import { setSynthesisAdapter } from '../services/speech/synthesis'

function mapError(code: string | undefined): RecognitionErrorCode {
  if (code === 'not-allowed') return 'not-allowed'
  if (code === 'unsupported' || code === 'language') return 'unsupported'
  return 'other'
}

/**
 * Zubaan's own native recogniser (Android SpeechRecognizer / iOS SFSpeechRecognizer). The plugin keeps
 * restarting utterances until stop(); finished utterances arrive as "final", the current one as "partial",
 * and real microphone loudness as "level" for the waveform.
 */
export const nativeSpeechEngine: SpeechEngine = {
  name: 'zubaan-native-speech',
  exclusiveMic: true,
  isSupported: () => true,
  start(lang, handlers) {
    let stopped = false
    let committed = ''
    let current = ''
    const listeners: PluginListenerHandle[] = []

    const boot = async () => {
      listeners.push(
        await ZubaanSpeech.addListener('partial', ({ text }) => {
          if (stopped) return
          current = text
          handlers.onResult(committed, current)
        }),
        await ZubaanSpeech.addListener('final', ({ text }) => {
          if (stopped) return
          committed = `${committed} ${text}`.trim()
          current = ''
          handlers.onResult(committed, '')
        }),
        await ZubaanSpeech.addListener('level', ({ level }) => {
          if (!stopped) handlers.onLevel?.(level)
        }),
        await ZubaanSpeech.addListener('error', ({ code }) => {
          if (!stopped) handlers.onError(mapError(code))
        }),
      )
      if (stopped) {
        listeners.forEach((l) => void l.remove())
        return
      }
      try {
        await ZubaanSpeech.start({ language: lang, preferOffline: true })
      } catch (error) {
        if (!stopped) handlers.onError(mapError((error as { code?: string }).code))
      }
    }

    void boot().catch(() => handlers.onError('other'))

    return {
      stop: () => {
        if (stopped) return
        stopped = true
        if (current) {
          committed = `${committed} ${current}`.trim()
          current = ''
        }
        handlers.onResult(committed, '')
        void ZubaanSpeech.stop().catch(() => undefined)
        listeners.forEach((l) => void l.remove())
        handlers.onEnd?.()
      },
    }
  },
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image'))
    reader.readAsDataURL(blob)
  })
}

export function installNativeAdapters(): void {
  setSpeechEngine(nativeSpeechEngine)

  setSynthesisAdapter({
    speak: (text, lang, rate) => TextToSpeech.speak({ text, lang, rate, pitch: 1, volume: 1, category: 'playback' }),
    stop: () => TextToSpeech.stop(),
  })

  setShareAdapter({
    saveImage: async (fileName, blob) => {
      const written = await Filesystem.writeFile({ path: fileName, data: await blobToBase64(blob), directory: Directory.Cache })
      await Share.share({ title: fileName, files: [written.uri], dialogTitle: 'Zubaan receipt' })
    },
    shareSheet: async (text, fileName, blob) => {
      const written = await Filesystem.writeFile({ path: fileName, data: await blobToBase64(blob), directory: Directory.Cache })
      await Share.share({ text, files: [written.uri], dialogTitle: 'Zubaan' })
    },
    openUrl: async (url) => {
      try {
        await AppLauncher.openUrl({ url })
      } catch {
        const text = new URL(url).searchParams.get('text') ?? url
        await Share.share({ text, dialogTitle: 'Share agreement' })
      }
    },
  })
}
