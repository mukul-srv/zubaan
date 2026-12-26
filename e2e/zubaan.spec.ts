import { expect, test, type Page } from '@playwright/test'
import { expectNoA11yViolations, seedSettings } from './support'

async function practice(page: Page, scenario: RegExp) {
  await page.getByRole('button', { name: 'Practice karein' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Practice karein' })).toBeVisible()
  await page.getByRole('button', { name: scenario }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Shartein jaanchiye' })).toBeVisible({ timeout: 40_000 })
}

test.describe('first run', () => {
  test('welcome: language, how it works, microphone, then home', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Zubaan mein swagat hai' })).toBeVisible()
    await expectNoA11yViolations(page)
    await page.getByRole('radio', { name: 'English' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Welcome to Zubaan' })).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()
    await page.getByRole('button', { name: 'Allow microphone' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'New agreement' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start talking' })).toBeVisible()
  })

  test('welcome: sample agreements open without asking for the microphone', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('radio', { name: 'English' }).click()
    await page.getByRole('button', { name: 'Try with sample data' }).click()
    await expect(page.getByRole('button', { name: 'Remove sample data' })).toBeVisible()
  })
})

test.describe('practice runs', () => {
  test.beforeEach(async ({ page }) => {
    await seedSettings(page)
    await page.goto('/')
  })

  test('painting: check, practice yes from both, undo window, nothing saved', async ({ page }) => {
    await expectNoA11yViolations(page)
    await practice(page, /3-Din Painting/)
    await expect(page.getByText(/Practice: yeh asli samjhauta nahi/)).toBeVisible()
    await expect(page.getByText(/Toh baat pakki hui: Painting, 3 din ke liye, 800 rupaye roz ka/)).toBeVisible()
    const card = page.locator('article')
    for (const text of ['₹800', 'roz ka', '3 din', 'Shanivar', 'Chai-nashta', 'Ramesh', 'Sharma']) await expect(card).toContainText(text)
    await expectNoA11yViolations(page)

    await page.getByRole('button', { name: 'Sab sahi hai — aage' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Dono ki Haan' })).toBeVisible()
    await expect(page.getByRole('status').filter({ hasText: '0 / 2 ne Haan kaha' })).toBeVisible()
    await page.getByRole('button', { name: 'Practice: Karigar ki Haan' }).click()
    await expect(page.getByText('1 / 2 ne Haan kaha')).toBeVisible()
    await page.getByRole('button', { name: 'Practice: Malik ki Haan' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Samjhauta pakka ho raha hai…' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Ruko, wapas' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1, name: 'Practice poori' })).toBeVisible({ timeout: 25_000 })
    await page.getByRole('button', { name: 'Home par jaayein', exact: true }).click()
  })

  test('undo during the seal window returns to consent with both cleared', async ({ page }) => {
    await practice(page, /3-Din Painting/)
    await page.getByRole('button', { name: 'Sab sahi hai — aage' }).click()
    await page.getByRole('button', { name: 'Practice: Karigar ki Haan' }).click()
    await page.getByRole('button', { name: 'Practice: Malik ki Haan' }).click()
    await page.getByRole('button', { name: 'Ruko, wapas' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Dono ki Haan' })).toBeVisible()
    await expect(page.getByText('0 / 2 ne Haan kaha')).toBeVisible()
  })

  test('hindi carpentry: undecided payment day blocks agreeing until "decide later"', async ({ page }) => {
    await page.getByRole('button', { name: /Bhasha/ }).click()
    await page.getByRole('radio', { name: /हिंदी/ }).click()
    await page.getByRole('button', { name: 'बंद करें' }).click()
    await page.getByRole('button', { name: 'अभ्यास करें' }).click()
    await page.getByRole('button', { name: /बढ़ई फिटिंग/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'शर्तें जाँचिए' })).toBeVisible({ timeout: 40_000 })
    await expect(page.locator('article')).toContainText('₹11,000')
    const proceed = page.getByRole('button', { name: 'सब सही है — आगे' })
    await expect(proceed).toBeDisabled()
    await expect(page.getByText(/पहले बाकी शर्तें भरें/)).toBeVisible()
    await page.getByRole('button', { name: /बाद में तय करेंगे/ }).click()
    await expect(proceed).toBeEnabled()
  })

  test('editing the wage updates the terms; an empty wage cannot be saved', async ({ page }) => {
    await practice(page, /Mahine ka Cook/)
    await page.getByRole('button', { name: /^Mazdoori.*Badlein$/ }).click()
    await page.locator('#field-rate').fill('')
    await expect(page.getByRole('button', { name: 'Save karein' })).toBeDisabled()
    await expect(page.getByText('Sirf ankon mein rakam likhein, jaise 800')).toBeVisible()
    await page.locator('#field-rate').fill('6000')
    await page.locator('#field-rate').press('Enter')
    await expect(page.locator('article')).toContainText('₹6,000')
  })

  test('back button during Check asks before discarding', async ({ page }) => {
    await practice(page, /3-Din Painting/)
    await page.goBack()
    await expect(page.getByRole('dialog', { name: 'Yeh samjhauta mitaa dein?' })).toBeVisible()
    await page.getByRole('button', { name: 'Nahi, rakhein' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Shartein jaanchiye' })).toBeVisible()
  })
})

test.describe('settings and guardrails', () => {
  test.beforeEach(async ({ page }) => {
    await seedSettings(page)
  })

  test('a blocked microphone explains how to fix it', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Baat shuru karein' }).click()
    await expect(page.getByRole('alert').first()).toContainText(/Mic band hai|awaaz-pehchaan nahi|Mic shuru nahi hua/, { timeout: 20_000 })
    await expect(page.getByRole('heading', { level: 1, name: 'Naya samjhauta' })).toBeVisible()
  })

  test('cloud AI needs an explicit disclosure before it is turned on', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByText('Advanced / Technical').click()
    await page.getByRole('radio', { name: 'Groq · Llama 3.3 70B' }).click()
    await expect(page.getByRole('dialog', { name: 'Groq · Llama 3.3 70B' })).toContainText('groq')
    await page.getByRole('button', { name: 'Theek hai' }).click()
    await expect(page.getByText(/Key nahi daali — seedhe niyam/)).toBeVisible()
    await page.getByRole('button', { name: 'Band karein' }).last().click()
    await expect(page.getByText(/Likhawat samajhne ke liye groq ko bheji jaati hai/)).toBeVisible()
  })

  test('app lock hides everything until the PIN is entered', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByLabel('4 ank ka PIN').fill('1234')
    await page.getByLabel('PIN dobara daalein').fill('1234')
    await page.getByRole('button', { name: 'PIN lagaayein' }).click()
    await expect(page.getByText('PIN laga hai')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Zubaan band hai' })).toBeVisible()
    // Nothing around the lock may reach settings (which could remove the PIN).
    await expect(page.getByRole('button', { name: 'Settings' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Bhasha/ })).toHaveCount(0)
    // A typed screen address never gets past the lock either.
    for (const route of ['hisaab', 'agreements', 'receipt', 'ask', 'paper', 'settings']) {
      await page.goto(`/#/${route}`)
      await expect(page.getByRole('heading', { level: 1, name: 'Zubaan band hai' })).toBeVisible()
      await expect(page.getByText(/ZBN-\d{4}-\d{4}/)).toHaveCount(0)
    }
    await page.goto('/')
    await page.getByLabel('4 ank ka PIN').fill('9999')
    await page.getByRole('button', { name: 'Kholein' }).click()
    await expect(page.getByRole('alert')).toContainText('PIN galat hai')
    await page.getByLabel('4 ank ka PIN').fill('1234')
    await page.getByRole('button', { name: 'Kholein' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Naya samjhauta' })).toBeVisible()
    // Removing the lock needs the current PIN.
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByLabel('Abhi ka PIN').fill('0000')
    await page.getByRole('button', { name: 'PIN hataayein' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'PIN galat hai' })).toBeVisible()
    await expect(page.getByText('PIN laga hai')).toBeVisible()
  })

  test('check a receipt rejects text without a code', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Raseed jaanchein' }).click()
    await page.getByLabel('Raseed ka message ya code').fill('hello')
    await page.getByRole('button', { name: 'Jaanchein' }).click()
    await expect(page.getByRole('heading', { name: /Zubaan ka jaanch code nahi mila/ })).toBeVisible()
    await expectNoA11yViolations(page)
  })
})
