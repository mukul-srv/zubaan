import { AppLauncher } from '@capacitor/app-launcher'
import type { PluginListenerHandle } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { SpeechRecognition } from '@capacitor-community/speech-recognition'
import { TextToSpeech } from '@capacitor-community/text-to-speech'
import { setShareAdapter } from '../services/share/platform'
import { setSpeechEngine, type SpeechEngine } from '../services/speech/recognition'
import { setSynthesisAdapter } from '../services/speech/synthesis'

const RESTART_DELAY_MS = 250

/**
 * Native recogniser (Android SpeechRecognizer / iOS SFSpeechRecognizer). Each native session ends
 * after a pause, so it is restarted until stop() and partial results are committed between sessions.
 */
export const nativeSpeechEngine: SpeechEngine = {
  name: 'capacitor-speech',
  exclusiveMic: true,
  isSupported: () => true,
  start(lang, handlers) {
    let stopped = false
    let committed = ''
    let current = ''
    const listeners: PluginListenerHandle[] = []

    const commit = () => {
      if (!current) return
      committed = `${committed} ${current}`.trim()
      current = ''
    }

    const listen = async () => {
      if (stopped) return
      try {
        await SpeechRecognition.start({ language: lang, partialResults: true, popup: false, maxResults: 1 })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (/permission/i.test(message)) {
          stopped = true
          handlers.onError('not-allowed')
        } else if (!stopped) {
          setTimeout(() => void listen(), RESTART_DELAY_MS * 2)
        }
      }
    }

    const boot = async () => {
      const { available } = await SpeechRecognition.available().catch(() => ({ available: false }))
      if (!available) {
        handlers.onError('unsupported')
        return
      }
      let permission = await SpeechRecognition.checkPermissions()
      if (permission.speechRecognition !== 'granted') permission = await SpeechRecognition.requestPermissions()
      if (permission.speechRecognition !== 'granted') {
        handlers.onError('not-allowed')
        return
      }
      listeners.push(
        await SpeechRecognition.addListener('partialResults', (data) => {
          if (stopped) return
          current = data.matches?.[0] ?? current
          handlers.onResult(committed, current)
        }),
      )
      listeners.push(
        await SpeechRecognition.addListener('listeningState', (data) => {
          if (data.status !== 'stopped') return
          commit()
          handlers.onResult(committed, '')
          if (stopped) handlers.onEnd?.()
          else setTimeout(() => void listen(), RESTART_DELAY_MS)
        }),
      )
      if (stopped) {
        listeners.forEach((l) => void l.remove())
        return
      }
      await listen()
    }

    void boot().catch(() => handlers.onError('other'))

    return {
      stop: () => {
        if (stopped) return
        stopped = true
        commit()
        handlers.onResult(committed, '')
        void SpeechRecognition.stop().catch(() => undefined)
        listeners.forEach((l) => void l.remove())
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
