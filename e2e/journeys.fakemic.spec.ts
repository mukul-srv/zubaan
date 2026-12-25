import { expect, test, type Page } from '@playwright/test'
import { confirmPaymentTerms, installSpeechSessions, installVoices, seedSettings } from './support'

test.use({ viewport: { width: 390, height: 844 } })

async function enrolTalkAndAgree(page: Page, l: { start: string; next: string; done: string; allCorrect: string; saved: RegExp }, lastWords: RegExp) {
  await page.getByRole('button', { name: l.start, exact: true }).click()
  await page.getByRole('button', { name: l.next }).click({ timeout: 20_000 })
  await expect(page.getByText(lastWords).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: l.done, exact: true }).click()
  await confirmPaymentTerms(page)
  await page.getByRole('button', { name: l.allCorrect }).click({ timeout: 20_000 })
  await expect(page.getByRole('heading', { level: 1, name: l.saved })).toBeVisible({ timeout: 30_000 })
  return /ZBN-\d{4}-\d{4}/.exec((await page.getByRole('heading', { level: 1 }).textContent()) ?? '')?.[0] ?? ''
}

const EN = { start: 'Start talking', next: 'Now start talking', done: 'Done', allCorrect: 'All correct — continue', saved: /Agreement saved.*ZBN/ }

test('english: a real agreement, then "Change or renew" makes a new one that replaces it', async ({ page }) => {
  test.setTimeout(150_000)
  await seedSettings(page, { language: 'english' })
  const yes = ['Yes, I agree.']
  await installSpeechSessions(page, [
    ['My name is Raju, yes that is fine.'],
    ['My name is Verma, yes no problem.'],
    ['I need my flat painted.', 'Painting, 700 rupees per day.', 'Okay, 700 rupees a day for 5 days, payment on Saturday.'],
    yes,
    yes,
    ['My name is Raju, yes that is fine.'],
    ['My name is Verma, yes no problem.'],
    ['From now on it is 800 rupees per day.'],
    yes,
    yes,
  ])
  await installVoices(page, ['W', 'E', 'W', 'E', 'W', 'E', 'W', 'E'])
  await page.goto('/')
  const first = await enrolTalkAndAgree(page, EN, /payment on Saturday/)
  expect(first).not.toBe('')
  await expect(page.locator('main')).toContainText('₹700')

  await page.getByRole('button', { name: 'Change or renew' }).click()
  await expect(page.getByText(`Change: this agreement will replace #${first}`)).toBeVisible()
  await page.getByRole('button', { name: 'Now start talking' }).click({ timeout: 20_000 })
  await expect(page.getByText(/800 rupees per day/).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByText(`Changes from agreement #${first}`)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/₹700.*→.*₹800/)).toBeVisible()
  // Terms not spoken again are carried over.
  await expect(page.locator('article')).toContainText('Saturday')
  const proceed = page.getByRole('button', { name: EN.allCorrect })
  await expect(proceed).toBeDisabled()
  await page.getByRole('button', { name: /^✓ .*: Saturday$/ }).click()
  await expect(proceed).toBeDisabled()
  await page.getByRole('button', { name: '✓ Pay: ₹800', exact: true }).click()
  await expect(proceed).toBeDisabled()
  await page.getByRole('button', { name: /^✓ .*: per day$/i }).click()
  await proceed.click()
  await expect(page.getByRole('heading', { level: 1, name: /Agreement saved.*ZBN/ })).toBeVisible({ timeout: 30_000 })
  const second = /ZBN-\d{4}-\d{4}/.exec((await page.getByRole('heading', { level: 1 }).textContent()) ?? '')?.[0] ?? ''
  expect(second).not.toBe(first)
  await expect(page.getByText(`Replaces #${first}`)).toBeVisible()

  await page.getByRole('button', { name: 'Go home', exact: true }).click()
  await page.getByRole('navigation', { name: 'Main menu' }).getByRole('button', { name: 'Agreements' }).click()
  await expect(page.getByRole('button', { name: new RegExp(`Replaced by #${second}`) })).toBeVisible()
})

