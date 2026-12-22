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

test('dold text i en PNG och en JPEG hittas', async ({ page }) => {
  await page.goto('./metadata-tvatt', { waitUntil: 'networkidle' })
  // tEXt "Author" direkt efter IHDR, och en kommentar direkt efter SOI.
  const text = Buffer.concat([Buffer.from([0, 0, 0, 11]), Buffer.from('tEXtAuthor\0Anna'), Buffer.from([0x05, 0x44, 0xe6, 0x4d])])
  const png = Buffer.concat([PNG.subarray(0, 33), text, PNG.subarray(33)])
  const jpeg = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 4
      return canvas.toDataURL('image/jpeg').split(',')[1]
    }),
    'base64',
  )
  const kommentar = Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xfe, 0, 6]), Buffer.from('Anna'), jpeg.subarray(2)])
  const fil = page.locator('input[type=file]').first()

  await fil.setInputFiles({ name: 'ren.jpg', mimeType: 'image/jpeg', buffer: jpeg })
  await expect(page.getByText('redan ren')).toBeVisible()
  for (const [name, mimeType, buffer] of [['a.png', 'image/png', png], ['a.jpg', 'image/jpeg', kommentar]] as const) {
    await fil.setInputFiles({ name, mimeType, buffer })
    await expect(page.getByText('innehåller dold metadata'), name).toBeVisible()
  }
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
