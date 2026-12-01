/** Typings for the vendored SVG character rig (zubaanRig.js, plain JS, no dependencies). */
export interface RigPose {
  [part: string]: unknown
}
export interface RigOptions {
  states: Record<string, RigPose>
  springs?: string | { default?: string }
  gaze?: { radius?: number }
  initial?: string
  reducedMotion?: boolean
}
export interface Rig {
  set(name: string): void
  readonly state: string
  level(value: number): void
  gaze(x: number | null, y?: number): void
  gazeAuto(on: boolean): void
  boop(strength?: number): void
  calm(on: boolean): void
  on(event: 'state' | 'boop', fn: (name: string, previous: string, info: { auto: boolean }) => void): () => void
  destroy(): void
}
declare const ZubaanRig: {
  version: string
  mount(svg: SVGSVGElement, options?: RigOptions): Rig
}
export default ZubaanRig
