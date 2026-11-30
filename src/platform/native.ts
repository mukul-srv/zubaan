import { AppLauncher } from '@capacitor/app-launcher'
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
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
 *
 * session.audio() returns the WAV the plugin recorded (Android 13+ / iOS) and clears the plugin's buffer.
 * The plugin accumulates across start()/stop(), so audio() returns everything since the previous take.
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

    const booted = boot().catch(() => handlers.onError('other'))
    let stopDone: Promise<unknown> | null = null
    let audio: Promise<Blob | null> | null = null

    return {
      audio: () => {
        // Only meaningful after stop(); memoised because takeAudio() clears the native buffer.
        if (!stopDone) return Promise.resolve(null)
        const done = stopDone
        audio ??= (async () => {
          try {
            await booted
            await done
            return await takeNativeAudio()
          } catch {
            return null
          }
        })()
        return audio
      },
      stop: () => {
        if (stopped) return
        stopped = true
        if (current) {
          committed = `${committed} ${current}`.trim()
          current = ''
        }
        handlers.onResult(committed, '')
        stopDone = booted.then(() => ZubaanSpeech.stop()).catch(() => undefined)
        listeners.forEach((l) => void l.remove())
        handlers.onEnd?.()
      },
    }
  },
}

function base64ToWav(base64: string): Blob {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: 'audio/wav' })
}

/** Collects the plugin's recording: base64 for short clips, a cache-dir WAV file (read, then deleted) for long ones. */
async function takeNativeAudio(): Promise<Blob | null> {
  const { base64, path } = await ZubaanSpeech.takeAudio()
  if (base64) return base64ToWav(base64)
  if (!path) return null
  const uri = path.startsWith('file://') ? path : `file://${path}`
  try {
    const response = await fetch(Capacitor.convertFileSrc(uri)).catch(() => null)
    if (response?.ok) return new Blob([await response.arrayBuffer()], { type: 'audio/wav' })
    const { data } = await Filesystem.readFile({ path: uri })
    return typeof data === 'string' ? base64ToWav(data) : new Blob([data], { type: 'audio/wav' })
  } finally {
    void Filesystem.deleteFile({ path: uri }).catch(() => undefined)
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image'))
    reader.readAsDataURL(blob)
  })
}

let nativeVoices: Promise<{ name: string; lang: string; localService?: boolean }[]> | null = null

/** Index of the best installed voice for an Indian locale, or null to let the system choose. */
async function bestNativeVoice(lang: string): Promise<number | null> {
  nativeVoices ??= TextToSpeech.getSupportedVoices()
    .then((r) => r.voices as { name: string; lang: string; localService?: boolean }[])
    .catch(() => [])
  const voices = await nativeVoices
  const target = lang.toLowerCase()
  const scored = voices
    .map((v, index) => ({ v, index, lang: v.lang.replace('_', '-').toLowerCase() }))
    .filter((x) => x.lang === target || x.lang.startsWith(`${target}-`))
    .map((x) => ({
      ...x,
      score: (/network|natural|neural|enhanced|premium/i.test(x.v.name) ? 40 : 0) + (/compact|espeak/i.test(x.v.name) ? -50 : 0),
    }))
    .sort((a, b) => b.score - a.score)
  return scored[0]?.index ?? null
}

export function installNativeAdapters(): void {
  setSpeechEngine(nativeSpeechEngine)

  setSynthesisAdapter({
    speak: async (text, lang, rate) => {
      const voice = await bestNativeVoice(lang)
      await TextToSpeech.speak({ text, lang, rate, pitch: 1, volume: 1, category: 'playback', ...(voice !== null ? { voice } : {}) })
    },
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
