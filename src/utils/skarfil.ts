import { FillRule, areaD, differenceD, unionD } from 'clipper2-ts'

/**
 * Räknar ut skärlinjerna till en laserskärare.
 *
 * Besökaren ritar enkla former på en yta som alltid är YTA enheter bred,
 * oavsett skärm. Formerna blir linjer efter tre regler:
 *
 * - Former som överlappar blir en, så att lasern inte skär igenom skarven.
 * - En form som ligger helt inuti en annan blir ett hål.
 * - En form som är satt till att ta bort skär alltid bort, även i kanten.
 *
 * Måtten i filen kommer från bredden i millimeter, aldrig från skärmen.
 */

export interface Punkt {
  x: number
  y: number
}

export interface Ruta {
  x: number
  y: number
  w: number
  h: number
}

export type Form = { bort: boolean } & (
  | ({ typ: 'rektangel' } & Ruta)
  | ({ typ: 'cirkel' } & Ruta)
  | { typ: 'frihand'; punkter: Punkt[] }
)

/** Ritytans sida i egna enheter. */
export const YTA = 1000

const HÖRN = 20
const DECIMALER = 3
/** Mindre än så är ett klick eller ett darr, inte en form. */
const MINSTA_AREA = 60

function hörn(cx: number, cy: number, r: number, från: number): Punkt[] {
  const steg = 12
  return Array.from({ length: steg + 1 }, (_, i) => {
    const v = från + (Math.PI / 2) * (i / steg)
    return { x: cx + r * Math.cos(v), y: cy + r * Math.sin(v) }
  })
}

/** Rundar av en sluten linje (Chaikin), så att handens små ryck inte skärs ut. */
function mjuka(punkter: Punkt[]): Punkt[] {
  return punkter.flatMap((a, i) => {
    const b = punkter[(i + 1) % punkter.length]
    return [
      { x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 },
      { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 },
    ]
  })
}

/** Punkter som ligger tätt ger bara större fil och taggigare linje. */
function glesa(punkter: Punkt[], avstånd: number): Punkt[] {
  const kvar: Punkt[] = []
  for (const p of punkter) {
    const förra = kvar.at(-1)
    if (!förra || Math.hypot(p.x - förra.x, p.y - förra.y) >= avstånd) kvar.push(p)
  }
  return kvar
}

/** Formens kant som en sluten linje. */
export function kant(form: Form): Punkt[] {
  if (form.typ === 'frihand') return mjuka(mjuka(glesa(form.punkter, 6)))
  const { x, y, w, h } = form
  if (form.typ === 'cirkel') {
    const steg = 180
    return Array.from({ length: steg }, (_, i) => {
      const v = (Math.PI * 2 * i) / steg
      return { x: x + w / 2 + (w / 2) * Math.cos(v), y: y + h / 2 + (h / 2) * Math.sin(v) }
    })
  }
  const r = Math.min(HÖRN, w / 2, h / 2)
  return [
    ...hörn(x + w - r, y + h - r, r, 0),
    ...hörn(x + r, y + h - r, r, Math.PI / 2),
    ...hörn(x + r, y + r, r, Math.PI),
    ...hörn(x + w - r, y + r, r, Math.PI * 1.5),
  ]
}

const yta = (linjer: Punkt[][]) => Math.abs(linjer.reduce((summa, l) => summa + areaD(l), 0))

/** Formen utan egna korsningar. En ögla i en frihandslinje fylls i. */
const ren = (form: Form): Punkt[][] => unionD([kant(form)], FillRule.NonZero, DECIMALER)

export const ärStorNog = (form: Form): boolean => yta(ren(form)) >= MINSTA_AREA

