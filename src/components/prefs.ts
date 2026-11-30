import { createContext, useContext } from 'react'

/** User preferences every screen needs. */
export interface Prefs {
  showEnglish: boolean
  voicePrompts: boolean
  speechRate: number
  hideAmounts: boolean
  /** Double every wait (voice turns, silence, undo window). */
  moreTime: boolean
  /** Announce a status change to screen readers and, when voice prompts are on, speak it. */
  announce: (text: string, opts?: { speak?: boolean }) => void
}

export const PrefsContext = createContext<Prefs>({
  showEnglish: false,
  voicePrompts: false,
  speechRate: 0.95,
  hideAmounts: false,
  moreTime: false,
  announce: () => undefined,
})

export function usePrefs(): Prefs {
  return useContext(PrefsContext)
}
