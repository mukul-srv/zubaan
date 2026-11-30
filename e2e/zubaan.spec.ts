import { expect, test, type Page } from '@playwright/test'

async function runDemo(page: Page, preset: 'painting' | 'cook' | 'carpentry', buttonName: RegExp, draftTitle: string) {
  await page.goto('/')
  await page.selectOption('#preset', preset)
  await page.getByRole('button', { name: buttonName }).click()
  await expect(page.getByText('DEMO')).toBeVisible()
  await expect(page.getByText(draftTitle).first()).toBeVisible({ timeout: 40_000 })
}

test.describe('demo pipeline', () => {
  test('painting: parse, read back, dual consent, seal, download and share', async ({ page, context }) => {
    await runDemo(page, 'painting', /Demo chalayein/, 'Kaccha Chittha')

    await expect(page.getByText('Toh baat pakki hui: 3 din ka Painting, 800 rupaye roz ka')).toBeVisible()
    const card = page.locator('article')
    await expect(card).toContainText('₹800')
    await expect(card).toContainText('roz ka')
    await expect(card).toContainText('3 din')
    await expect(card).toContainText('Shanivar')
    await expect(card).toContainText('Chai-nashta')
    await expect(card).toContainText('Ramesh')
    await expect(card).toContainText('Sharma')

    await page.getByRole('button', { name: /Karigar: Haan/ }).click()
    await page.getByRole('button', { name: /Malik: Haan/ }).click()

    await expect(page.getByText('Samjhauta Pakka')).toBeVisible()
    await expect(page.getByText(/Verified, untampered/)).toBeVisible()
    const pactId = (await page.locator('p.font-mono').first().textContent())?.trim() ?? ''
    expect(pactId).toMatch(/^#ZBN-\d{4}-\d{4}$/)

    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: /Raseed download/ }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toBe(`Zubaan-${pactId.slice(1)}.png`)

    await context.route('https://api.whatsapp.com/**', (route) => route.fulfill({ body: 'ok' }))
    const popupPromise = context.waitForEvent('page')
    await page.getByRole('button', { name: /WhatsApp par bhejein/ }).click()
    const popup = await popupPromise
    const text = new globalThis.URL(popup.url()).searchParams.get('text') ?? ''
    expect(text).toContain(pactId.slice(1))
    expect(text).toContain('₹800 roz ka')
    await popup.close()

    await page.getByRole('button', { name: /Naya samjhauta/ }).click()
    await expect(page.getByText('Pichhle samjhaute')).toBeVisible()
    await expect(page.getByText(pactId)).toBeVisible()
  })

  test('hindi carpentry: unspoken terms flagged, consent stays available', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('radio', { name: 'हिंदी' }).click()
    await page.selectOption('#preset', 'carpentry')
    await page.getByRole('button', { name: /डेमो चलाएँ/ }).click()
    await expect(page.getByText('कच्चा चिट्ठा').first()).toBeVisible({ timeout: 40_000 })

    const card = page.locator('article')
    await expect(card).toContainText('₹11,000')
    await expect(card).toContainText('पूरे काम का')
    await expect(card.getByText('आपसी सहमति बाकी')).toHaveCount(2)
    await expect(page.getByRole('button', { name: /कारीगर: हाँ/ })).toBeEnabled()
  })

  test('editing a term after consent resets both consents', async ({ page }) => {
    await runDemo(page, 'cook', /Demo chalayein/, 'Kaccha Chittha')
    await page.getByRole('button', { name: /Karigar: Haan/ }).click()
    await expect(page.getByRole('button', { name: /Karigar: Haan/ })).toBeDisabled()

    await page.getByRole('button', { name: /Mazdoori \/ Wage/ }).click()
    await page.locator('#field-rate').fill('6000')
    await page.locator('#field-rate').press('Enter')

    await expect(page.locator('article')).toContainText('₹6,000')
    await expect(page.getByRole('button', { name: /Karigar: Haan/ })).toBeEnabled()
  })

  test('wage editor rejects an empty amount', async ({ page }) => {
    await runDemo(page, 'painting', /Demo chalayein/, 'Kaccha Chittha')
    await page.getByRole('button', { name: /Mazdoori \/ Wage/ }).click()
    await page.locator('#field-rate').fill('')
    await expect(page.getByRole('button', { name: 'Save / Save karein' })).toBeDisabled()
    await page.getByRole('button', { name: 'Cancel / Radd karein' }).click()
    await expect(page.getByRole('button', { name: /Karigar: Haan/ })).toBeEnabled()
  })
})

test.describe('microphone guardrails', () => {
  test('no microphone available falls back to Demo Preset Mode', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /Record conversation/ }).click()
    const alert = page.getByRole('alert').first()
    await expect(alert).toContainText(/Demo Preset Mode|Demo mode/)
    await expect(page.getByRole('button', { name: /Demo chalayein/ })).toBeVisible()
  })
})

test('settings: live AI without a key reports "key not set"', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByText('Groq · Llama 3.3 70B').click()
  await expect(page.getByText(/Key not set — offline parser/)).toBeVisible()
})
