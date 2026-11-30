import type { SealedPact } from '../../types/pact'
import { canvasToBlob, downloadCertificate, renderCertificate } from '../certificate/render'
import { buildShareText, whatsappUrl } from './whatsapp'

/** Native shells register handlers here to replace browser download/share behaviour. */
export interface ShareAdapter {
  saveImage: (fileName: string, blob: Blob) => Promise<void>
  openUrl: (url: string) => Promise<void>
}

let adapter: ShareAdapter | null = null

export function setShareAdapter(next: ShareAdapter): void {
  adapter = next
}

export async function shareCertificate(pact: SealedPact, mode: 'download'): Promise<void> {
  if (mode === 'download' && adapter) {
    const blob = await canvasToBlob(renderCertificate(pact))
    await adapter.saveImage(`Zubaan-${pact.id}.png`, blob)
    return
  }
  await downloadCertificate(pact)
}

export async function shareText(pact: SealedPact): Promise<void> {
  const url = whatsappUrl(pact)
  if (adapter) {
    await adapter.openUrl(url)
    return
  }
  const opened = window.open(url, '_blank')
  if (opened) opened.opener = null
  else window.location.href = url
}

export { buildShareText }
