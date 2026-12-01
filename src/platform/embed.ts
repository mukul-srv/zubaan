/**
 * The landing site shows the real app inside a same-origin iframe (site/js/app.js adds ?embed=1). There the app
 * must never speak on its own while a visitor scrolls past: speech happens only when the visitor asks for it,
 * either with the landing's play button (a postMessage, see services/speech/synthesis.ts) or by tapping
 * something inside the framed app. The standalone app (/app, Android, iOS) is unaffected.
 */
function detectEmbedded(): boolean {
  if (typeof window === 'undefined') return false
  if (/[?&]embed=1(&|$)/.test(window.location.search)) return true
  try {
    return window.self !== window.top
  } catch {
    // reading window.top across origins throws: that also means we are framed
    return true
  }
}

const embedded = detectEmbedded()

export function isEmbedded(): boolean {
  return embedded
}

/* True only while a tap, click or key press inside the framed app is being handled, so a "hear" button still works. */
let gesture = false
if (embedded) {
  const on = () => {
    gesture = true
    setTimeout(() => (gesture = false), 0)
  }
  window.addEventListener('click', on, { capture: true })
  window.addEventListener('keydown', on, { capture: true })
}

export function inUserGesture(): boolean {
  return gesture
}
