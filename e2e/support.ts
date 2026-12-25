import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

export async function confirmPaymentTerms(page: Page) {
  const prompts = page.getByRole('button', { name: /^✓ .+: .+/ })
  await expect(prompts).toHaveCount(3, { timeout: 20_000 })
  for (let remaining = 3; remaining > 0; remaining--) {
    await prompts.first().click()
    await expect(prompts).toHaveCount(remaining - 1)
  }
}

/** Skip the first-run welcome and silence spoken prompts so tests run quickly and deterministically. */
export async function seedSettings(page: Page, overrides: Record<string, unknown> = {}) {
  await page.addInitScript((extra: Record<string, unknown>) => {
    if (!localStorage.getItem('zubaan.settings.v1')) {
      localStorage.setItem('zubaan.settings.v1', JSON.stringify({ language: 'hinglish', onboarded: true, voicePrompts: false, ...extra }))
    }
  }, overrides)
}

/**
 * Scripted SpeechRecognition: each recognition session (one `new SpeechRecognition().start()`) plays the next
 * list of phrases. Real (fake-device) microphone, MediaRecorder and Web Audio stay in place.
 */
export async function installSpeechSessions(page: Page, sessions: string[][]) {
  await page.addInitScript((queue: string[][]) => {
    const w = window as unknown as { __speechQueue: string[][] }
    w.__speechQueue = queue.map((s) => [...s])
    class MockRecognition {
      lang = ''
      continuous = false
      interimResults = false
      maxAlternatives = 1
      onresult: ((e: unknown) => void) | null = null
      onerror: ((e: unknown) => void) | null = null
      onend: (() => void) | null = null
      private timers: number[] = []
      private stopped = false

      start() {
        const script = w.__speechQueue.shift() ?? []
        const results: { isFinal: boolean; 0: { transcript: string } }[] = []
        script.forEach((phrase, i) => {
          this.timers.push(
            window.setTimeout(() => {
              if (this.stopped) return
              results.push({ isFinal: true, 0: { transcript: phrase } })
              this.onresult?.({ resultIndex: i, results })
            }, 400 * (i + 1)),
          )
        })
      }

      stop() {
        this.stopped = true
        this.timers.forEach(clearTimeout)
        window.setTimeout(() => this.onend?.(), 0)
      }

      abort() {
        this.stop()
      }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: MockRecognition, configurable: true })
    Object.defineProperty(window, 'webkitSpeechRecognition', { value: MockRecognition, configurable: true })
  }, sessions)
}

/**
 * Chromium's fake microphone plays one synthetic tone, so every clip would "sound" the same. Tests choose whose
 * voice each turn sounds like ('W' worker, 'E' employer) through the app's test seam.
 */
export async function installVoices(page: Page, speakers: ('W' | 'E')[]) {
  await page.addInitScript((queue: string[]) => {
    const vector = (v: number) => new Array(26).fill(v)
    const voices: Record<string, number[]> = { W: vector(0), E: vector(3) }
    const pending = [...queue]
    Object.defineProperty(window, '__ZUBAAN_TEST_VOICE__', {
      configurable: true,
      value: () => {
        const who = pending.shift()
        return who ? { v: 1, vector: voices[who], voicedFrames: 200, sampleRate: 16000 } : null
      },
    })
  }, speakers)
}

export async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules(['color-contrast']).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}
