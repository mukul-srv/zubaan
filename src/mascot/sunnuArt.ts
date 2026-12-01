/** Sunnu, the bakelite radio that listens: hand-built SVG from primitives, viewBox 400x400, and his rig poses.
 *  Tones: oxblood body, ink outlines, brass fittings, ivory glass. Signal green only for the lamp and the tip light. */
import type { RigPose } from './zubaanRig'

const OX = '#7A1F1A'
const INK = '#1E1712'
const BR = '#B8893B'
const IV = '#F6F0E4'
const GL = '#EADFC4'
const GR = '#1F8A4C'

function knob(cx: number, cy: number, side: 'L' | 'R'): string {
  let t = ''
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI * 2) / 16
    t += `M${(cx + Math.cos(a) * 35.5).toFixed(1)} ${(cy + Math.sin(a) * 35.5).toFixed(1)}L${(cx + Math.cos(a) * 39.5).toFixed(1)} ${(cy + Math.sin(a) * 39.5).toFixed(1)}`
  }
  return (
    `<g data-part="eye${side}" data-origin="${cx} ${cy}">` +
    `<circle cx="${cx}" cy="${cy}" r="42" fill="${BR}" stroke="${INK}" stroke-width="5"/>` +
    `<path d="${t}" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".75"/>` +
    `<circle cx="${cx}" cy="${cy}" r="31" fill="${IV}" stroke="${INK}" stroke-width="4"/></g>`
  )
}

/** The svg's inner markup; clip ids carry `uid` so several copies can share a page. */
export function sunnuInner(uid: string): string {
  let ticks = ''
  for (let i = 0; i <= 13; i++) ticks += `M${150 + i * 8} ${i % 5 === 0 ? 186 : 191}V198`
  const u = uid
  return (
    '<defs>' +
    `<clipPath id="cl${u}"><circle cx="88" cy="182" r="31"/></clipPath>` +
    `<clipPath id="cr${u}"><circle cx="312" cy="182" r="31"/></clipPath>` +
    `<clipPath id="cw${u}"><rect x="138" y="158" width="124" height="48" rx="10"/></clipPath>` +
    '</defs>' +
    `<ellipse cx="200" cy="386" rx="150" ry="8" fill="${INK}" opacity=".14"/>` +
    '<g data-part="body" data-origin="200 372">' +
    `<rect x="64" y="354" width="52" height="20" rx="9" fill="${INK}"/>` +
    `<rect x="284" y="354" width="52" height="20" rx="9" fill="${INK}"/>` +
    `<rect x="28" y="130" width="344" height="232" rx="46" fill="${OX}" stroke="${INK}" stroke-width="7"/>` +
    `<rect x="41" y="143" width="318" height="206" rx="34" fill="none" stroke="${BR}" stroke-width="2.5" opacity=".8"/>` +
    '<path d="M76 136.5H210" stroke="#fff" stroke-opacity=".3" stroke-width="6" stroke-linecap="round"/>' +
    `<rect x="138" y="158" width="124" height="48" rx="10" fill="${GL}" stroke="${INK}" stroke-width="5"/>` +
    `<path d="${ticks}" stroke="${INK}" stroke-width="1.8" fill="none" opacity=".7"/>` +
    `<rect data-part="glassOn" x="138" y="158" width="124" height="48" rx="10" fill="${GR}" opacity="0" clip-path="url(#cw${u})"/>` +
    `<g clip-path="url(#cw${u})"><g data-part="needle" data-origin="200 182"><path d="M200 160V204" stroke="${OX}" stroke-width="3.2" stroke-linecap="round"/><circle cx="200" cy="203" r="3.4" fill="${OX}"/></g></g>` +
    knob(88, 182, 'L') +
    knob(312, 182, 'R') +
    `<circle data-part="pupilL" cx="91" cy="183" r="12" fill="${INK}"/>` +
    `<circle data-part="pupilR" cx="315" cy="183" r="12" fill="${INK}"/>` +
    `<g clip-path="url(#cl${u})"><rect data-part="lidL" data-origin="88 148" x="52" y="148" width="72" height="68" rx="2" fill="${BR}" stroke="${INK}" stroke-width="4.5"/></g>` +
    `<g clip-path="url(#cr${u})"><rect data-part="lidR" data-origin="312 148" x="276" y="148" width="72" height="68" rx="2" fill="${BR}" stroke="${INK}" stroke-width="4.5"/></g>` +
    '<g data-part="mouth" data-origin="200 286">' +
    `<circle cx="200" cy="286" r="56" fill="#2A1A14" stroke="${BR}" stroke-width="7"/>` +
    `<circle data-part="ring1" data-origin="200 286" cx="200" cy="286" r="43" fill="none" stroke="${BR}" stroke-width="3.4" opacity=".92"/>` +
    `<circle data-part="ring2" data-origin="200 286" cx="200" cy="286" r="29" fill="none" stroke="${BR}" stroke-width="3.4" opacity=".92"/>` +
    `<circle data-part="ring3" data-origin="200 286" cx="200" cy="286" r="14" fill="${BR}"/>` +
    '</g>' +
    `<circle cx="80" cy="330" r="10" fill="#2A1A14" stroke="${BR}" stroke-width="3"/>` +
    `<circle data-part="lampOn" data-origin="80 330" cx="80" cy="330" r="6.5" fill="${GR}" opacity="0"/>` +
    `<circle cx="320" cy="330" r="7" fill="${BR}" stroke="${INK}" stroke-width="2.5"/><path d="M315.5 332.5L324.5 327.5" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>` +
    '<g data-part="antenna" data-origin="236 134">' +
    '<g data-part="antennaExt" data-origin="236 134">' +
    `<rect x="230.5" y="86" width="11" height="52" rx="2" fill="${BR}" stroke="${INK}" stroke-width="3"/>` +
    `<rect x="232.5" y="50" width="7" height="40" rx="2" fill="${BR}" stroke="${INK}" stroke-width="3"/>` +
    `<rect x="233.8" y="22" width="4.4" height="32" rx="2" fill="${BR}" stroke="${INK}" stroke-width="2.4"/>` +
    '</g>' +
    `<g data-part="tip" data-origin="236 18"><circle cx="236" cy="18" r="8" fill="#2A1A14" stroke="${BR}" stroke-width="3"/></g>` +
    `<g data-part="tipHalo" data-origin="236 18" opacity="0"><circle cx="236" cy="18" r="13" fill="${GR}" opacity=".32"/></g>` +
    `<g data-part="tipOn" data-origin="236 18" opacity="0"><circle cx="236" cy="18" r="6" fill="${GR}"/></g>` +
    '</g>' +
    `<rect x="224" y="124" width="24" height="14" rx="4" fill="${BR}" stroke="${INK}" stroke-width="3"/>` +
    '</g>'
  )
}

