import { expect, test, type Page } from '@playwright/test'
import { confirmPaymentTerms, expectNoA11yViolations, installSpeechSessions, installVoices, seedSettings } from './support'

const ENROL_WORKER = ['Main Raju, haan theek hai.']
const ENROL_EMPLOYER = ['Main Verma, haan koi dikkat nahi.']
const CONVERSATION = [
  'Bhaiya mujhe bathroom ki safai karwani hai.',
  'Safai ka kaam karta hoon. Poore kaam ka 1500 rupaye lagega.',
  'Theek hai 1200 rupaye poore kaam ka pakka, do din mein khatam karna.',
  'Kaam khatam hone ke baad paisa de dunga.',
]
const YES = ['Haan, main sehmat hoon.']

async function enrolAndTalk(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Baat shuru karein' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pehle naam aur haan' })).toBeVisible()
  await expect(page.getByText(/Karigar ne haan kaha — Raju/)).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText(/Malik ne haan kaha — Verma/)).toBeVisible({ timeout: 10_000 })
  await expectNoA11yViolations(page)
  await page.getByRole('button', { name: 'Ab baat shuru karein' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sun raha hai' })).toBeVisible()
  await expect(page.getByText('REC')).toBeVisible()
  await expect(page.getByText(/Kaam khatam hone ke baad paisa/).first()).toBeVisible({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Ho gaya' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Shartein jaanchiye' })).toBeVisible({ timeout: 20_000 })
}