/** Slår ihop formerna till de linjer lasern ska följa. */
export function skärlinjer(former: Form[]): Punkt[][] {
  const delar = former.map((form) => ({ bort: form.bort, linjer: ren(form) }))
  // Störst först, så att en liten form inuti en stor blir ett hål oavsett
  // vilken av dem som ritades först.
  const läggTill = delar.filter((d) => !d.bort).sort((a, b) => yta(b.linjer) - yta(a.linjer))

  let resultat: Punkt[][] = []
  for (const { linjer } of läggTill) {
    const utanför = differenceD(linjer, resultat, FillRule.NonZero, DECIMALER)
    const ärInuti = resultat.length > 0 && yta(utanför) < 1
    resultat = ärInuti
      ? differenceD(resultat, linjer, FillRule.NonZero, DECIMALER)
      : unionD(resultat, linjer, FillRule.NonZero, DECIMALER)
  }
  const bort = delar.filter((d) => d.bort).flatMap((d) => d.linjer)
  if (bort.length > 0) resultat = differenceD(resultat, bort, FillRule.NonZero, DECIMALER)

  // Minst först: hålen skärs medan biten fortfarande sitter fast i skivan.
  return resultat.sort((a, b) => Math.abs(areaD(a)) - Math.abs(areaD(b)))
}

/** Antal lösa bitar. Hål går åt andra hållet än ytterkanter. */
export const antalBitar = (linjer: Punkt[][]): number => linjer.filter((l) => areaD(l) > 0).length

export function gränser(linjer: Punkt[][]): Ruta | null {
  const punkter = linjer.flat()
  if (punkter.length === 0) return null
  let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of punkter) {
    x1 = Math.min(x1, p.x)
    y1 = Math.min(y1, p.y)
    x2 = Math.max(x2, p.x)
    y2 = Math.max(y2, p.y)
  }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}

export function flytta(form: Form, dx: number, dy: number): Form {
  if (form.typ === 'frihand') {
    return { ...form, punkter: form.punkter.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
  }
  return { ...form, x: form.x + dx, y: form.y + dy }
}

/** Skalar formen kring sin egen mitt. */
export function skala(form: Form, faktor: number): Form {
  if (form.typ === 'frihand') {
    const g = gränser([form.punkter])
    if (!g) return form
    const [cx, cy] = [g.x + g.w / 2, g.y + g.h / 2]
    return { ...form, punkter: form.punkter.map((p) => ({ x: cx + (p.x - cx) * faktor, y: cy + (p.y - cy) * faktor })) }
  }
  const w = form.w * faktor
  const h = form.h * faktor
  return { ...form, x: form.x - (w - form.w) / 2, y: form.y - (h - form.h) / 2, w, h }
}

export function träffar(form: Form, p: Punkt): boolean {
  const linje = kant(form)
  let inne = false
  for (let i = 0, j = linje.length - 1; i < linje.length; j = i++) {
    const [a, b] = [linje[i], linje[j]]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inne = !inne
  }
  return inne
}

interface SkärfilInnehåll {
  linjer: Punkt[][]
  /** Hur bred den färdiga biten ska bli. */
  breddMm: number
  bild: Ruta & { dataUrl: string }
}

/** SVG där en enhet är en millimeter. Bilden graveras och de röda linjerna skärs. */
export function skärfilSvg({ linjer, breddMm, bild }: SkärfilInnehåll): string {
  const bit = gränser(linjer)
  if (!bit) throw new Error('Inga skärlinjer')
  const mm = breddMm / bit.w

  // Sidan rymmer både biten och bilden, även om bilden sticker ut.
  const x = Math.min(bit.x, bild.x) - 1 / mm
  const y = Math.min(bit.y, bild.y) - 1 / mm
  const w = Math.max(bit.x + bit.w, bild.x + bild.w) + 1 / mm - x
  const h = Math.max(bit.y + bit.h, bild.y + bild.h) + 1 / mm - y

  const tal = (n: number) => String(Number((n * mm).toFixed(3)))
  const vägar = linjer.map((linje) => {
    const d = linje.map((p, i) => `${i === 0 ? 'M' : 'L'}${tal(p.x - x)} ${tal(p.y - y)}`).join('')
    return `    <path d="${d}Z"/>`
  })
  const plats = `x="${tal(bild.x - x)}" y="${tal(bild.y - y)}" width="${tal(bild.w)}" height="${tal(bild.h)}"`

  // xlink:href är det gamla sättet, men det läses av både gamla och nya program.
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${tal(w)}mm" height="${tal(h)}mm" viewBox="0 0 ${tal(w)} ${tal(h)}">
  <g id="gravyr">
    <image ${plats} preserveAspectRatio="none" xlink:href="${bild.dataUrl}"/>
  </g>
  <g id="skar" fill="none" stroke="#ff0000" stroke-width="0.1">
${vägar.join('\n')}
  </g>
</svg>
`
}
