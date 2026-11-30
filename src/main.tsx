import { Capacitor } from '@capacitor/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

async function bootstrap() {
  if (Capacitor.isNativePlatform()) {
    const { installNativeAdapters } = await import('./platform/native')
    installNativeAdapters()
  }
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
