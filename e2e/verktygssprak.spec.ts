import { test, expect, type Page } from '@playwright/test'

/**
 * Verktygens inre vyer syns först när en fil är vald, så startläget säger
 * inget om dem. Här körs de med riktiga filer på andra språk än svenska.
 */

/** En sekund ton som WAV, gjord här så att inga filer behöver ligga i repot. */
function wav(): Buffer {
  const antal = 8000
  const b = Buffer.alloc(44 + antal * 2)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + antal * 2, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(8000, 24)
  b.writeUInt32LE(16000, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(antal * 2, 40)
  for (let i = 0; i < antal; i++) b.writeInt16LE(Math.round(Math.sin(i / 5) * 8000), 44 + i * 2)
  return b
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)
const SRT = Buffer.from('1\n00:00:01,000 --> 00:00:04,000\nHi\n')

async function lämnaFil(page: Page, route: string, name: string, mimeType: string, buffer: Buffer) {
  await page.goto(`.${route}`, { waitUntil: 'networkidle' })
  await page.locator('input[type=file]').first().setInputFiles({ name, mimeType, buffer })
}

test.describe('engelska', () => {
  test.use({ locale: 'en-GB' })

  test('Bild till vektor', async ({ page }) => {
    await lämnaFil(page, '/png-till-svg', 'a.png', 'image/png', PNG)
    await expect(page.getByRole('button', { name: 'Black and white' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('slider', { name: /Threshold/ })).toBeVisible()
    await page.getByRole('button', { name: 'Convert to SVG' }).click()
    await expect(page.getByRole('button', { name: 'Download SVG' })).toBeVisible()
  })

  test('Undertexter', async ({ page }) => {
    await lämnaFil(page, '/srt-redigerare', 'a.srt', 'text/plain', SRT)
    await expect(page.getByText('Text blocks: 1')).toBeVisible()
    await expect(page.getByLabel('Start time, text block 1')).toHaveValue('00:00:01,000')
    await page.getByLabel('Start time, text block 1').fill('fel')
    await expect(page.getByRole('alert')).toContainText('Invalid timestamp: "fel"')
  })

  test('Undertexter förklarar vilket block som är fel', async ({ page }) => {
    await lämnaFil(page, '/srt-redigerare', 'a.srt', 'text/plain', Buffer.from(`${SRT}\n2\ningen tid här\n`))
    await expect(page.getByRole('alert')).toContainText('time line in text block 2')
  })

  test('Klipp ljud', async ({ page }) => {
    await lämnaFil(page, '/ljudklipp', 'a.wav', 'audio/wav', wav())
    await expect(page.getByRole('slider', { name: /Start/ })).toBeVisible()
    await expect(page.getByText('Selected length: 0:01.00')).toBeVisible()
    const nedladdning = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Trim and download' }).click()
    expect((await nedladdning).suggestedFilename()).toBe('a-trimmed.wav')
  })

  test('Byt format', async ({ page }) => {
    await lämnaFil(page, '/mediakonverterare', 'a.wav', 'audio/wav', wav())
    await expect(page.getByRole('radio', { name: 'WAV (uncompressed audio)' })).toBeChecked()
    await page.getByRole('button', { name: 'Convert', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Download a.wav' })).toBeVisible()
  })

  test('Byt format förklarar felet på besökarens språk', async ({ page }) => {
    await lämnaFil(page, '/mediakonverterare', 'a.wav', 'audio/wav', Buffer.from('inget ljud'))
    await page.getByRole('button', { name: 'Convert', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('The file could not be converted')
  })
})

test.describe('tyska', () => {
  test.use({ locale: 'de-DE' })

  test('Många QR-koder', async ({ page }) => {
    await page.goto('./qr-kod', { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Mehrere Codes' }).click()
    await page.getByRole('button', { name: 'QR-Codes erstellen' }).click()
    await expect(page.getByRole('alert')).toContainText('Mindestens eine Zeile')
    await page.getByLabel('Liste mit einer Zeile pro QR-Code').fill('eins\nzwei, Etikett')
    await page.getByRole('button', { name: 'QR-Codes erstellen' }).click()
    await expect(page.getByText('Erstellte QR-Codes: 2')).toBeVisible()
  })

  test('Broderi', async ({ page }) => {
    await lämnaFil(page, '/brodyrkortsvisare', 'a.pes', 'application/octet-stream', Buffer.from('nej'))
    await expect(page.getByRole('alert')).toContainText('Die Datei konnte nicht gelesen werden')
  })

  test('Video till GIF', async ({ page }) => {
    await lämnaFil(page, '/video-till-gif', 'a.txt', 'text/plain', Buffer.from('nej'))
    await expect(page.getByRole('alert')).toContainText('Videodatei')
  })

  test('PadGrid och TrainCells', async ({ page }) => {
    for (const route of ['./padgrid', './traincells']) {
      await page.goto(route)
      await expect(page.getByRole('button', { name: 'Vollbild' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'In neuem Tab öffnen' })).toBeVisible()
    }
  })
})
