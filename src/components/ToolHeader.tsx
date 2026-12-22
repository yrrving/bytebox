import { useLanguage } from '../context/LanguageContext'
import { HangingTool } from './Pictogram'

/**
 * Överst på varje verktygssida: verktyget nedplockat ur sin kontur, namnet
 * och vad det gör. Samma bild som på startsidans vägg, så man ser att man
 * kommit rätt. Visar också verktygets tips om det har ett.
 */
export default function ToolHeader({ id, showHint = true }: { id: string; showHint?: boolean }) {
  const { t } = useLanguage()
  const translation = t.tools[id]

  return (
    <div className="flex items-start gap-4 sm:gap-6">
      <HangingTool
        id={id}
        className="peg-lifted h-14 w-14 text-gray-900 sm:h-20 sm:w-20 dark:text-white hc:text-white"
      />
      <div className="min-w-0">
        <h1 className="text-3xl font-bold leading-none tracking-[-0.025em] text-gray-900 sm:text-5xl dark:text-white">
          {translation?.name}
        </h1>
        <p className="mt-2 max-w-[52ch] text-lg leading-snug text-gray-700 dark:text-gray-200 hc:text-white">
          {translation?.description}
        </p>
        {showHint && translation?.hint && (
          <p className="mt-2 max-w-[60ch] text-base text-gray-700 dark:text-gray-200 hc:text-gray-200">
            {translation.hint}
          </p>
        )}
      </div>
    </div>
  )
}
