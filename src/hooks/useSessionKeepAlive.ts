import { useEffect } from 'react'
import { hasNativeAI, OnDeviceAI } from '../platform/onDeviceAI'

interface WakeLockSentinelLike {
  release: () => Promise<void>
}

interface WakeLockLike {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>
}

/**
 * Keeps a hands-free listening session alive: on Android a microphone foreground service (with its
 * required notification) survives screen-off; in browsers a screen wake lock stops the page sleeping.
 */
export function useSessionKeepAlive(active: boolean, notification: { title: string; body: string }): void {
  const { title, body } = notification

  useEffect(() => {
    if (!active) return
    let released = false
    let sentinel: WakeLockSentinelLike | null = null

    if (hasNativeAI()) {
      void OnDeviceAI.startListeningService({ title, body }).catch(() => undefined)
    } else {
      const wakeLock = (navigator as unknown as { wakeLock?: WakeLockLike }).wakeLock
      const acquire = () => {
        if (!wakeLock || released || document.visibilityState !== 'visible') return
        void wakeLock
          .request('screen')
          .then((s) => {
            if (released) void s.release()
            else sentinel = s
          })
          .catch(() => undefined)
      }
      acquire()
      document.addEventListener('visibilitychange', acquire)
      return () => {
        released = true
        document.removeEventListener('visibilitychange', acquire)
        void sentinel?.release().catch(() => undefined)
      }
    }

    return () => {
      released = true
      void OnDeviceAI.stopListeningService().catch(() => undefined)
    }
  }, [active, title, body])
}