test('hindi: a real agreement spoken in Hindi is understood, agreed and saved', async ({ page }) => {
  test.setTimeout(120_000)
  await seedSettings(page, { language: 'hindi' })
  const yes = ['हाँ, मैं सहमत हूँ।']
  await installSpeechSessions(page, [
    ['मैं राजू, हाँ ठीक है।'],
    ['मैं वर्मा, हाँ कोई दिक्कत नहीं।'],
    ['पुताई का काम है।', 'आठ सौ रुपये रोज़ लगेगा।', 'ठीक है, 800 रुपये रोज़, तीन दिन का काम, पैसा शनिवार को।'],
    yes,
    yes,
  ])
  await installVoices(page, ['W', 'E', 'W', 'E'])
  await page.goto('/')
  const id = await enrolTalkAndAgree(page, { start: 'बात शुरू करें', next: 'अब बात शुरू करें', done: 'हो गया', allCorrect: 'सब सही है — आगे', saved: /समझौता पक्का.*ZBN/ }, /पैसा शनिवार को/)
  expect(id).not.toBe('')
  await expect(page.locator('main')).toContainText('₹800')
  await expect(page.locator('main')).toContainText('राजू')
})

test('nothing understood: "Speak again" listens again, "Fill in myself" opens the terms to type in', async ({ page }) => {
  test.setTimeout(120_000)
  await seedSettings(page)
  await installSpeechSessions(page, [['Main Raju, haan theek hai.'], ['Main Verma, haan koi dikkat nahi.'], ['Namaste bhai, kaise ho?'], ['Aur sab theek?']])
  await installVoices(page, ['W', 'E'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Baat shuru karein', exact: true }).click()
  await page.getByRole('button', { name: 'Ab baat shuru karein' }).click({ timeout: 20_000 })
  await expect(page.getByText(/kaise ho/).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Ho gaya', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Samajh nahi aaya' })).toBeVisible({ timeout: 20_000 })

  await page.getByRole('button', { name: 'Dobara bolein' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sun raha hai' })).toBeVisible()
  await expect(page.getByText(/Aur sab theek/).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Ho gaya', exact: true }).click()
  await page.getByRole('button', { name: 'Khud bharein' }).click({ timeout: 20_000 })

  await expect(page.getByRole('heading', { level: 1, name: 'Shartein jaanchiye' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sab sahi hai — aage' })).toBeDisabled()
  await page.getByRole('button', { name: /^Mazdoori.*Badlein$/ }).click()
  await page.locator('#field-rate').fill('900')
  await page.locator('#field-rate').press('Enter')
  await expect(page.locator('article')).toContainText('₹900')
})

test('closing the app at the check step and reopening it continues from the same step', async ({ page }) => {
  test.setTimeout(90_000)
  await seedSettings(page, { language: 'english' })
  await installSpeechSessions(page, [
    ['My name is Raju, yes that is fine.'],
    ['My name is Verma, yes no problem.'],
    ['I need my flat painted.', 'Painting, 700 rupees per day.', 'Okay, 700 rupees a day for 5 days, payment on Saturday.'],
  ])
  await installVoices(page, ['W', 'E', 'W', 'E'])
  await page.goto('/')
  await page.getByRole('button', { name: EN.start, exact: true }).click()
  await page.getByRole('button', { name: EN.next }).click({ timeout: 20_000 })
  await expect(page.getByText(/payment on Saturday/).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: EN.done, exact: true }).click()
  await expect(page.getByRole('button', { name: EN.allCorrect })).toBeVisible({ timeout: 20_000 })

  // Kill the app: a brand-new page in the same browser profile storage is a cold start.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Unfinished agreement' })).toBeVisible({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('button', { name: EN.allCorrect })).toBeVisible({ timeout: 10_000 })
  await expect(page.locator('article')).toContainText('700')
})
