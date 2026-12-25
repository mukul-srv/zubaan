import { expect, test, type Page } from '@playwright/test'
import { expectNoA11yViolations, seedSettings } from './support'

/** Journeys with no other coverage: the account statement round trip, settings, backup, lockout, demo routes. */

test.use({ viewport: { width: 390, height: 844 } })

async function loadSample(page: Page, button: string) {
  await page.goto('/')
  await page.getByRole('button', { name: button }).click()
  await expect(page.getByRole('button', { name: /Ramesh ↔ Sharma/ })).toBeVisible()
}

test('english: an account statement is copied, and Verify checks both the agreement and the account', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await seedSettings(page, { language: 'english' })
  await loadSample(page, 'Try with sample data')
  await page.getByRole('button', { name: /Ramesh ↔ Sharma/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: '₹1,800 due' })).toBeVisible()

  await page.getByRole('button', { name: 'Send the account' }).click()
  await page.getByRole('group', { name: 'Send the account' }).getByRole('button', { name: 'Copy the message' }).click()
  await expect(page.getByText(/Message copied/)).toBeVisible()
  const statement = await page.evaluate(() => navigator.clipboard.readText())
  expect(statement).toContain('ZBH1.')
  expect(statement).toContain('₹1,800')

  await page.getByRole('navigation', { name: 'Main menu' }).getByRole('button', { name: 'Verify' }).click()
  await page.getByLabel('Receipt message or code').fill(statement)
  await page.getByRole('button', { name: 'Check', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'The account was checked too' })).toBeVisible()
  await expect(page.getByText('This phone holds exactly the same account.')).toBeVisible()
  await expectNoA11yViolations(page)

  // An amount changed in the message text is flagged.
  await page.getByLabel('Receipt message or code').fill(statement.replaceAll('₹1,800', '₹9,800'))
  await page.getByRole('button', { name: 'Check', exact: true }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Careful: the message says ₹9,800' }).first()).toBeVisible()
})

test('hindi: hide amounts covers the home accounts, the list, the account and Ask; voice speed is kept', async ({ page }) => {
  await seedSettings(page, { language: 'hindi' })
  await loadSample(page, 'नमूना डेटा से देखें')
  await expect(page.getByRole('button', { name: /Ramesh ↔ Sharma.*₹1,800/ })).toBeVisible()

  await page.getByRole('button', { name: 'सेटिंग्स' }).click()
  const settings = page.getByRole('dialog', { name: 'सेटिंग्स' })
  await settings.getByRole('checkbox', { name: 'सूची में रकम छुपाएँ' }).check()
  await settings.getByRole('radio', { name: 'धीरे' }).check()
  await settings.getByRole('button', { name: 'बंद करें' }).last().click()

  await expect(page.getByRole('button', { name: /Ramesh ↔ Sharma.*₹ छुपा है/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Ramesh ↔ Sharma/ })).not.toContainText('₹1,800')
  await page.getByRole('button', { name: /Ramesh ↔ Sharma/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: '₹ छुपा है' })).toBeVisible()

  await page.getByRole('navigation', { name: 'मुख्य मेनू' }).getByRole('button', { name: 'पूछें' }).click()
  await page.getByRole('button', { name: 'कितना बाकी है?' }).click()
  await expect(page.getByText(/₹ छुपा है/).first()).toBeVisible()
  await expect(page.getByRole('main')).not.toContainText('₹1,800')

  await page.reload()
  await page.getByRole('button', { name: 'सेटिंग्स' }).click()
  await expect(page.getByRole('radio', { name: 'धीरे' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'सूची में रकम छुपाएँ' })).toBeChecked()
})

test('backup, delete everything (typed MITAO), then restore brings the agreements back', async ({ page }) => {
  await seedSettings(page)
  await loadSample(page, 'Namoona data se dekhein')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByText('Advanced / Technical').click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Backup (saare samjhaute file mein)' }).click()
  const backup = await (await downloadPromise).path()

  const remove = page.getByRole('button', { name: 'Saara data mitaayein' })
  await expect(remove).toBeDisabled()
  await page.getByLabel('Saara data mitaayein').fill('MITAO')
  await remove.click()
  await expect(page.getByRole('button', { name: 'Backup (saare samjhaute file mein)' })).toBeDisabled()

  await page.getByLabel('Backup se wapas laayein').setInputFiles(backup)
  await expect(page.getByRole('status').filter({ hasText: '3 samjhaute wapas aaye' })).toBeVisible()
  await page.getByRole('button', { name: 'Band karein' }).last().click()
  await expect(page.getByRole('button', { name: 'Saare samjhaute (3)' })).toBeVisible()
})

