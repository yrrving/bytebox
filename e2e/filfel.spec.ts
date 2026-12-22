import { test, expect } from '@playwright/test'

/**
 * Ett verktyg får aldrig tiga när en fil inte går att använda, och aldrig
 * påstå något om filen som det inte vet.
 */

test.use({ locale: 'sv-SE' })

const TRASIG = { name: 'trasig.png', mimeType: 'image/png', buffer: Buffer.from('det här är ingen bild') }

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

const BILDVERKTYG = [
  '/bildkomprimering',
  '/metadata-tvatt',
  '/png-till-svg',
  '/skarfilsgenerator',
  '/bildbeskärare',
  '/bakgrundsborttagare',
  '/ascii-konst',
  '/ocr',
]

for (const route of BILDVERKTYG) {
  test(`${route} säger till när bilden är trasig`, async ({ page }) => {
    await page.goto(`.${route}`, { waitUntil: 'networkidle' })
    await page.locator('input[type=file]').first().setInputFiles(TRASIG)
    await expect(page.getByText('Kunde inte läsa bildfilen')).toBeVisible()
  })
}

test('en ren PNG påstås inte ha dold information', async ({ page }) => {
  await page.goto('./metadata-tvatt', { waitUntil: 'networkidle' })
  await page.locator('input[type=file]').first().setInputFiles({ name: 'ren.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByText('Ingen metadata hittades')).toBeVisible()
})

test('en WebP som inte går att läsa av påstås inte vara ren', async ({ page }) => {
  await page.goto('./metadata-tvatt', { waitUntil: 'networkidle' })
  // En riktig WebP, gjord av webbläsaren själv.
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 4
    return canvas.toDataURL('image/webp').split(',')[1]
  })
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'bild.webp', mimeType: 'image/webp', buffer: Buffer.from(base64, 'base64') })
  await expect(page.getByText('Det går inte att se vad som är dolt')).toBeVisible()
  await expect(page.getByText('redan ren')).toHaveCount(0)
})
