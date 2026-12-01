import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { SUNNU_STATES, sunnuInner, type SunnuState } from './sunnuArt'
import { useSunnuShared } from './sunnuStore'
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

/** Sunnu wired to the shared state: header slot in the app bar, hero slot inside a hero screen. */
export function SunnuLive({ slot }: { slot: SunnuSlot }) {
  const s = useSunnuShared()
  if (slot === 'header' && s.hero) return null
  return <Sunnu slot={slot} state={s.worried ? 'concern' : s.state} readLevel={s.readLevel} />
}
