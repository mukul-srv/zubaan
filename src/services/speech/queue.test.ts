import { describe, expect, it } from 'vitest'
import { setCloudVoiceEnabled } from './cloudVoice'
import { cancelSpeech, setSynthesisAdapter, speak } from './synthesis'

// The queue is about the device voice; never reach for the hosted voice (CI builds set a public address).
setCloudVoiceEnabled(false)

/** A fake voice that takes 30 ms per sentence and records what it said and what was cut off. */
function fakeVoice() {
  const log: string[] = []
  let stop: (() => void) | null = null
  setSynthesisAdapter({
    speak: (text) =>
      new Promise<void>((resolve) => {
        log.push(`start:${text}`)
        const timer = setTimeout(() => {
          log.push(`end:${text}`)
          resolve()
        }, 30)
        stop = () => {
          clearTimeout(timer)
          log.push(`cut:${text}`)
          resolve()
        }
      }),
    stop: async () => stop?.(),
  })
  return log
}

describe('speech queue', () => {
  it('lets an acknowledgement finish before the next prompt starts, and drops symbols', async () => {
    const log = fakeVoice()
    const a = speak('Karigar ne haan kaha ✓', { lang: 'en-IN' })
    const b = speak('Now the employer', { lang: 'en-IN' })
    await Promise.all([a, b])
    expect(log).toEqual(['start:Karigar ne haan kaha ', 'end:Karigar ne haan kaha ', 'start:Now the employer', 'end:Now the employer'])
  })

  it('cancelSpeech stops the current sentence and drops the queued ones', async () => {
    const log = fakeVoice()
    const a = speak('one', { lang: 'en-IN' })
    const b = speak('two', { lang: 'en-IN' })
    await new Promise((r) => setTimeout(r, 5))
    cancelSpeech()
    await Promise.all([a, b])
    expect(log).toEqual(['start:one', 'cut:one'])
  })
})
