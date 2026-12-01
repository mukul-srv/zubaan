import { formatRate, formatTimestamp, pendingText } from '../../i18n/format'
import { bilingual, type LabelKey } from '../../i18n/labels'
import { t } from '../../i18n/ui'
import type { ConsentRecord, SealedPact } from '../../types/pact'

const WIDTH = 1080
const PAD = 72
const FONT = '"Anek Latin", "Anek Devanagari", "Noto Sans", "Noto Sans Devanagari", "Nirmala UI", Mangal, system-ui, sans-serif'
const MONO = '"JetBrains Mono", "Cascadia Mono", Consolas, ui-monospace, monospace'

const COLORS = {
  night: '#7a1f1a',
  slate: '#54483e',
  paper: '#f6f0e4',
  ink: '#1e1712',
  muted: '#54483e',
  amber: '#f6f0e4',
  amberDeep: '#7a1f1a',
  green: '#176b3a',
  rule: 'rgba(138, 100, 32, 0.35)',
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

interface Row {
  key: LabelKey
  value: string
  pending: boolean
}

function consentLine(record: ConsentRecord, pact: SealedPact): string {
  const how = record.voice?.tapConfirmed
    ? t('byVoiceTapConfirmed', pact.language)
    : record.voice?.match === 'match'
      ? t('byVoiceMatched', pact.language)
      : record.method === 'voice'
        ? t('byVoiceUnchecked', pact.language)
        : t('byTapOld', pact.language)
  return `✓ Haan · ${how} · ${formatTimestamp(record.at, pact.language)}`
}

export interface CertificateOptions {
  /** Practice runs are stamped PRACTICE instead of PAKKA. */
  practice?: boolean
  /** Pre-rendered QR image carrying the receipt check code. */
  qr?: CanvasImageSource | null
  /** Short human-readable check code printed under the QR. */
  shortCode?: string
}

const QR_BLOCK = 340

/** Draws the sealed audio-certificate onto a canvas sized for phones and print. */
export function renderCertificate(pact: SealedPact, options: CertificateOptions = {}): HTMLCanvasElement {
  const { contract, language } = pact
  const pending = pendingText(language)
  const rows: Row[] = [
    { key: 'trade', value: contract.trade, pending: false },
    { key: 'rate', value: formatRate(contract.rate_amount, contract.rate_unit, language) ?? pending, pending: false },
    { key: 'duration', value: contract.duration, pending: false },
    {
      key: 'settlement',
      value: contract.settlement_day ?? t('settlementLaterValue', language),
      pending: contract.settlement_day === null || contract.settlement_day === pending || /baaki|बाकी|pending/i.test(contract.settlement_day),
    },
    { key: 'perks', value: contract.perks.length ? contract.perks.join(' · ') : '—', pending: false },
    ...(pact.insights?.conditions.length
      ? [{ key: 'conditions' as const, value: pact.insights.conditions.join(' · '), pending: false }]
      : []),
    ...(pact.insights?.summary ? [{ key: 'summary' as const, value: pact.insights.summary, pending: false }] : []),
    { key: 'worker', value: contract.worker_name ?? pending, pending: !contract.worker_name },
    { key: 'employer', value: contract.employer_name ?? pending, pending: !contract.employer_name },
  ]

  const measure = document.createElement('canvas').getContext('2d')
  if (!measure) throw new Error('Canvas unsupported')
  measure.font = `600 34px ${FONT}`
  const valueWidth = WIDTH - PAD * 2 - 80
  const rowLines = rows.map((r) => wrap(measure, r.value, valueWidth))
  const rowsHeight = rowLines.reduce((sum, lines) => sum + 40 + lines.length * 44 + 26, 0)
  const height = 420 + rowsHeight + 260 + 200 + 290 + (options.qr || options.shortCode ? QR_BLOCK : 0)

  const canvas = document.createElement('canvas')
  const scale = 1
  canvas.width = WIDTH * scale
  canvas.height = height * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unsupported')
  ctx.scale(scale, scale)

  ctx.fillStyle = COLORS.night
  ctx.fillRect(0, 0, WIDTH, height)

  const cardX = 32
  const cardY = 32
  const cardW = WIDTH - 64
  const cardH = height - 64
  roundRect(ctx, cardX, cardY, cardW, cardH, 36)
  ctx.fillStyle = COLORS.paper
  ctx.fill()

  ctx.save()
  roundRect(ctx, cardX, cardY, cardW, 210, 36)
  ctx.clip()
  ctx.fillStyle = COLORS.amber
  ctx.fillRect(cardX, cardY, cardW, 210)
  ctx.restore()

  ctx.fillStyle = COLORS.night
  ctx.font = `800 64px ${FONT}`
  ctx.fillText('ZUBAAN', PAD, 124)
  ctx.font = `600 30px ${FONT}`
  const cert = bilingual('certificate', language)
  const agree = bilingual('agreement', language)
  ctx.fillText(`${agree.primary} ${cert.primary} · ${agree.secondary} ${cert.secondary}`, PAD, 180)

  let y = 290
  ctx.fillStyle = COLORS.ink
  ctx.font = `700 52px ${MONO}`
  ctx.fillText(`#${pact.id}`, PAD, y)
  y += 52
  ctx.fillStyle = COLORS.muted
  ctx.font = `500 28px ${FONT}`
  ctx.fillText(formatTimestamp(pact.createdAt, language), PAD, y)
  y += 52

  rows.forEach((row, i) => {
    const lbl = bilingual(row.key, language)
    ctx.fillStyle = COLORS.amberDeep
    ctx.font = `700 24px ${FONT}`
    ctx.fillText(`${lbl.primary.toUpperCase()} / ${lbl.secondary.toUpperCase()}`, PAD, y + 28)
    y += 40
    ctx.fillStyle = row.pending ? COLORS.amberDeep : COLORS.ink
    ctx.font = `${row.pending ? 'italic 600' : '600'} 34px ${FONT}`
    for (const line of rowLines[i]) {
      y += 44
      ctx.fillText(line, PAD, y)
    }
    y += 26
    ctx.strokeStyle = COLORS.rule
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(PAD, y - 8)
    ctx.lineTo(WIDTH - PAD, y - 8)
    ctx.stroke()
  })

  y += 20
  const consentLabel = bilingual('consent', language)
  ctx.fillStyle = COLORS.amberDeep
  ctx.font = `700 24px ${FONT}`
  ctx.fillText(`${consentLabel.primary.toUpperCase()} / ${consentLabel.secondary.toUpperCase()}`, PAD, y)
  y += 50
  for (const party of ['worker', 'employer'] as const) {
    const who = bilingual(party, language)
    ctx.fillStyle = COLORS.green
    ctx.font = `700 30px ${FONT}`
    ctx.fillText(`${who.primary} / ${who.secondary}`, PAD, y)
    ctx.fillStyle = COLORS.ink
    ctx.font = `500 28px ${FONT}`
    ctx.fillText(consentLine(pact.consent[party], pact), PAD + 20, y + 40)
    y += 96
  }

  y += 10
  const waveH = 120
  roundRect(ctx, PAD, y, WIDTH - PAD * 2, waveH, 20)
  ctx.fillStyle = COLORS.night
  ctx.fill()
  const peaks = pact.peaks.length ? pact.peaks : new Array(48).fill(0.15)
  const barW = (WIDTH - PAD * 2 - 40) / peaks.length
  peaks.forEach((p, i) => {
    const h = Math.max(6, Math.min(1, p) * (waveH - 30))
    ctx.fillStyle = COLORS.amber
    roundRect(ctx, PAD + 20 + i * barW, y + waveH / 2 - h / 2, Math.max(2, barW - 3), h, 2)
    ctx.fill()
  })
  y += waveH + 50

  ctx.fillStyle = COLORS.amberDeep
  ctx.font = `700 24px ${FONT}`
  const fp = bilingual('fingerprint', language)
  ctx.fillText(`${fp.primary.toUpperCase()} / ${fp.secondary.toUpperCase()} · SHA-256`, PAD, y)
  ctx.fillStyle = COLORS.ink
  ctx.font = `500 26px ${MONO}`
  ctx.fillText(pact.fingerprint.slice(0, 32), PAD, y + 42)
  ctx.fillText(pact.fingerprint.slice(32), PAD, y + 80)
  y += 130

  ctx.fillStyle = COLORS.muted
  ctx.font = `500 22px ${FONT}`
  if (options.qr || options.shortCode) {
    if (options.qr) ctx.drawImage(options.qr, PAD, y, 280, 280)
    ctx.fillStyle = COLORS.ink
    ctx.font = `700 28px ${FONT}`
    ctx.fillText(t('receiptCode', language), PAD + 310, y + 60)
    ctx.font = `600 34px ${MONO}`
    if (options.shortCode) ctx.fillText(options.shortCode, PAD + 310, y + 110)
    ctx.font = `500 22px ${FONT}`
    for (const [i, line] of wrap(ctx, t('checkReceipt', language) + ' → Zubaan', WIDTH - PAD * 2 - 310).entries()) {
      ctx.fillText(line, PAD + 310, y + 160 + i * 30)
    }
    y += QR_BLOCK
  }

  ctx.fillStyle = COLORS.ink
  ctx.font = `700 24px ${FONT}`
  for (const line of wrap(ctx, t('legalLine', language), WIDTH - PAD * 2)) {
    ctx.fillText(line, PAD, y)
    y += 32
  }
  ctx.fillStyle = COLORS.muted
  ctx.font = `500 22px ${FONT}`
  const footer = t('checkLimit', language)
  for (const line of wrap(ctx, footer, WIDTH - PAD * 2)) {
    ctx.fillText(line, PAD, y)
    y += 32
  }

  ctx.save()
  ctx.translate(WIDTH - PAD - 120, 330)
  ctx.rotate(-0.21)
  ctx.strokeStyle = COLORS.green
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.arc(0, 0, 100, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, 86, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = COLORS.green
  ctx.textAlign = 'center'
  ctx.font = `800 44px ${FONT}`
  ctx.fillText(options.practice ? 'PRACTICE' : 'PAKKA', 0, 4)
  ctx.font = `700 22px ${FONT}`
  ctx.fillText(options.practice ? 'अभ्यास · NOT REAL' : 'पक्का · SAVED', 0, 40)
  ctx.restore()

  return canvas
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png')
  })
}

export async function downloadCertificate(pact: SealedPact, options: CertificateOptions = {}): Promise<void> {
  const blob = await canvasToBlob(renderCertificate(pact, options))
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `Zubaan-${pact.id}.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}
