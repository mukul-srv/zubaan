import { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { SUNNU_STATES, sunnuInner, type SunnuState } from './sunnuArt'
import ZubaanRig, { type Rig } from './zubaanRig'

export type SunnuSlot = 'header' | 'hero' | 'corner'

/** The fixed slot sizes: header 56 px, hero about 40% of the screen, corner 40 px. */
const SLOT_CLASS: Record<SunnuSlot, string> = {
  header: 'size-14 shrink-0',
  hero: 'mx-auto aspect-square w-[min(19rem,78%)] max-h-[38dvh]',
  corner: 'size-10 shrink-0',
}

interface SunnuProps {
  slot: SunnuSlot
  state: SunnuState
  /** The real microphone level in [0, 1]; the grille follows it. Never synthetic: pass null when there is no mic. */
  readLevel?: (() => number) | null
  className?: string
}

/** Sunnu, the radio that listens. Decorative (aria-hidden): the screens' own live text says what is happening. */
export function Sunnu({ slot, state, readLevel = null, className = '' }: SunnuProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const svgRef = useRef<SVGSVGElement>(null)
  const rigRef = useRef<Rig | null>(null)
  const stateRef = useRef(state)

  useLayoutEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    // Fresh markup every time: the rig keeps an element's own transform as a prefix, so reusing a driven one would stack.
    svg.innerHTML = sunnuInner(uid)
    const rig = ZubaanRig.mount(svg, { states: SUNNU_STATES, springs: { default: 'smooth' }, gaze: { radius: 9 }, initial: stateRef.current })
    rig.gazeAuto(true)
    rigRef.current = rig
    return () => {
      rig.destroy()
      rigRef.current = null
    }
  }, [uid])

  useEffect(() => {
    stateRef.current = state
    rigRef.current?.set(state)
  }, [state])

  // The grille follows the real mic only: one read per frame while he listens, paused in a hidden tab, still in reduced motion.
  useEffect(() => {
    const rig = rigRef.current
    if (!rig || !readLevel || state !== 'listen' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const tick = () => {
      if (!document.hidden) rig.level(Math.min(1, Math.max(0, readLevel())))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      rig.level(0)
    }
  }, [readLevel, state])

  return <svg ref={svgRef} viewBox="0 0 400 400" aria-hidden focusable="false" className={`block overflow-visible ${SLOT_CLASS[slot]} ${className}`} />
}

/* ---- the one Sunnu per screen: screens say what he is doing, the slot shows it ---- */

interface Shared {
  state: SunnuState
  readLevel: (() => number) | null
  /** A hero screen draws him large itself, so the header slot stands down. */
  hero: boolean
}
let shared: Shared = { state: 'idle', readLevel: null, hero: false }
let concern = false
const listeners = new Set<() => void>()
function publish(next: Partial<Shared>) {
  shared = { ...shared, ...next }
  listeners.forEach((l) => l())
}
function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const snapshot = () => shared
const concernSnapshot = () => concern

/** A screen declares what Sunnu is doing while it is shown; leaving puts him back to idle. */
export function useSunnuState(state: SunnuState, opts: { readLevel?: (() => number) | null; hero?: boolean } = {}) {
  const { readLevel = null, hero = false } = opts
  useLayoutEffect(() => {
    publish({ state, readLevel, hero })
  }, [state, readLevel, hero])
  useLayoutEffect(
    () => () => {
      publish({ state: 'idle', readLevel: null, hero: false })
    },
    [],
  )
}

/** The app raises this for errors and no-mic: whatever the screen says, he looks worried. */
export function useSunnuConcern(on: boolean) {
  useLayoutEffect(() => {
    concern = on
    listeners.forEach((l) => l())
  }, [on])
}

/** Sunnu wired to the shared state: header slot in the app bar, hero slot inside a hero screen. */
export function SunnuLive({ slot }: { slot: SunnuSlot }) {
  const s = useSyncExternalStore(subscribe, snapshot)
  const worried = useSyncExternalStore(subscribe, concernSnapshot)
  if (slot === 'header' && s.hero) return null
  return <Sunnu slot={slot} state={worried ? 'concern' : s.state} readLevel={s.readLevel} />
}
