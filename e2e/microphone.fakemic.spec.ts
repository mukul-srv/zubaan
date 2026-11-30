import { expect, test, type Page } from '@playwright/test'

/**
 * Chromium's real speech service is not reachable in CI, so these tests install a scripted
 * SpeechRecognition while keeping the real (fake-device) microphone, MediaRecorder and Web Audio path.
 */
async function installSpeechMock(page: Page, phrases: string[]) {
  await page.addInitScript((script: string[]) => {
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
  }, phrases)
}

test('10 seconds of silence pauses and shows the spoken re-prompt', async ({ page }) => {
  await installSpeechMock(page, [])
  await page.goto('/')
  await page.getByRole('button', { name: /Record conversation/ }).click()
  await expect(page.getByText('REC')).toBeVisible()
  const alert = page.getByRole('alert').first()
  await expect(alert).toContainText('Koi aawaz nahi suni gayi. Dobara bolein.', { timeout: 20_000 })
  await expect(page.getByRole('button', { name: /Phir se sunein/ })).toBeVisible()
})

test('live microphone: transcript streams, parses, seals with audio fingerprint', async ({ page }) => {
  await installSpeechMock(page, [
    'Bhaiya mera naam Verma hai, mujhe bathroom ki safai karwani hai.',
    'Main Raju hoon, safai ka kaam karta hoon. Poore kaam ka 1500 rupaye lagega.',
    'Theek hai 1200 rupaye poore kaam ka pakka, do din mein khatam karna.',
    'Kaam khatam hone ke baad paisa de dunga.',
  ])
  await page.goto('/')
  await page.getByRole('button', { name: /Record conversation/ }).click()
  await expect(page.getByText('REC')).toBeVisible()
  await expect(page.getByText(/Kaam khatam hone ke baad paisa/)).toBeVisible({ timeout: 10_000 })

  await page.getByRole('button', { name: /Khatam karein/ }).click()
  await expect(page.getByText('Kaccha Chittha').first()).toBeVisible({ timeout: 20_000 })

  const card = page.locator('article')
  await expect(card).toContainText('Safai (Cleaning)')
  await expect(card).toContainText('₹1,200')
  await expect(card).toContainText('poore kaam ka')
  await expect(card).toContainText('2 din')
  await expect(card).toContainText('Kaam khatam hone par')
  await expect(card).toContainText('Raju')
  await expect(card).toContainText('Verma')

  await page.getByRole('button', { name: /Karigar: Haan/ }).click()
  await page.getByRole('button', { name: /Malik: Haan/ }).click()
  await expect(page.getByText('Samjhauta Pakka')).toBeVisible()
  await expect(page.getByText(/Verified, untampered/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Recording sunein/ })).toBeVisible()
  await expect(page.getByText(/No recording on this device/)).toHaveCount(0)
})

test('hands-free: the session ends by itself when the conversation goes quiet', async ({ page }) => {
  test.setTimeout(90_000)
  await installSpeechMock(page, [
    'Mera naam Verma hai, bathroom ki safai karwani hai.',
    'Main Raju hoon, poore kaam ka 1200 rupaye, do din mein khatam. Theek hai pakka.',
  ])
  await page.goto('/')
  await page.getByRole('button', { name: /Record conversation/ }).click()
  await expect(page.getByText(/Theek hai pakka/).first()).toBeVisible({ timeout: 10_000 })

  const countdown = page.getByText('Baat khatam?')
  await expect(countdown).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: /Aur sunein/ }).click()
  await expect(countdown).toBeHidden()

  await expect(countdown).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Kaccha Chittha').first()).toBeVisible({ timeout: 25_000 })
  await expect(page.locator('article')).toContainText('₹1,200')
})
