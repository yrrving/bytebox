import { describe, it, expect } from 'vitest'
import { doldaDelar } from './doltIBild'

const byte = (s: string) => [...s].map((c) => c.charCodeAt(0))
const PNG = [...atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')].map((c) => c.charCodeAt(0))

const del = (namn: string, innehåll: string) => [0, 0, 0, innehåll.length, ...byte(namn), ...byte(innehåll), 0, 0, 0, 0]
const pngMed = (...extra: number[]) => new Uint8Array([...PNG.slice(0, 33), ...extra, ...PNG.slice(33)])

const app = (märke: number, innehåll: string) => [0xff, märke, 0, innehåll.length + 2, ...byte(innehåll)]
// Bildpunkter med en inbäddad nolla och ett omstartsmärke, som inte är slutet.
const PUNKTER = [...app(0xda, 'x'), 1, 0xff, 0, 2, 0xff, 0xd0, 3]
const jpeg = (...extra: number[]) =>
  new Uint8Array([0xff, 0xd8, ...app(0xe0, 'JFIF\0x'), ...extra, ...app(0xdb, 'tabell'), ...PUNKTER, 0xff, 0xd9])

describe('doldaDelar', () => {
  it('kallar rena bilder rena', () => {
    expect(doldaDelar(pngMed())).toBe(0)
    expect(doldaDelar(jpeg())).toBe(0)
    expect(doldaDelar(jpeg(...app(0xe2, 'ICC_PROFILE\0x')))).toBe(0)
    expect(doldaDelar(new Uint8Array([...jpeg(), 0, 0, 0]))).toBe(0)
  })

  it.each(['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME', 'okNd'])('hittar %s i en PNG', (namn) => {
    expect(doldaDelar(pngMed(...del(namn, 'Author\0Anna')))).toBe(1)
  })

  it.each([
    ['Exif', 0xe1, 'Exif\0\0x'],
    ['XMP', 0xe1, 'http://ns.adobe.com/xap/1.0/\0x'],
    ['IPTC', 0xed, 'Photoshop 3.0\0x'],
    ['kommentar', 0xfe, 'Anna'],
    ['okänd del', 0xe5, 'x'],
    ['extrabilder', 0xe2, 'MPF\0x'],
  ])('hittar %s i en JPEG', (_, märke, innehåll) => {
    expect(doldaDelar(jpeg(...app(märke, innehåll)))).toBe(1)
  })

  it('hittar det som ligger efter bildens slut', () => {
    expect(doldaDelar(new Uint8Array([...pngMed(), ...byte('hej')]))).toBe(1)
    expect(doldaDelar(new Uint8Array([...jpeg(), ...byte('hej')]))).toBe(1)
  })

  it('svarar vet inte för okända format och avklippta filer', () => {
    expect(doldaDelar(new Uint8Array(byte('RIFFxxxxWEBP')))).toBeNull()
    expect(doldaDelar(new Uint8Array())).toBeNull()
    expect(doldaDelar(pngMed().slice(0, 50))).toBeNull()
    expect(doldaDelar(jpeg().slice(0, 20))).toBeNull()
  })
})
