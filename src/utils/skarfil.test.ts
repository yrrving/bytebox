import { describe, it, expect } from 'vitest'
import { antalBitar, gränser, skärfilSvg, skärlinjer, träffar, ärStorNog, type Form } from './skarfil'

const ruta = (x: number, y: number, w: number, h: number, bort = false): Form => ({ typ: 'rektangel', x, y, w, h, bort })
const cirkel = (x: number, y: number, d: number, bort = false): Form => ({ typ: 'cirkel', x, y, w: d, h: d, bort })

const BILD = { x: 200, y: 200, w: 100, h: 100, dataUrl: 'data:image/png;base64,AAAA' }

describe('skärlinjer', () => {
  it('slår ihop former som överlappar till en linje', () => {
    const linjer = skärlinjer([ruta(100, 100, 300, 300), cirkel(200, 40, 100)])
    expect(linjer).toHaveLength(1)
    expect(gränser(linjer)).toMatchObject({ x: 100, y: 40, w: 300, h: 360 })
  })

  it.each([
    ['stor först', [ruta(100, 100, 300, 300), cirkel(200, 200, 50)]],
    ['liten först', [cirkel(200, 200, 50), ruta(100, 100, 300, 300)]],
  ])('gör en form inuti en annan till ett hål, %s', (_, former) => {
    const linjer = skärlinjer(former)
    expect(linjer).toHaveLength(2)
    expect(antalBitar(linjer)).toBe(1)
    // Hålet skärs först, medan biten sitter fast.
    expect(gränser([linjer[0]])?.w).toBeCloseTo(50, 0)
  })

  it('klarar en nyckelring: kropp, ögla och hål i öglan', () => {
    const linjer = skärlinjer([ruta(100, 100, 300, 300), cirkel(200, 30, 100), cirkel(230, 50, 40)])
    expect(linjer).toHaveLength(2)
    expect(antalBitar(linjer)).toBe(1)
  })

  it('tar bort en bit av kanten när formen är satt till det', () => {
    const linjer = skärlinjer([ruta(100, 100, 300, 300), ruta(350, 200, 200, 100, true)])
    expect(linjer).toHaveLength(1)
    expect(gränser(linjer)).toMatchObject({ w: 300, h: 300 })
  })

  it('räknar lösa bitar', () => {
    expect(antalBitar(skärlinjer([ruta(0, 0, 100, 100), ruta(500, 0, 100, 100)]))).toBe(2)
  })

  it('sluter en frihandslinje och fyller i öglor', () => {
    // En åtta: linjen korsar sig själv.
    const punkter = Array.from({ length: 80 }, (_, i) => {
      const v = (i / 80) * Math.PI * 2
      return { x: 500 + 200 * Math.sin(v), y: 500 + 100 * Math.sin(2 * v) }
    })
    const linjer = skärlinjer([{ typ: 'frihand', punkter, bort: false }])
    expect(linjer.length).toBeGreaterThan(0)
    expect(antalBitar(linjer)).toBe(linjer.length)
  })

  it('ger inget när allt är borttaget', () => {
    expect(skärlinjer([ruta(100, 100, 50, 50), ruta(0, 0, 500, 500, true)])).toEqual([])
    expect(gränser([])).toBeNull()
  })

  it('avfärdar klick och darr', () => {
    expect(ärStorNog(ruta(0, 0, 2, 2))).toBe(false)
    expect(ärStorNog({ typ: 'frihand', punkter: [{ x: 1, y: 1 }], bort: false })).toBe(false)
    expect(ärStorNog(cirkel(0, 0, 20))).toBe(true)
  })

  it('känner igen vilken form man tar i', () => {
    expect(träffar(cirkel(0, 0, 100), { x: 50, y: 50 })).toBe(true)
    expect(träffar(cirkel(0, 0, 100), { x: 3, y: 3 })).toBe(false)
  })
})

describe('skärfilen', () => {
  const tolka = (svg: string) => new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement

  it('gör biten exakt så bred som man bett om', () => {
    const svg = tolka(skärfilSvg({ linjer: skärlinjer([ruta(100, 100, 400, 200)]), breddMm: 50, bild: BILD }))
    // 50 mm bit och 1 mm luft på var sida.
    expect(svg.getAttribute('width')).toBe('52mm')
    expect(svg.getAttribute('height')).toBe('27mm')
    expect(svg.getAttribute('viewBox')).toBe('0 0 52 27')
    const x = [...svg.querySelector('path')!.getAttribute('d')!.matchAll(/[ML]([\d.]+) /g)].map((m) => Number(m[1]))
    expect(Math.max(...x) - Math.min(...x)).toBeCloseTo(50, 2)
  })

  it('har slutna röda linjer och bilden på rätt plats', () => {
    const svg = tolka(skärfilSvg({ linjer: skärlinjer([ruta(100, 100, 400, 400), cirkel(300, 300, 40)]), breddMm: 80, bild: BILD }))
    const vägar = [...svg.querySelectorAll('#skar path')]
    expect(vägar).toHaveLength(2)
    expect(vägar.every((v) => v.getAttribute('d')!.endsWith('Z'))).toBe(true)
    expect(svg.querySelector('#skar')!.getAttribute('stroke')).toBe('#ff0000')
    // 0,2 mm per enhet: bilden är 100 enheter bred och börjar 100 enheter in.
    expect(svg.querySelector('image')!.getAttribute('width')).toBe('20')
    expect(svg.querySelector('image')!.getAttribute('x')).toBe('21')
  })

  it('rymmer en bild som sticker ut utanför biten', () => {
    const svg = tolka(skärfilSvg({ linjer: skärlinjer([ruta(220, 220, 50, 50)]), breddMm: 50, bild: BILD }))
    expect(svg.getAttribute('width')).toBe('102mm')
  })
})
