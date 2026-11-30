import { getRecording } from '../storage/audioStore'
import { loadVoices } from '../storage/local'
import { signatureFromBlob, type VoiceSignature } from '../voice/signature'
import type { Party, SealedPact } from '../../types/pact'

const cache = new Map<string, Promise<Record<Party, VoiceSignature | null>>>()

/**
 * Voice signatures of both parties, rebuilt from the clips they recorded when they agreed to be recorded.
 * Hisaab rows use them so a payment can only be confirmed in the worker's voice and a work day only in the
 * employer's. Null when the clips were not kept (or the phone records no raw audio).
 */
export function pactVoices(pact: SealedPact): Promise<Record<Party, VoiceSignature | null>> {
  let found = cache.get(pact.id)
  if (!found) {
    found = (async () => {
      // Signatures saved when the agreement was sealed; the enrolment clips are the fallback for older agreements.
      const stored = loadVoices(pact.id)
      if (stored?.worker && stored.employer) return { worker: stored.worker, employer: stored.employer }
      const load = async (clipId: string | null | undefined) => {
        if (!clipId) return null
        const blob = await getRecording(clipId).catch(() => null)
        return blob ? signatureFromBlob(blob).catch(() => null) : null
      }
      const [worker, employer] = await Promise.all([load(pact.recordingConsent?.worker.clipId), load(pact.recordingConsent?.employer.clipId)])
      return { worker, employer }
    })()
    cache.set(pact.id, found)
  }
  return found
}
