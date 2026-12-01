import { useLayoutEffect, useSyncExternalStore } from 'react'
import type { SunnuState } from './sunnuArt'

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

/** What the one live Sunnu shows: the screen's state and whether the app is worried. */
export function useSunnuShared() {
  const s = useSyncExternalStore(subscribe, snapshot)
  const worried = useSyncExternalStore(subscribe, concernSnapshot)
  return { ...s, worried }
}
