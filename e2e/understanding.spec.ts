import { expect, test, type Page } from '@playwright/test'

/** Stands in for Chrome's built-in Gemini Nano (Prompt API) so the on-device AI path runs deterministically. */
async function installOnDeviceModel(page: Page, reply: Record<string, unknown>) {
  await page.addInitScript((answer: Record<string, unknown>) => {
    const calls: { system: string; prompt: string; constrained: boolean }[] = []
    Object.defineProperty(window, '__zubaanModelCalls', { value: calls })
    Object.defineProperty(window, 'LanguageModel', {
      configurable: true,
      value: {
        availability: async () => 'available',
        create: async (options: { initialPrompts?: { content: string }[] }) => ({
          prompt: async (input: string, opts?: { responseConstraint?: unknown }) => {
            calls.push({ system: options.initialPrompts?.[0]?.content ?? '', prompt: input, constrained: !!opts?.responseConstraint })
            return JSON.stringify(answer)
          },
          destroy: () => undefined,
        }),
      },
    })
  }, reply)
}

async function runPaintingDemo(page: Page) {
  await page.goto('/')
  await page.selectOption('#preset', 'painting')
  await page.getByRole('button', { name: /Demo chalayein/ }).click()
  await expect(page.getByText('Kaccha Chittha').first()).toBeVisible({ timeout: 40_000 })
}

test('without on-device AI the draft is flagged as basic extraction', async ({ page }) => {
  await runPaintingDemo(page)
  await expect(page.getByText('Basic jaanch')).toBeVisible()
  await expect(page.getByText(/Har shart dhyan se jaanchein|har shart dhyan se jaanchein/i).first()).toBeVisible()
})

test('on-device AI understands the deal, shows conditions and points to confirm', async ({ page }) => {
  await installOnDeviceModel(page, {
    worker_name: 'Ramesh',
    employer_name: 'Sharma',
    trade: 'Painting (Putai)',
    rate_amount: 800,
    rate_unit: 'per_day',
    duration: '3 din',
    perks: ['Chai-nashta'],
    settlement_day: 'Shanivar',
    summary: 'Ramesh 3 din Sharma ji ke flat ki putai karega, 800 rupaye roz par.',
    conditions: ['Pehle 900 maanga, 800 roz par tay hua'],
    unclear_points: ['Kaam subah kitne baje shuru hoga, yeh tay nahi hua', 'Diwali bonus 2000 milega'],
  })
  await runPaintingDemo(page)

  await expect(page.getByText('AI ne samjha')).toBeVisible()
  await expect(page.getByText(/Chrome AI \(Gemini Nano\) · is computer par/)).toBeVisible()
  await expect(page.getByText('Ramesh 3 din Sharma ji ke flat ki putai karega, 800 rupaye roz par.')).toBeVisible()
  await expect(page.getByText('Pehle 900 maanga, 800 roz par tay hua')).toBeVisible()
  await expect(page.getByText('Kaam subah kitne baje shuru hoga, yeh tay nahi hua').first()).toBeVisible()
  // "2000" was never spoken, so that point is discarded by the grounding check.
  await expect(page.getByText('Diwali bonus 2000 milega')).toHaveCount(0)
  await expect(page.getByText(/Pehle yeh pakka kar lein: Kaam subah kitne baje shuru hoga/)).toBeVisible()
  await expect(page.getByText('Basic jaanch')).toHaveCount(0)

  const calls = await page.evaluate(() => (window as unknown as { __zubaanModelCalls: { system: string; prompt: string; constrained: boolean }[] }).__zubaanModelCalls)
  expect(calls).toHaveLength(1)
  expect(calls[0].constrained).toBe(true)
  expect(calls[0].system).toContain('FINAL terms')
  expect(calls[0].prompt).toContain('800 rupaye roz pakka')

  await page.getByRole('button', { name: /Karigar: Haan/ }).click()
  await page.getByRole('button', { name: /Malik: Haan/ }).click()
  await expect(page.getByText(/Verified, untampered/)).toBeVisible()
})

test('settings show on-device AI status and basic mode turns AI off', async ({ page }) => {
  await installOnDeviceModel(page, { rate_amount: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByText(/Chrome AI \(Gemini Nano\)/)).toBeVisible()
  await expect(page.getByText(/Taiyaar \/ Ready/)).toBeVisible()
  await page.getByText('Sirf basic niyam').click()
  await page.getByRole('button', { name: /Save karein/ }).click()

  await page.selectOption('#preset', 'painting')
  await page.getByRole('button', { name: /Demo chalayein/ }).click()
  await expect(page.getByText('Basic jaanch')).toBeVisible({ timeout: 40_000 })
})
