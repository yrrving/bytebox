import { describe, it, expect } from 'vitest'
import ts from 'typescript'

/**
 * Text som skrivs direkt i en komponent finns bara på ett språk, och ingen
 * märker det förrän någon byter språk. Nio verktyg hade det så fram till
 * 1.8.0. Det här testet läser koden och stoppar bygget i stället.
 *
 * Reservtexter efter ?? och || är tillåtna. Att översättningen finns bevakas i
 * translations.test.ts.
 */

const filer = import.meta.glob<string>(['../**/*.tsx', '!../**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Namn, format och enheter som heter likadant på alla språk. */
const TILLÅTET = new Set(['ByteBox', 'ByteBox v', '. By yrrving', 'GitHub', 'CHANGELOG.md', 'Aa', 'OK'])
const FORMAT = /^[\s\d().]*(px|mm|pdf|png|jpg|svg|gif)?[\s\d().]*$/i

const ATTRIBUT = /^(aria-label|title|placeholder|alt|label)$/
const VISAR_TEXT = /^set\w*(Error|Progress|Status|Message)$/

function ärSynligText(text: string): boolean {
  const ren = text.replace(/\s+/g, ' ').trim()
  return /\p{L}{2}/u.test(ren) && !TILLÅTET.has(ren) && !FORMAT.test(ren)
}

/** Strängarna ett uttryck kan bli. Reservtexter och funktionsanrop räknas inte. */
function strängar(nod: ts.Node): string[] {
  if (ts.isStringLiteralLike(nod)) return [nod.text]
  if (ts.isTemplateExpression(nod)) {
    return [nod.head.text, ...nod.templateSpans.flatMap((s) => [...strängar(s.expression), s.literal.text])]
  }
  if (ts.isParenthesizedExpression(nod)) return strängar(nod.expression)
  if (ts.isJsxExpression(nod)) return nod.expression ? strängar(nod.expression) : []
  if (ts.isConditionalExpression(nod)) return [...strängar(nod.whenTrue), ...strängar(nod.whenFalse)]
  if (ts.isBinaryExpression(nod) && nod.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
    return strängar(nod.right)
  }
  return []
}

function fastText(kod: string): string[] {
  const källa = ts.createSourceFile('x.tsx', kod, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const funna: string[] = []

  const besök = (nod: ts.Node) => {
    let texter: string[] = []
    if (ts.isJsxText(nod)) texter = [nod.text]
    else if (ts.isJsxExpression(nod) && !ts.isJsxAttribute(nod.parent)) texter = strängar(nod)
    else if (ts.isJsxAttribute(nod) && ATTRIBUT.test(nod.name.getText()) && nod.initializer) texter = strängar(nod.initializer)
    else if (ts.isCallExpression(nod) && VISAR_TEXT.test(nod.expression.getText())) texter = nod.arguments.flatMap(strängar)

    for (const text of texter.filter(ärSynligText)) {
      const rad = källa.getLineAndCharacterOfPosition(nod.getStart()).line + 1
      funna.push(`rad ${rad}: ${text.replace(/\s+/g, ' ').trim()}`)
    }
    ts.forEachChild(nod, besök)
  }
  besök(källa)
  return funna
}

describe('fast text i gränssnittet', () => {
  it('hittar text på alla ställen den brukar gömma sig', () => {
    const kod = `
      const a = <p>Ladda ner</p>
      const b = <button aria-label="Stäng">{på ? 'Stoppa' : t.spela}</button>
      const c = <p>{antal && \`\${antal} rutor\`}</p>
      setError('Kunde inte läsa filen.')
    `
    expect(fastText(kod)).toHaveLength(5)
  })

  it('släpper igenom översatt text, reservtext, namn och enheter', () => {
    const kod = `
      const a = <p>{t.x}</p>
      const b = <p>{t?.x ?? 'Reservtext'}</p>
      const c = <p>{bredd} px</p>
      setError(t.common.fileReadError)
    `
    expect(fastText(kod)).toEqual([])
  })

  it('läser faktiskt komponenterna', () => {
    expect(Object.keys(filer).length).toBeGreaterThan(30)
  })

  it.each(Object.entries(filer))('%s har ingen text som bara finns på ett språk', (_, kod) => {
    expect(fastText(kod)).toEqual([])
  })
})
