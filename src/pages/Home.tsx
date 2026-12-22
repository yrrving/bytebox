import { useState } from 'react'
import { Search } from 'lucide-react'
import ToolTile from '../components/ToolTile'
import { tools, categoryOrder, acceptsAny, type ToolCategory } from '../data/tools'
import { fileKinds, type FileKind } from '../utils/filsort'
import { useLanguage } from '../context/LanguageContext'

/** Det man kan välja utan att släppa en fil. 'ingen' = verktyg som börjar från noll. */
type Pick = Exclude<FileKind, 'heic'> | 'ingen'
const pickOrder: Pick[] = ['bild', 'video', 'ljud', 'pdf', 'undertext', 'broderi', 'ingen']

/** Vad startsidan just nu filtrerar på: en släppt fil eller ett val i listan. */
type Have =
  | { from: 'file'; name: string; kinds: FileKind[] }
  | { from: 'pick'; pick: Pick }
  | null

export default function Home() {
  const { t } = useLanguage()
  const h = t.home
  const [search, setSearch] = useState('')
  const [have, setHave] = useState<Have>(null)
  const [dragging, setDragging] = useState(false)

  const kindLabel = (kind: FileKind | 'ingen') => h?.kinds[kind] ?? kind

  const categoryNames: Record<ToolCategory, string> = t.categories ?? {
    bild: 'Bild & foto',
    form: 'Form & tillverkning',
    text: 'Text & dokument',
    ljud: 'Ljud & musik',
    spel: 'Spel',
  }

  // Filen läses aldrig, bara namnet och typen. Se utils/filsort.ts.
  const takeFile = (file: File | undefined) => {
    if (!file) return
    setHave({ from: 'file', name: file.name, kinds: fileKinds(file) })
    setSearch('')
  }

  const matches = tools.filter((tool) => {
    if (have?.from === 'file' && have.kinds.length > 0 && !acceptsAny(tool, have.kinds)) return false
    if (have?.from === 'pick') {
      if (have.pick === 'ingen' ? tool.inputs.length > 0 : !acceptsAny(tool, [have.pick])) return false
    }
    const q = search.trim().toLowerCase()
    if (!q) return true
    const toolT = t.tools[tool.id]
    return Boolean(toolT && (toolT.name.toLowerCase().includes(q) || toolT.description.toLowerCase().includes(q)))
  })

  const filtering = have !== null || search.trim() !== ''
  const unknownFile = have?.from === 'file' && have.kinds.length === 0
  const activePick = have?.from === 'pick' ? have.pick : null

  const clearAll = () => {
    setHave(null)
    setSearch('')
  }

  return (
    // Hela sidan tar emot en släppt fil och visar vad den passar till.
    <div
      className={`-m-4 rounded-xl p-4 sm:pt-12 ${dragging ? 'outline-2 outline-dashed outline-blue-600 dark:outline-blue-300' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        takeFile(e.dataTransfer.files[0])
      }}
    >
      <h1 className="text-4xl font-bold leading-none tracking-[-0.03em] text-gray-900 sm:text-5xl dark:text-white">
        {h?.heading ?? 'Vad vill du göra?'}
      </h1>
      <p className="mt-3 text-lg text-gray-700 dark:text-gray-200 hc:text-white">{h?.lead}</p>

      <div className="relative mt-6 max-w-xl sm:mt-8">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-600 dark:text-gray-300 hc:text-white"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          className="min-h-12 w-full rounded-lg border border-gray-500 bg-white py-2 pl-12 pr-4 text-base text-gray-900 placeholder-gray-600 outline-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-gray-400 dark:bg-gray-950 dark:text-gray-100 dark:placeholder-gray-300 dark:focus-visible:outline-blue-300 hc:border-white hc:bg-black hc:text-white hc:focus-visible:outline-yellow-400"
        />
      </div>

      {/* På smal skärm en rad man drar i sidled, så att verktygen kommer upp
          på första skärmen. Raden går ut till kanten, så det syns att det finns fler. */}
      <div
        role="group"
        aria-labelledby="pick-label"
        className="-mx-4 mt-3 flex items-center gap-x-5 overflow-x-auto px-4 text-base sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        <span id="pick-label" className="shrink-0 text-gray-700 dark:text-gray-200 hc:text-white">
          {h?.orPick}
        </span>
        {pickOrder.map((pick) => {
          // En släppt fil tänder sin sort, så man ser vad ByteBox läste ut.
          const pressed =
            activePick === pick || (have?.from === 'file' && pick !== 'ingen' && have.kinds.includes(pick))
          return (
            <button
              key={pick}
              type="button"
              aria-pressed={pressed}
              onClick={() => setHave(pressed ? null : { from: 'pick', pick })}
              className={`min-h-11 shrink-0 whitespace-nowrap decoration-2 underline-offset-8 ${
                pressed
                  ? 'font-bold text-gray-900 underline decoration-blue-600 dark:text-white dark:decoration-blue-300 hc:text-yellow-400 hc:decoration-yellow-400'
                  : 'text-gray-900 hover:underline dark:text-gray-100 hc:text-white'
              }`}
            >
              {/* Små bokstäver, eftersom valen fortsätter meningen "Jag har". */}
              {lowerFirst(kindLabel(pick))}
            </button>
          )
        })}
      </div>

      {/* Läget just nu, läses upp av skärmläsare. Tar ingen plats när inget är valt. */}
      <div className="flex flex-wrap items-center gap-x-4" aria-live="polite">
        {unknownFile ? (
          <p className="mt-3 text-base text-gray-900 dark:text-gray-100 hc:text-white">{h?.unknownFile}</p>
        ) : filtering ? (
          <p className="text-base text-gray-900 dark:text-white">
            {have?.from === 'file' && <>{h?.youHave} {have.name}. </>}
            {(h?.matchCount ?? '{n} verktyg passar').replace('{n}', String(matches.length))}
          </p>
        ) : null}
        {filtering && (
          <button
            type="button"
            onClick={clearAll}
            className="min-h-11 text-base text-blue-700 underline underline-offset-4 dark:text-blue-300 hc:text-yellow-400"
          >
            {h?.clear}
          </button>
        )}
      </div>

      {/* Alla verktyg. På bred skärm står kategorin i en egen kolumn till vänster. */}
      <div className="mt-8 flex flex-col gap-10 sm:mt-14 sm:gap-14">
        {categoryOrder.map((cat) => {
          const catTools = matches.filter((tool) => tool.category === cat)
          if (catTools.length === 0) return null
          return (
            <section key={cat} aria-labelledby={`cat-${cat}`} className="lg:grid lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-x-8">
              <h2
                id={`cat-${cat}`}
                className="mb-4 text-xl font-bold leading-tight tracking-[-0.01em] text-gray-900 lg:mb-0 dark:text-white"
              >
                {categoryNames[cat]}
              </h2>
              <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2 sm:gap-y-8">
                {catTools.map((tool) => (
                  <ToolTile key={tool.route} tool={tool} />
                ))}
              </div>
            </section>
          )
        })}
      </div>

      {matches.length === 0 && !unknownFile && (
        <p className="text-lg text-gray-800 dark:text-gray-100 hc:text-gray-200">{t.emptyState}</p>
      )}
    </div>
  )
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLocaleLowerCase() + text.slice(1)
}
