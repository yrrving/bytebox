/**
 * Räknar de delar av en bildfil som inte behövs för att visa bilden.
 *
 * Ett verktyg som letar efter kända fält kan bara säga vad det hittade, inte
 * att bilden är ren. Därför är det tvärtom här: bara delar som står på listan
 * över ofarliga räknas bort, och allt annat är dolt. Går filen inte att följa
 * till slutet blir svaret null, alltså "vet inte".
 */
export function doldaDelar(data: Uint8Array): number | null {
  if (data[0] === 0xff && data[1] === 0xd8) return iJpeg(data)
  if (PNG_START.every((b, i) => data[i] === b)) return iPng(data)
  return null
}

const PNG_START = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** Bildpunkter, färger, genomskinlighet, upplösning och animering. */
const OFARLIGA_PNG = new Set([
  'IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT',
  'bKGD', 'pHYs', 'hIST', 'sPLT', 'acTL', 'fcTL', 'fdAT', 'cICP', 'mDCV', 'cLLI',
])

const text = (data: Uint8Array, från: number, längd: number) =>
  String.fromCharCode(...data.subarray(från, från + längd))

/** Något efter bildens slut är dolt, men ren utfyllnad med nollor är det inte. */
const efterSlutet = (data: Uint8Array, slut: number) => (data.subarray(slut).some((b) => b !== 0) ? 1 : 0)

function iPng(data: Uint8Array): number | null {
  const vy = new DataView(data.buffer, data.byteOffset, data.byteLength)
  let dolda = 0
  let i = PNG_START.length
  while (i + 12 <= data.length) {
    const längd = vy.getUint32(i)
    const namn = text(data, i + 4, 4)
    i += 12 + längd
    if (i > data.length) return null
    if (!OFARLIGA_PNG.has(namn)) dolda++
    if (namn === 'IEND') return dolda + efterSlutet(data, i)
  }
  return null
}

function iJpeg(data: Uint8Array): number | null {
  let dolda = 0
  let i = 2
  while (i + 1 < data.length) {
    if (data[i] !== 0xff) return null
    const märke = data[i + 1]
    if (märke === 0xff) {
      i++ // utfyllnad före ett märke
      continue
    }
    if (märke === 0xd9) return dolda + efterSlutet(data, i + 2)
    if (i + 4 > data.length) return null
    const längd = data[i + 2] * 256 + data[i + 3]
    if (längd < 2) return null
    if (ärDoltIJpeg(data, märke, i + 4)) dolda++
    i += 2 + längd
    // Efter SOS kommer bildpunkterna. De slutar vid nästa riktiga märke.
    if (märke === 0xda) {
      while (i + 1 < data.length && !(data[i] === 0xff && data[i + 1] !== 0 && !(data[i + 1] >= 0xd0 && data[i + 1] <= 0xd7))) i++
    }
  }
  return null
}

function ärDoltIJpeg(data: Uint8Array, märke: number, från: number): boolean {
  if (märke === 0xfe) return true // kommentar
  if (märke < 0xe0 || märke > 0xef) return false // tabeller och bildpunkter
  if (märke === 0xe0) return text(data, från, 5) !== 'JFIF\0'
  if (märke === 0xe2) return text(data, från, 12) !== 'ICC_PROFILE\0'
  if (märke === 0xee) return text(data, från, 5) !== 'Adobe'
  return true
}
