import { useCallback, useState } from 'react'
import { loadSettings, saveSettings } from '../services/storage/local'
import type { AppSettings } from '../types/pact'

export function useSettings(): [AppSettings, (patch: Partial<AppSettings>) => void] {
  const [settings, setSettings] = useState<AppSettings>(loadSettings)
  const update = useCallback((patch: Partial<AppSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch }
      saveSettings(next)
      return next
    })
  }, [])
  return [settings, update]
}
