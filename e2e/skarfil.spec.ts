import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'

/**
 * Skärfil till laser från bild till färdig fil. Måtten är det viktiga: blir
 * de fel märks det först när materialet redan är skuret.
 */

test.use({ locale: 'sv-SE' })

/** En smiley, ritad av webbläsaren själv. */
async function öppnaMedSmiley(page: Page) {
  await page.goto('./skarfilsgenerator', { waitUntil: 'networkidle' })
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 400
    const x = c.getContext('2d')!
    x.lineWidth = 16
    x.beginPath()
    x.arc(200, 200, 180, 0, 7)
    x.stroke()
    x.beginPath()
    x.arc(200, 210, 110, 0.3, Math.PI - 0.3)
    x.stroke()
    x.beginPath()
    x.arc(140, 150, 20, 0, 7)
    x.arc(260, 150, 20, 0, 7)
    x.fill()
    return c.toDataURL('image/png').split(',')[1]
  })
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'smiley.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') })
  await expect(page.getByLabel('Rityta')).toBeVisible()
}

/** Drar på ritytan. Punkterna är andelar av ytan, 0 till 1. */
async function dra(page: Page, ...punkter: [number, number][]) {
  const yta = page.getByLabel('Rityta')
  await yta.scrollIntoViewIfNeeded()
  const r = (await yta.boundingBox())!
  const [första, ...resten] = punkter.map(([x, y]) => [r.x + x * r.width, r.y + y * r.height] as const)
  await page.mouse.move(...första)
  await page.mouse.down()
  for (const p of resten) await page.mouse.move(...p, { steps: 5 })
  await page.mouse.up()
}

async function laddaNer(page: Page) {
  const vänta = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Ladda ner skärfilen' }).click()
  const fil = await vänta
  expect(fil.suggestedFilename()).toBe('smiley-laser.svg')
  const svg = readFileSync(await fil.path(), 'utf8')
  const linjer = [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) =>
    [...m[1].matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((p) => [Number(p[1]), Number(p[2])]),
  )
  const bredd = (l: number[][]) => Math.max(...l.map((p) => p[0])) - Math.min(...l.map((p) => p[0]))
  return { svg, bredder: linjer.map(bredd) }
}

async function nyckelring(page: Page) {
  await page.getByRole('button', { name: 'Cirkel' }).click()
  await dra(page, [0.2, 0.2], [0.8, 0.8])
  await dra(page, [0.43, 0.1], [0.57, 0.24])
  await dra(page, [0.47, 0.13], [0.53, 0.19])
}

test('en smiley blir en nyckelring med hål, i rätt storlek', async ({ page }) => {
  await öppnaMedSmiley(page)
  await expect(page.getByRole('button', { name: 'Ladda ner skärfilen' })).toBeDisabled()
  await nyckelring(page)
  await expect(page.getByText('Lösa bitar: 1')).toBeVisible()
  await page.getByLabel('Hur bred ska biten bli').fill('40')

  const { svg, bredder } = await laddaNer(page)
  expect(svg).toContain('data:image/png;base64,')
  // Hålet först, sedan ytterkanten med öglan sammanslagen.
  expect(bredder).toHaveLength(2)
  expect(bredder[0]).toBeCloseTo(4, 0)
  expect(bredder[1]).toBeCloseTo(40, 1)
})

test('storleken är densamma på en liten och en stor skärm', async ({ page }) => {
  for (const width of [1024, 1600]) {
    await page.setViewportSize({ width, height: 1000 })
    await öppnaMedSmiley(page)
    await nyckelring(page)
    expect((await laddaNer(page)).bredder[1], `${width} px`).toBeCloseTo(50, 1)
  }
})

test('frihand sluts, skär bort tar en bit av kanten och ångra backar', async ({ page }) => {
  await öppnaMedSmiley(page)
  await page.getByRole('button', { name: 'Frihand' }).click()
  await dra(page, [0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8], [0.2, 0.25])
  await page.getByRole('button', { name: 'Rektangel' }).click()
  await page.getByRole('button', { name: 'Skär bort' }).click()
  // En remsa rakt igenom delar biten i två.
  await dra(page, [0.1, 0.45], [0.9, 0.55])
  await expect(page.getByText('Lösa bitar: 2')).toBeVisible()
  await page.getByRole('button', { name: 'Ångra' }).click()
  await expect(page.getByText('Lösa bitar: 1')).toBeVisible()
  expect((await laddaNer(page)).svg.match(/Z"/g)).toHaveLength(1)
})

test('en form går att flytta och ångra', async ({ page }) => {
  await öppnaMedSmiley(page)
  await nyckelring(page)
  await page.getByRole('button', { name: 'Flytta' }).click()
  await dra(page, [0.5, 0.16], [0.5, 0.5], [0.95, 0.9])
  await expect(page.getByText('Lösa bitar: 2')).toBeVisible()
  await page.getByRole('button', { name: 'Ångra' }).click()
  await expect(page.getByText('Lösa bitar: 1')).toBeVisible()
})

test('det går att göra en bit med hål med bara tangentbordet', async ({ page }) => {
  await öppnaMedSmiley(page)
  await page.getByLabel('Rityta').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowUp')
  await page.keyboard.press('+')
  await expect(page.getByText('Lösa bitar: 1')).toBeVisible()
  expect((await laddaNer(page)).bredder).toHaveLength(2)
})

test('ett orimligt mått stoppas med en förklaring', async ({ page }) => {
  await öppnaMedSmiley(page)
  await nyckelring(page)
  await page.getByLabel('Hur bred ska biten bli').fill('0')
  await expect(page.getByText('Skriv ett mått mellan 5 och 1000 mm.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ladda ner skärfilen' })).toBeDisabled()
  await page.getByLabel('Hur bred ska biten bli').fill('42,5')
  expect((await laddaNer(page)).bredder[1]).toBeCloseTo(42.5, 1)
})