test('real agreement: voice enrolment, check, each party says yes in their own voice, copy sent, receipt verifies', async ({ page, context }) => {
  test.setTimeout(120_000)
  await seedSettings(page)
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_EMPLOYER, CONVERSATION, YES, YES])
  await installVoices(page, ['W', 'E', 'W', 'E'])
  await enrolAndTalk(page)

  const card = page.locator('article')
  for (const text of ['Safai (Cleaning)', '₹1,200', 'poore kaam ka', '2 din', 'Kaam khatam hone par', 'Raju', 'Verma']) await expect(card).toContainText(text)
  await confirmPaymentTerms(page)
  await page.getByRole('button', { name: 'Sab sahi hai — aage' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Dono ki Haan' })).toBeVisible()
  await expect(page.getByText(/Karigar ne Haan kaha ✓/)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { level: 1, name: 'Samjhauta pakka ho raha hai…' })).toBeVisible()

  await expect(page.getByRole('heading', { level: 1, name: /Samjhauta pakka.*ZBN/ })).toBeVisible({ timeout: 15_000 })
  const heading = (await page.getByRole('heading', { level: 1 }).textContent()) ?? ''
  const pactId = /ZBN-\d{4}-\d{4}/.exec(heading)?.[0] ?? ''
  expect(pactId).not.toBe('')
  await expect(page.getByRole('status').filter({ hasText: /Is phone ke record se mel khata hai/ })).toBeVisible()
  await expect(page.getByText(/Karigar: apni awaaz mein \(awaaz mili\)/)).toBeVisible()
  await expect(page.getByText('Dono ne recording ke liye haan kaha')).toBeVisible()
  await expect(page.getByText('Poori awaaz saboot ke liye save hai')).toBeVisible()
  await expect(page.getByText(/sarkari registered contract nahi/).first()).toBeVisible()
  await expect(page.getByText('Abhi copy nahi bheji gayi')).toBeVisible()
  await expectNoA11yViolations(page)

  // WhatsApp to a number that is not in contacts.
  await context.route('https://wa.me/**', (route) => route.fulfill({ body: 'ok' }))
  await page.getByLabel(/Phone number/).fill('98765 43210')
  const popupPromise = context.waitForEvent('page')
  await page.getByRole('button', { name: 'WhatsApp par' }).click()
  const popup = await popupPromise
  const url = new globalThis.URL(popup.url())
  expect(url.pathname).toBe('/919876543210')
  const shared = url.searchParams.get('text') ?? ''
  expect(shared).toContain(pactId)
  expect(shared).toContain('₹1,200')
  expect(shared).toMatch(/ZB[01]\.[A-Za-z0-9_-]+/)
  await popup.close()
  await expect(page.getByText(/Copy bhejne ke liye WhatsApp khola gaya/)).toBeVisible()

  // Telegram share carries the same code.
  await context.route('https://t.me/**', (route) => route.fulfill({ body: 'ok' }))
  const tgPromise = context.waitForEvent('page')
  await page.getByRole('button', { name: 'Telegram par' }).click()
  const tg = await tgPromise
  expect(new globalThis.URL(tg.url()).searchParams.get('text')).toContain(pactId)
  await tg.close()

  // Receipt image download.
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Raseed ki photo save karein' }).click()
  expect((await downloadPromise).suggestedFilename()).toBe(`Zubaan-${pactId}.png`)

  // The short code printed on the receipt identifies it on this phone.
  await page.getByText('Technical jaankari').click()
  const short = (await page.locator('details span.font-mono').first().textContent())?.trim() ?? ''

  // Anyone can check the shared message in "Check a receipt".
  await page.getByRole('button', { name: 'Home par jaayein', exact: true }).click()
  await page.getByRole('button', { name: 'Raseed jaanchein' }).click()
  await page.getByLabel('Raseed ka message ya code').fill(shared)
  await page.getByRole('button', { name: 'Jaanchein' }).click()
  await expect(page.getByRole('heading', { name: /Phone [0-9A-F]{4}-[0-9A-F]{4} ne is raseed par sign kiya tha/ })).toBeVisible()
  await expect(page.getByText('Is phone par bhi yahi samjhauta save hai.')).toBeVisible()
  await page.getByLabel('Raseed ka message ya code').fill(short)
  await page.getByRole('button', { name: 'Jaanchein' }).click()
  await expect(page.getByRole('status').filter({ hasText: `samjhauta #${pactId} ka hai` }).first()).toBeVisible()

  // The list shows names; deleting needs a deliberate hold and leaves a marker.
  await page.getByRole('button', { name: 'Home par jaayein', exact: true }).click()
  await page.getByRole('button', { name: /Saare samjhaute \(1\)/ }).click()
  await page.getByLabel(/Naam, kaam ya rakam/).fill('raju')
  await page.getByRole('button', { name: new RegExp(`Raju.*${pactId}`) }).click()
  // An agreement opens on its account (hisaab); back returns to the list.
  await expect(page.getByRole('heading', { level: 1, name: 'Hisaab' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Saare samjhaute' })).toBeVisible()
  await page.getByRole('button', { name: new RegExp(`Raju.*${pactId}`) }).click()
  await page.getByRole('button', { name: 'Samjhauta dekhein' }).click()
  await page.getByText('Yeh samjhauta hataayein').click()
  const hold = page.getByRole('button', { name: /Hataane ke liye dabaakar rakhein/ })
  await hold.hover()
  await page.mouse.down()
  await page.waitForTimeout(1800)
  await page.mouse.up()
  await expect(page.getByRole('alert').filter({ hasText: `Samjhauta #${pactId} hataya gaya` })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Naya samjhauta' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('zubaan.deleted.v1'))).toContain(pactId)
})

test("the employer cannot say the worker's yes: a different voice is refused", async ({ page }) => {
  test.setTimeout(90_000)
  await seedSettings(page)
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_EMPLOYER, CONVERSATION, YES])
  await installVoices(page, ['W', 'E', 'E'])
  await enrolAndTalk(page)
  await confirmPaymentTerms(page)
  await page.getByRole('button', { name: 'Sab sahi hai — aage' }).click()
  await expect(page.getByRole('alert')).toContainText('Yeh awaaz Karigar ki nahi lagti', { timeout: 15_000 })
  await expect(page.getByText('0 / 2 ne Haan kaha')).toBeVisible()
})

test('the same person cannot enrol as both parties', async ({ page }) => {
  await seedSettings(page)
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_WORKER])
  await installVoices(page, ['W', 'W'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Baat shuru karein' }).click()
  await expect(page.getByRole('alert')).toContainText('Dono awaazein ek jaisi lag rahi hain', { timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Ab baat shuru karein' })).toHaveCount(0)
})

test('saying "Nahi" to recording stops before anything is recorded', async ({ page }) => {
  await seedSettings(page)
  await installSpeechSessions(page, [['Nahi, recording nahi chahiye']])
  await installVoices(page, ['W'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Baat shuru karein' }).click()
  await expect(page.getByRole('alert')).toContainText('Bina anumati ke recording nahi hogi', { timeout: 15_000 })
})

test('an unfinished agreement survives a reload and can be resumed', async ({ page }) => {
  test.setTimeout(90_000)
  await seedSettings(page)
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_EMPLOYER, CONVERSATION])
  await installVoices(page, ['W', 'E'])
  await enrolAndTalk(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Adhoora samjhauta' })).toBeVisible()
  await expect(page.getByText(/Raju · Safai/)).toBeVisible()
  await page.getByRole('button', { name: 'Jaari rakhein' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Shartein jaanchiye' })).toBeVisible()
  await expect(page.locator('article')).toContainText('₹1,200')
})

test('10 seconds of silence pauses and shows the spoken re-prompt', async ({ page }) => {
  await seedSettings(page)
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_EMPLOYER, []])
  await installVoices(page, ['W', 'E'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Baat shuru karein' }).click()
  await page.getByRole('button', { name: 'Ab baat shuru karein' }).click({ timeout: 15_000 })
  await expect(page.getByRole('alert').first()).toContainText('Koi aawaz nahi aayi', { timeout: 20_000 })
  await expect(page.getByRole('button', { name: /Phir se sunein/ })).toBeVisible()
})

test('hands-free: the session ends by itself when the conversation goes quiet', async ({ page }) => {
  test.setTimeout(90_000)
  await seedSettings(page)
  await installSpeechSessions(page, [
    ENROL_WORKER,
    ENROL_EMPLOYER,
    ['Mera naam Verma hai, bathroom ki safai karwani hai.', 'Main Raju hoon, poore kaam ka 1200 rupaye, do din mein khatam. Theek hai pakka.'],
  ])
  await installVoices(page, ['W', 'E'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Baat shuru karein' }).click()
  await page.getByRole('button', { name: 'Ab baat shuru karein' }).click({ timeout: 15_000 })
  await expect(page.getByText(/Theek hai pakka/).first()).toBeVisible({ timeout: 10_000 })

  const countdown = page.getByText('Baat khatam?')
  await expect(countdown).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: /Aur sunein/ }).click()
  await expect(countdown).toBeHidden()
  await expect(countdown).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { level: 1, name: 'Shartein jaanchiye' })).toBeVisible({ timeout: 25_000 })
  await expect(page.locator('article')).toContainText('₹1,200')
})

test('discarding a long recording asks first', async ({ page }) => {
  test.setTimeout(60_000)
  await seedSettings(page)
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_EMPLOYER, CONVERSATION])
  await installVoices(page, ['W', 'E'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Baat shuru karein' }).click()
  await page.getByRole('button', { name: 'Ab baat shuru karein' }).click({ timeout: 15_000 })
  await page.waitForTimeout(10_500)
  await page.getByRole('button', { name: 'Mitaa dein' }).click()
  await expect(page.getByRole('dialog', { name: 'Yeh samjhauta mitaa dein?' })).toBeVisible()
  await page.getByRole('button', { name: 'Haan, mitaa dein' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Naya samjhauta' })).toBeVisible()
})

test('"Next agreement" on the done screen starts the next recording', async ({ page }) => {
  test.setTimeout(90_000)
  await seedSettings(page)
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_EMPLOYER, CONVERSATION, YES, YES])
  await installVoices(page, ['W', 'E', 'W', 'E'])
  await enrolAndTalk(page)
  await confirmPaymentTerms(page)
  await page.getByRole('button', { name: 'Sab sahi hai — aage' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Samjhauta pakka.*ZBN/ })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Agla samjhauta' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pehle naam aur haan' })).toBeVisible()
})

test('two different agreed amounts must be resolved before anyone can agree', async ({ page }) => {
  test.setTimeout(90_000)
  await seedSettings(page)
  await installSpeechSessions(page, [
    ENROL_WORKER,
    ENROL_EMPLOYER,
    ['Bathroom ki safai karni hai, do din ka kaam.', 'Poore kaam ka 1200 rupaye pakka.', 'Nahi bhai, 1500 rupaye poore kaam ka pakka.', 'Kaam khatam hone ke baad paisa.'],
  ])
  await installVoices(page, ['W', 'E'])
  await enrolAndTalk(page)
  const conflict = page.getByRole('group', { name: 'Do alag rakam boli gayi — kaunsi sahi hai?' })
  await expect(conflict).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sab sahi hai — aage' })).toBeDisabled()
  await expect(page.getByText(/Pehle baaki shartein bharein: .*sahi rakam/)).toBeVisible()
  await expectNoA11yViolations(page)
  await conflict.getByRole('button', { name: /₹1,200/ }).click()
  await expect(conflict).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Sab sahi hai — aage' })).toBeDisabled()
  await page.getByRole('button', { name: /^✓ .*: poore kaam ka$/ }).click()
  await page.getByRole('button', { name: /^✓ .*: Kaam khatam hone par$/ }).click()
  await expect(page.locator('article')).toContainText('₹1,200')
  await expect(page.getByRole('button', { name: 'Sab sahi hai — aage' })).toBeEnabled()
})

test('voice match field test records genuine and impostor attempts without audio', async ({ page }) => {
  test.setTimeout(90_000)
  await seedSettings(page)
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_EMPLOYER, YES, YES])
  // Person 1 enrols as W, person 2 as E; then a genuine attempt (W on person 1's turn) and an impostor (E on person 1's turn).
  await installVoices(page, ['W', 'E', 'W', 'E'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByText('Advanced / Technical').click()
  await page.getByRole('button', { name: 'Awaaz-pehchaan jaanch (field test)' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Awaaz-pehchaan jaanch' })).toBeVisible()
  await page.getByRole('button', { name: /Vyakti 1: apna naam boliye/ }).click()
  await expect(page.getByRole('button', { name: /✓ Vyakti 1/ })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: /Vyakti 2: apna naam boliye/ }).click()
  await expect(page.getByRole('button', { name: /✓ Vyakti 2/ })).toBeVisible({ timeout: 15_000 })

  await page.getByRole('button', { name: /Vyakti 1 bolein/ }).click()
  await expect(page.getByText(/Vyakti 1 ki koshish: mila/).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('radio', { name: 'Vyakti 2' }).check()
  await page.getByRole('button', { name: /Vyakti 1 bolein/ }).click()
  await expect(page.getByText(/Vyakti 1 ki koshish: nahi mila/).first()).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('2 koshishein save hain')).toBeVisible()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Ank CSV file mein save karein' }).click()
  const csv = await (await download).createReadStream().then(async (s) => {
    let text = ''
    for await (const chunk of s) text += chunk
    return text
  })
  const [, genuine, impostor] = csv.trim().split('\n')
  expect(genuine).toMatch(/,1,1,1,/)
  expect(impostor).toMatch(/,1,2,0,.*,mismatch,/)
  // No audio is kept by the field test.
  const clips = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const req = indexedDB.open('zubaan')
        req.onsuccess = () => {
          const db = req.result
          if (!db.objectStoreNames.contains('recordings')) return resolve(0)
          const count = db.transaction('recordings').objectStore('recordings').count()
          count.onsuccess = () => resolve(count.result)
        }
        req.onerror = () => resolve(0)
      }),
  )
  expect(clips).toBe(0)
})

