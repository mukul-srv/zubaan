import type { Language, SealedPact } from '../../types/pact'
import { canvasToBlob, downloadCertificate, renderCertificate, type CertificateOptions } from '../certificate/render'
import { encodeReceipt, receiptLink, receiptQrDataUrl, shortCode } from '../receipt/code'
import { buildShareText, telegramUrl, whatsappUrl } from './whatsapp'

/** Native shells register handlers here to replace browser download/share behaviour. */
export interface ShareAdapter {
  saveImage: (fileName: string, blob: Blob) => Promise<void>
  openUrl: (url: string) => Promise<void>
  /** System share sheet with text and an optional image. */
  shareSheet?: (text: string, fileName: string, blob: Blob) => Promise<void>
}

let adapter: ShareAdapter | null = null

export function setShareAdapter(next: ShareAdapter): void {
  adapter = next
}

export type ShareVia = 'whatsapp' | 'telegram' | 'share'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('QR image failed'))
    img.src = src
  })
}

/** Receipt check code plus the QR and short code drawn on the certificate. */
export async function receiptExtras(pact: SealedPact): Promise<{ code: string; options: CertificateOptions }> {
  const code = await encodeReceipt(pact)
  let qr: HTMLImageElement | null = null
  try {
    qr = await loadImage(await receiptQrDataUrl(code))
  } catch {
    qr = null
  }
  return { code, options: { qr, shortCode: shortCode(pact.fingerprint) } }
}

export async function saveReceiptImage(pact: SealedPact, options: CertificateOptions): Promise<void> {
  if (adapter) {
    await adapter.saveImage(`Zubaan-${pact.id}.png`, await canvasToBlob(renderCertificate(pact, options)))
    return
  }
  await downloadCertificate(pact, options)
}

export async function openUrl(url: string): Promise<void> {
  if (adapter) {
    await adapter.openUrl(url)
    return
  }
  const opened = window.open(url, '_blank')
  if (opened) opened.opener = null
  else window.location.href = url
}

/** Sends the receipt to the other party. Resolves when the share was handed to the app (not proof of delivery). */
export async function shareReceipt(
  pact: SealedPact,
  via: ShareVia,
  { code, options, phone, language }: { code: string; options: CertificateOptions; phone?: string | null; language?: Language },
): Promise<void> {
  if (via === 'whatsapp') return openUrl(whatsappUrl(pact, code, phone, language))
  if (via === 'telegram') return openUrl(telegramUrl(pact, code, receiptLink(code), language))
  const text = buildShareText(pact, code, language)
  const blob = await canvasToBlob(renderCertificate(pact, options))
  const fileName = `Zubaan-${pact.id}.png`
  if (adapter?.shareSheet) return adapter.shareSheet(text, fileName, blob)
  const file = new File([blob], fileName, { type: 'image/png' })
  if (typeof navigator.share === 'function') {
    const withFile = navigator.canShare?.({ files: [file] }) ? { files: [file] } : {}
    await navigator.share({ text, ...withFile })
    return
  }
  await navigator.clipboard?.writeText(text)
}

export { buildShareText }

/** Shares plain text (an account statement): system share sheet when there is one, else WhatsApp. */
export async function shareText(text: string): Promise<'share' | 'whatsapp'> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text })
      return 'share'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'share'
    }
  }
  await openUrl(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`)
  return 'whatsapp'
}

/**
 * Hands a file (e.g. the evidence pack) to the system share sheet so it can go straight to the other person on
 * WhatsApp, or downloads it where sharing files is not possible. Resolves with how it left the phone.
 */
export async function shareOrSaveFile(text: string, fileName: string, blob: Blob): Promise<'share' | 'download'> {
  if (adapter?.shareSheet) {
    await adapter.shareSheet(text, fileName, blob)
    return 'share'
  }
  const file = new File([blob], fileName, { type: blob.type || 'application/octet-stream' })
  if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ text, files: [file] })
    return 'share'
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return 'download'
}
