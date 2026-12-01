// Regenerates Android launcher/splash PNGs and iOS icon/splash from public/favicon.svg (Sunnu), same file names and sizes.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, basename } from 'node:path'
import { chromium } from '@playwright/test'

const svg = readFileSync('public/favicon.svg', 'utf8')
const GROUND = '#F6F0E4'
const sunnuOnly = svg.replace(/<rect width="64" height="64" rx="14" fill="#F6F0E4"\/>/, '')
const squareFull = svg.replace('rx="14"', 'rx="0"')
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]))
const size = (f) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)] }

const inline = (s, px) => `<div style="width:${px}px;height:${px}px">${s.replace('<svg ', `<svg width="${px}" height="${px}" `)}</div>`
function html(w, h, kind) {
  const m = Math.min(w, h)
  const body = {
    icon: inline(svg, m),
    round: `<div style="width:${m}px;height:${m}px;border-radius:50%;overflow:hidden;background:${GROUND}">${inline(sunnuOnly, m)}</div>`,
    fg: inline(sunnuOnly, m),
    bg: '',
    splash: `<div style="width:${w}px;height:${h}px;background:${GROUND};display:grid;place-items:center">${inline(sunnuOnly, Math.round(m * 0.34))}</div>`,
    ios: inline(squareFull, m),
  }[kind]
  const bg = kind === 'bg' || kind === 'splash' ? GROUND : 'transparent'
  return `<body style="margin:0;background:${bg};width:${w}px;height:${h}px;overflow:hidden">${body}</body>`
}

const jobs = []
for (const f of walk('android/app/src/main/res').filter((p) => p.endsWith('.png'))) {
  const n = basename(f)
  const kind = { 'ic_launcher.png': 'icon', 'ic_launcher_round.png': 'round', 'ic_launcher_foreground.png': 'fg', 'ic_launcher_background.png': 'bg', 'splash.png': 'splash' }[n]
  if (kind) jobs.push([f, kind])
}
for (const f of walk('ios/App/App/Assets.xcassets').filter((p) => p.endsWith('.png'))) jobs.push([f, f.includes('AppIcon') ? 'ios' : 'splash'])

const browser = await chromium.launch()
for (const [f, kind] of jobs) {
  const [w, h] = size(f)
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  await page.setContent(html(w, h, kind))
  writeFileSync(f, await page.screenshot({ omitBackground: kind !== 'bg' && kind !== 'splash' && kind !== 'ios' }))
  await page.close()
}
await browser.close()
console.log(`regenerated ${jobs.length} images`)
