import { Link } from 'react-router-dom'
import { isNewTool, type Tool } from '../data/tools'
import { useLanguage } from '../context/LanguageContext'
import { useIsAtLeastDesktop, useIsAtLeastTablet } from '../hooks/useMediaQuery'
import { HangingTool } from './Pictogram'

/**
 * Ett verktyg på startsidan: bilden, namnet och vad det gör. Vilken skärm som
 * behövs står bara när den man har är för liten, annars är det brus.
 */
export default function ToolTile({ tool }: { tool: Tool }) {
  const { t } = useLanguage()
  const isTablet = useIsAtLeastTablet()
  const isDesktop = useIsAtLeastDesktop()
  const translation = t.tools[tool.id]

  // Samma gränser som DeviceGate i Layout.tsx: på telefon är verktyget spärrat,
  // på surfplatta går datorverktygen att öppna men passar bättre på en dator.
  const needs =
    tool.minScreen === 'dator' && !isTablet
      ? t.home?.needsComputer
      : tool.minScreen === 'surfplatta' && !isTablet
        ? t.home?.needsTablet
        : tool.minScreen === 'dator' && !isDesktop
          ? t.tabletRequired?.computerTitle
          : undefined

  return (
    <Link
      to={tool.route}
      className="peg-tool group grid grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-x-4 rounded-lg no-underline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-300 hc:focus-visible:outline-yellow-400"
    >
      <HangingTool
        id={tool.id}
        className="h-14 w-14 text-gray-900 dark:text-white hc:text-white hc:group-hover:text-yellow-400 hc:group-focus-visible:text-yellow-400"
      />
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline gap-x-2 text-lg font-bold leading-tight text-gray-900 decoration-2 underline-offset-4 group-hover:underline group-focus-visible:underline dark:text-white hc:text-white">
          {translation?.name}
          {isNewTool(tool.id) && (
            <span className="text-sm font-normal text-blue-700 dark:text-blue-300 hc:text-yellow-400">
              {t.newBadge ?? 'Nytt'}
            </span>
          )}
        </span>
        <span className="mt-1 block max-w-[44ch] text-base leading-snug text-gray-700 dark:text-gray-200 hc:text-white">
          {translation?.description}
        </span>
        {needs && (
          <span className="mt-1 block text-sm text-gray-600 dark:text-gray-300 hc:text-gray-200">{needs}</span>
        )}
      </span>
    </Link>
  )
}
