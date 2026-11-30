import { expect, test } from '@playwright/test'
import { expectNoA11yViolations, installSpeechSessions, seedSettings } from './support'

/**
 * Hisaab (account) journeys on the sample agreements. Ramesh's sample: 3.5 days × ₹800 = ₹2,800 earned,
 * ₹1,000 advance paid, so ₹1,800 is due. Sample agreements carry no enrolled voices, so a spoken "haan" is
 * recorded as "voice not checked" and a tap is allowed.
 */
async function openRamesh(page: import('@playwright/test').Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Namoona data se dekhein' }).click()
  await expect(page.getByText('Dena baaki')).toBeVisible()
  await page.getByRole('button', { name: /Ramesh ↔ Sharma/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Baaki ₹1,800' })).toBeVisible()
}

test('a spoken work day is confirmed by the employer and the account moves', async ({ page }) => {
  await seedSettings(page)
  await installSpeechSessions(page, [['aaj kaam kiya'], ['haan']])
  await openRamesh(page)
  await expect(page.getByText(/Hisaab ki kadi sahi hai: 5 entry/)).toBeVisible()

  await page.getByRole('button', { name: 'Bol kar likhein' }).click()
  // A work day counts against the employer, so Sharma must say yes.
  await expect(page.getByRole('heading', { name: 'Sharma ki haan chahiye' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Sharma ki haan chahiye' }).getByText('1 din kaam', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sharma se haan suniye' }).click()

  await expect(page.getByRole('heading', { level: 2, name: 'Baaki ₹2,600' })).toBeVisible()
  await expect(page.getByText(/Hisaab ki kadi sahi hai: 6 entry/)).toBeVisible()
  await expect(page.getByText(/Sharma ne haan kaha \(awaaz nahi jaanchi\)/)).toBeVisible()
  await expectNoA11yViolations(page)
})

test('a payment is confirmed by the worker; a wrong entry is cancelled, never erased', async ({ page }) => {
  await seedSettings(page)
  await openRamesh(page)

  await page.getByRole('button', { name: 'Paisa diya' }).click()
  await page.getByLabel('Rupaye').fill('1800')
  await page.getByLabel('Yeh advance hai (kaam se pehle)').uncheck()
  await page.getByRole('button', { name: '₹1,800 mazdoori mili' }).click()
  await expect(page.getByRole('heading', { name: 'Ramesh ki haan chahiye' })).toBeVisible()
  await page.getByRole('button', { name: 'Haan, sahi hai (bina awaaz)' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Hisaab barabar' })).toBeVisible()

  // Cancel the payment: the employer loses it, so this time the employer (Sharma) must agree.
  await page.getByRole('listitem').filter({ hasText: '₹1,800 mazdoori mili' }).getByRole('button', { name: 'Galat hai' }).click()
  await page.getByRole('button', { name: 'Haan, radd karna hai' }).click()
  await expect(page.getByRole('heading', { name: 'Sharma ki haan chahiye' })).toBeVisible()
  await page.getByRole('button', { name: 'Haan, sahi hai (bina awaaz)' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Baaki ₹1,800' })).toBeVisible()
  await expect(page.getByText('(radd)')).toBeVisible()
  await expect(page.getByText(/Hisaab ki kadi sahi hai: 7 entry/)).toBeVisible()
})

test('Ask Zubaan answers from the records, and the paper carries the dues statement', async ({ page }) => {
  await seedSettings(page)
  await openRamesh(page)

  await page.getByRole('button', { name: 'Kagaz / PDF' }).click()
  await expect(page.getByRole('button', { name: 'Print / PDF save karein' })).toBeVisible()
  await expect(page.getByText('Sharma par Ramesh ka ₹1,800 baaki hai', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Wapas', exact: true }).click()

  await page.getByRole('navigation', { name: 'Mukhya menu' }).getByRole('button', { name: 'Poochhein' }).click()
  await page.getByRole('textbox', { name: 'Zubaan se poochhein' }).fill('Ramesh ka kitna baaki hai?')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Ramesh ko Sharma se ₹1,800 milna baaki hai.')).toBeVisible()
  await page.getByRole('button', { name: 'Agla paisa kab dena hai?' }).click()
  await expect(page.getByText(/Agla paisa .* ko, Ramesh ko \(₹1,800 baaki\)/)).toBeVisible()
  await expectNoA11yViolations(page)
})

test('sample data is removed with one tap', async ({ page }) => {
  await seedSettings(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Namoona data se dekhein' }).click()
  await expect(page.getByRole('button', { name: 'Saare samjhaute (3)' })).toBeVisible()
  await page.getByRole('button', { name: 'Namoona data hatayein' }).click()
  await expect(page.getByRole('button', { name: 'Namoona data se dekhein' })).toBeVisible()
})