test('a misheard yes in the right voice can be confirmed with a button; the wrong voice never can', async ({ page }) => {
  test.setTimeout(90_000)
  await seedSettings(page)
  // Worker's yes is misheard ("aan main sahmat"), employer's attempt comes in the worker's voice.
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_EMPLOYER, CONVERSATION, ['aan main sahmat hoon'], ['aan main sahmat hoon']])
  await installVoices(page, ['W', 'E', 'W', 'W'])
  await enrolAndTalk(page)
  await confirmPaymentTerms(page)
  await page.getByRole('button', { name: 'Sab sahi hai — aage' }).click()
  const confirm = page.getByRole('alert').filter({ hasText: 'Kya aapne Haan kaha?' })
  await expect(confirm).toContainText('aan main sahmat hoon', { timeout: 15_000 })
  await confirm.getByRole('button', { name: 'Haan, maine Haan kaha' }).click()
  await expect(page.getByText(/Karigar \(.*\) ne Haan kaha ✓/)).toBeVisible()
  await expect(page.getByText(/shabd saaf na sunne par button se pakka kiya/)).toBeVisible()
  // Employer's turn in the worker's voice: refused, and no confirm button is offered.
  await expect(page.getByRole('alert')).toContainText('Yeh awaaz Malik ki nahi lagti', { timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Haan, maine Haan kaha' })).toHaveCount(0)
})

