import { expect, test } from '@playwright/test'

test('10 seconds of silence triggers the spoken re-prompt (or demo fallback without speech service)', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Record conversation/ }).click()
  const alert = page.getByRole('alert').first()
  await expect(alert).toContainText(/Koi aawaz nahi suni gayi|Demo Preset Mode/, { timeout: 25_000 })
})