const EXT = 116
function ant(ext: number, rot: number, lit: boolean): RigPose {
  const y = (1 - ext) * EXT
  return { antenna: { rotate: rot }, antennaExt: { scaleY: ext }, tip: { y }, tipHalo: { y, opacity: lit ? 1 : 0 }, tipOn: { y, opacity: lit ? 1 : 0 } }
}
function lids(a: number, b?: number, rl = 0, rr = 0): RigPose {
  return { lidL: { scaleY: a, rotate: rl }, lidR: { scaleY: b ?? a, rotate: rr } }
}
function mix(...parts: RigPose[]): RigPose {
  const out: Record<string, Record<string, unknown>> = {}
  for (const part of parts) for (const [k, v] of Object.entries(part)) out[k] = Object.assign(out[k] ?? {}, v)
  return out
}
function pose(base: RigPose, extra: RigPose = {}): RigPose {
  return { $extends: 'idle', ...base, ...extra }
}

export const SUNNU_STATES: Record<string, RigPose> = {
  idle: mix(lids(0.42, 0.34), ant(0.22, -84, false), { pupilL: { x: 4 }, pupilR: { x: 4 } }),
  attend: pose(mix(lids(0.14), ant(0.6, -30, false), { body: { y: -4 } }), { $spring: 'snap' }),
  listen: pose(
    mix(lids(0.04), ant(1, 8, true), { body: { rotate: -2, y: -3 }, eyeL: { scale: 1.04 }, eyeR: { scale: 1.04 }, pupilL: { x: 0 }, pupilR: { x: 0 } }),
    {
      $spring: 'snap',
      $gaze: 0.5,
      levelMap: { mouth: { scale: [0, 0.05] }, ring1: { scale: [0, 0.1] }, ring2: { scale: [0, 0.18] }, ring3: { scale: [0, 0.32] }, needle: { x: [-8, 38] }, antenna: { rotate: [0, 7] } },
    },
  ),
  think: pose(mix(lids(0.52, 0.5), ant(0.7, -12, false), { needle: { x: -30 }, pupilL: { x: 5, y: -8 }, pupilR: { x: 5, y: -8 } }), { $gaze: 0.15 }),
  'ask-a': pose(mix(lids(0.08), ant(0.9, -26, true), { body: { rotate: -6, x: -10 }, pupilL: { x: -7 }, pupilR: { x: -7 } }), { $spring: 'snap', $gaze: 0.2 }),
  'ask-b': pose(mix(lids(0.08), ant(0.9, 30, true), { body: { rotate: 6, x: 10 }, pupilL: { x: 7 }, pupilR: { x: 7 } }), { $spring: 'snap', $gaze: 0.2 }),
  sealed: pose(
    mix(lids(0.2, 0.2, -4, 4), ant(1, 14, true), {
      body: { scaleX: 0.96, scaleY: 1.07, y: -8 },
      lampOn: { opacity: 1 },
      glassOn: { opacity: 0.38 },
      mouth: { scale: 1.05 },
      ring1: { scale: 1.06 },
      ring2: { scale: 1.1 },
      ring3: { scale: 1.2 },
      needle: { x: 40 },
      pupilL: { x: 0, y: 1 },
      pupilR: { x: 0, y: 1 },
    }),
    { $spring: 'snap', $gaze: 0.3 },
  ),
  concern: pose(
    mix(lids(0.5, 0.5, -11, 11), ant(0.45, -58, false), { body: { y: 3, rotate: 1.5 }, mouth: { scaleY: 0.88, y: 5 }, pupilL: { x: 0, y: 3 }, pupilR: { x: 0, y: 3 }, needle: { x: -42 } }),
    { $gaze: 0.35 },
  ),
  sleep: pose(mix(lids(1), ant(0.2, -90, false), { body: { y: 8, scaleY: 0.98 }, needle: { x: -44 } }), { $breath: 1.8, $breathPeriod: 5.2, $gaze: 0 }),
}

export type SunnuState = 'idle' | 'attend' | 'listen' | 'think' | 'ask-a' | 'ask-b' | 'sealed' | 'concern' | 'sleep'
