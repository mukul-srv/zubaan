import { Capacitor } from '@capacitor/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { loadAllLocales, loadLocale } from './i18n/locales'
import { loadSettings } from './services/storage/local'

async function bootstrap() {
  if (Capacitor.isNativePlatform()) {
    const { installNativeAdapters } = await import('./platform/native')
    installNativeAdapters()
  }
  // The phone's own language first (a few KB), the other ten in idle time (shared receipts, per-party prompts).
  await loadLocale(loadSettings().language).catch(() => undefined)
  const idle = (fn: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1500))
  idle(() => {
    void loadAllLocales().catch(() => undefined)
    // Fetch the on-demand screens once, so the service worker has them for offline use.
    for (const load of [
      () => import('./screens/VoiceTestScreen'),
      () => import('./screens/PaperScreen'),
      () => import('./screens/VerifyScreen'),
      () => import('./screens/AskScreen'),
      () => import('./components/SettingsModal'),
      () => import('qrcode'),
    ])
      void load().catch(() => undefined)
  })
  const root = document.getElementById('root')
  if (!root) throw new Error('Root element #root not found')
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void bootstrap()

// Offline + installable on the web. Not in the native apps (they ship their files) or in test builds.
if (import.meta.env.PROD && import.meta.env.VITE_E2E !== '1' && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => undefined))
}