test('each person enrols and agrees in their own language', async ({ page }) => {
  test.setTimeout(90_000)
  await seedSettings(page)
  await installSpeechSessions(page, [[], ['என் பெயர் முருகன், ரெக்கார்டிங்குக்கு ஆமாம்'], ENROL_EMPLOYER, CONVERSATION, ['ஆமாம், நான் ஒப்புக்கொள்கிறேன்']])
  await installVoices(page, ['W', 'E', 'W'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Baat shuru karein' }).click()
  await page.getByLabel('Karigar ki bhasha').selectOption('tamil')
  await expect(page.getByRole('heading', { level: 2, name: /முறை/ })).toBeVisible()
  await expect(page.getByText(/முருகன்/).first()).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Ab baat shuru karein' }).click({ timeout: 15_000 })
  await expect(page.getByText(/Kaam khatam hone ke baad paisa/).first()).toBeVisible({ timeout: 10_000 })
  await page.getByRole('button', { name: 'Ho gaya' }).click()
  await confirmPaymentTerms(page)
  await page.getByRole('button', { name: 'Sab sahi hai — aage' }).click({ timeout: 20_000 })
  // The worker's turn is shown in Tamil even though the app is in Hinglish.
  const turn = page.locator('section[lang="ta-IN"]')
  await expect(turn).toBeVisible()
  await expect(page.getByText(/Karigar \(.*\) ne Haan kaha ✓/)).toBeVisible({ timeout: 15_000 })
})

test('a broken receipt link opens the checker instead of a blank page', async ({ page }) => {
  await seedSettings(page)
  await page.goto('/#verify=%E0%A4')
  await expect(page.getByRole('heading', { level: 1, name: 'Raseed jaanchein' })).toBeVisible()
  await page.goto('/#verify=ZB0.eyJpZCI6IngifQ')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Raseed jaanchein' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /jaanch code toota hua|jaanch code nahi mila/i })).toBeVisible()
})

test('an enrolment that yields no usable voice is asked again, never accepted unchecked', async ({ page }) => {
  await seedSettings(page)
  await installSpeechSessions(page, [ENROL_WORKER, ENROL_WORKER])
  await page.addInitScript(() => {
    // Audio is captured but produces no signature (e.g. too short / unusable).
    Object.defineProperty(window, '__ZUBAAN_TEST_VOICE__', { configurable: true, value: () => null })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Baat shuru karein' }).click()
  await expect(page.getByRole('alert')).toContainText('Awaaz saaf nahi aayi', { timeout: 15_000 })
  await expect(page.getByText(/Karigar ne haan kaha/)).toHaveCount(0)
})