test('app lock: five wrong PINs make the next try wait, also after a reload', async ({ page }) => {
  await seedSettings(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('4 ank ka PIN').fill('2468')
  await page.getByLabel('PIN dobara daalein').fill('2468')
  await page.getByRole('button', { name: 'PIN lagaayein' }).click()
  await expect(page.getByText('PIN laga hai')).toBeVisible()
  await page.reload()

  for (let i = 0; i < 5; i++) {
    await page.getByLabel('4 ank ka PIN').fill('1111')
    await page.getByRole('button', { name: 'Kholein' }).click()
    await expect(page.getByRole('alert')).toContainText('PIN galat hai')
  }
  await expect(page.getByRole('status').filter({ hasText: /Kai baar galat PIN\. \d+ second baad/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Kholein' })).toBeDisabled()
  await page.reload()
  await expect(page.getByRole('status').filter({ hasText: /Kai baar galat PIN/ })).toBeVisible()
  await page.getByLabel('4 ank ka PIN').fill('2468')
  await expect(page.getByRole('button', { name: 'Kholein' })).toBeDisabled()
})

test('demo routes: moving between screens by address never leaves a "discard?" dialog behind', async ({ page }) => {
  await seedSettings(page)
  await page.goto('/#/check')
  await expect(page.getByRole('heading', { level: 1, name: 'Shartein jaanchiye' })).toBeVisible()
  for (const [route, heading] of [
    ['ask', 'Zubaan se poochhein'],
    // Restored samples without review evidence must return to Check before consent or sealing.
    ['agree', 'Shartein jaanchiye'],
    ['ask', 'Zubaan se poochhein'],
    ['sealing', 'Shartein jaanchiye'],
    ['receipt', /Samjhauta #ZBN/],
    ['hisaab', 'Hisaab'],
    ['paper', /Kaam ka samjhauta aur hisaab/],
    ['ask', 'Zubaan se poochhein'],
    ['check', 'Shartein jaanchiye'],
    ['home', 'Hisaab'],
  ] as const) {
    await page.evaluate((r) => (window.location.hash = `#/${r}`), route)
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Yeh samjhauta mitaa dein?' })).toHaveCount(0)
  }
})

test('with an app lock, deleting everything also needs the right PIN', async ({ page }) => {
  await seedSettings(page)
  await loadSample(page, 'Namoona data se dekhein')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('4 ank ka PIN').fill('2468')
  await page.getByLabel('PIN dobara daalein').fill('2468')
  await page.getByRole('button', { name: 'PIN lagaayein' }).click()
  await page.getByText('Advanced / Technical').click()
  await page.getByLabel('Saara data mitaayein').fill('MITAO')
  await page.getByLabel('App lock ka PIN bhi daalein').fill('1111')
  await page.getByRole('button', { name: 'Saara data mitaayein' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'PIN galat hai' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Backup (saare samjhaute file mein)' })).toBeEnabled()

  await page.getByLabel('App lock ka PIN bhi daalein').fill('2468')
  await page.getByRole('button', { name: 'Saara data mitaayein' }).click()
  await expect(page.getByRole('button', { name: 'Backup (saare samjhaute file mein)' })).toBeDisabled()
})

test('a microphone failure while agreeing explains itself in the app language, not with an error code', async ({ page }) => {
  await seedSettings(page, { language: 'english' })
  await page.goto('/#/agree')
  const proceed = page.getByRole('button', { name: 'All correct — continue' })
  await expect(proceed).toBeDisabled()
  for (const value of ['Ramesh', 'Sharma', '₹800', 'per day', 'Shanivar']) {
    await page.getByRole('button', { name: new RegExp(`^✓ .*: ${value}$`) }).click()
  }
  await proceed.click()
  const banner = page.getByRole('alert').filter({ hasText: 'Voice matching unavailable' })
  await expect(banner).toBeVisible({ timeout: 20_000 })
  await expect(banner).toContainText(/Please try again\.|Allow the microphone|Chrome/)
  await expect(banner).not.toContainText(/\b(error|denied|unsupported)\b/)
})

test('receipt "Another app": closing the share sheet is quiet, a real failure says try again', async ({ page }) => {
  await seedSettings(page, { language: 'english' })
  await page.addInitScript(() => {
    let calls = 0
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: () => Promise.reject(calls++ === 0 ? new DOMException('Share canceled', 'AbortError') : new Error('Share failed internally')),
    })
  })
  await page.goto('/#/receipt')
  const another = page.getByRole('button', { name: 'Another app' })
  await another.click()
  await expect(another).toBeEnabled()
  await expect(page.getByText('Share canceled')).toHaveCount(0)
  await another.click()
  await expect(page.getByText('Please try again.')).toBeVisible()
  await expect(page.getByText('Share failed internally')).toHaveCount(0)
})
