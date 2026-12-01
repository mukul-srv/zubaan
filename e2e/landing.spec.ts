import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/** The landing site: a second Vite page, served at /site/ by `vite preview` and Docker (at / on Vercel). */
const LANDING = '/site/'

/** Collect console errors and uncaught exceptions from the page and its frames. */
function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

/** Open the landing and wait for the preloader to finish (it removes itself; a key press skips it). */
async function openLanding(page: Page) {
  await page.goto(LANDING)
  await expect(page.locator('#pre')).toHaveCount(0, { timeout: 10_000 })
  await expect(page.locator('html')).not.toHaveClass(/is-loading/)
}

const heroLine = (page: Page) => page.locator('#hero-title .t-main')

test.describe('landing site', () => {
  test('loads with the hero headline and no console errors', async ({ page }) => {
    const errors = watchErrors(page)
    await openLanding(page)
    await expect(page).toHaveTitle(/Zubaan/)
    await expect(heroLine(page)).toHaveText('ज़ुबान ही समझौता')
    await expect(page.getByRole('radio', { name: 'हिंदी' })).toHaveAttribute('aria-checked', 'true')
    await page.waitForLoadState('load')
    expect(errors).toEqual([])
  })

  test('the tuning band re-tunes the hero line by keyboard and by click', async ({ page }) => {
    await openLanding(page)
    const hindi = page.getByRole('radio', { name: 'हिंदी' })
    await hindi.focus()
    await page.keyboard.press('ArrowRight')
    const english = page.getByRole('radio', { name: 'English', exact: true })
    await expect(english).toHaveAttribute('aria-checked', 'true')
    await expect(english).toBeFocused()
    await expect(heroLine(page)).toHaveText('Your word is the agreement.')
    await expect(page.locator('html')).toHaveAttribute('data-station', 'en')

    await page.keyboard.press('ArrowLeft')
    await expect(hindi).toHaveAttribute('aria-checked', 'true')
    await expect(heroLine(page)).toHaveText('ज़ुबान ही समझौता')

    await page.getByRole('radio', { name: 'தமிழ், Tamil' }).click()
    await expect(page.getByRole('radio', { name: 'தமிழ், Tamil' })).toHaveAttribute('aria-checked', 'true')
    await expect(heroLine(page)).toHaveText('உங்கள் சொல்லே ஒப்பந்தம்.')
    await expect(heroLine(page)).toHaveAttribute('lang', 'ta')

    await page.getByRole('radio', { name: 'Hinglish' }).click()
    await expect(heroLine(page)).toHaveText('Zubaan hi samjhauta.')
  })

  for (const way of ['tapped sample', 'typed deal'] as const) {
    test(`try it: a ${way} gives four terms, two haans seal it on record`, async ({ page }) => {
      await openLanding(page)
      const deal = '800 roz, 6 din, paisa Shanivar ko, putai ka kaam'
      if (way === 'tapped sample') {
        await page.locator('#samples').getByRole('button', { name: deal }).click()
      } else {
        await page.getByLabel('Type a deal in Hindi, Hinglish or English').fill(deal)
        await page.getByRole('button', { name: 'Read it' }).click()
      }
      const terms = page.locator('#terms')
      await expect(terms).toBeVisible()
      await expect(terms.locator('[data-k="work"]')).toHaveText(/Painting.*Putai/)
      await expect(terms.locator('[data-k="pay"]')).toContainText('₹800')
      await expect(terms.locator('[data-k="days"]')).toHaveText('6 days')
      await expect(terms.locator('[data-k="payday"]')).toHaveText('Saturday')

      await page.getByRole('button', { name: 'All correct, go on' }).click()
      const karigar = page.locator('[data-haan="a"]')
      const malik = page.locator('[data-haan="b"]')
      await expect(malik).toBeDisabled()
      await karigar.click()
      await expect(malik).toBeEnabled()
      await malik.click()

      const receipt = page.locator('#receipt')
      await expect(receipt).toBeVisible()
      await expect(receipt).toContainText('ON RECORD')
      await expect(receipt).toContainText('Painting')
      await expect(receipt).toContainText('Saturday')
      await expect(page.locator('#rHaan')).toContainText('Karigar said haan · Malik said haan')
      await expect(page.locator('#rFp')).toHaveText(/^ZB1-DEMO [0-9A-F ]+$/)
      await expect(page.locator('#onRecordT')).toHaveText('ON RECORD')
    })
  }

  test('the phone frames the real app on its demo routes', async ({ page }) => {
    await openLanding(page)
    await page.locator('#app').scrollIntoViewIfNeeded()
    // on desktop the pinned scroll picks the screen, so any demo route is right here
    await expect(page.locator('#appFrame')).toHaveAttribute('src', /^\/app#\/[a-z]+$/)
    await expect(page.locator('#phone')).toHaveClass(/is-live/)
    const app = page.frameLocator('#appFrame')
    await expect(app.locator('#root')).not.toBeEmpty()

    // the swipe dots (mobile) or the screen index (desktop) drive the frame's hash
    await page.locator('#swipeDots [data-dot="hisaab"], #idxList [data-go="hisaab"]').locator('visible=true').first().click()
    await expect(page.locator('#phoneName')).toHaveText('Hisaab')
    await expect(app.getByText(/Hisaab/i).first()).toBeVisible()
    await page.locator('#prevScr').click()
    await expect(page.locator('#phoneName')).toHaveText('Sealed receipt')
    await expect(page.locator('#openScr')).toHaveAttribute('href', '/app#/receipt')
  })

  test('reduced motion: no preloader, the full page shows', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(LANDING)
    await expect(page.locator('html')).toHaveClass(/reduce/)
    await expect(page.locator('#pre')).toHaveCount(0)
    await expect(heroLine(page)).toHaveText('ज़ुबान ही समझौता')
    await expect(heroLine(page)).toBeVisible()
    for (const id of ['#hero', '#try', '#app', '#band']) await expect(page.locator(id)).toBeAttached()
    await page.locator('#samples .chip').first().click()
    await expect(page.locator('#terms [data-k="payday"]')).toHaveText('Saturday')
    await page.getByRole('radio', { name: 'English', exact: true }).click()
    await expect(heroLine(page)).toHaveText('Your word is the agreement.')
  })

  test('accessibility: no serious or critical axe violations', async ({ page }) => {
    await openLanding(page)
    // let the intro finish: mid-fade text would read as low contrast
    for (const sel of ['.hero .t-sub', '#hero-title .w', '.cap-tag']) {
      await expect.poll(() => page.locator(sel).evaluateAll((els) => els.every((e) => getComputedStyle(e).opacity === '1'))).toBe(true)
    }
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      // the framed app is covered by its own specs
      .exclude('#appFrame')
      .analyze()
    const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    expect(bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  })
})
