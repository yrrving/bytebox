import { Link, Outlet, useLocation } from 'react-router-dom'
import { Monitor } from 'lucide-react'
import GithubIcon from './GithubIcon'
import Header from './Header'
import TabletRequired from './TabletRequired'
import { tools } from '../data/tools'
import { useLanguage } from '../context/LanguageContext'
import { useIsAtLeastTablet, useIsAtLeastDesktop } from '../hooks/useMediaQuery'

function DeviceGate() {
  const location = useLocation()
  const { t } = useLanguage()
  const isTablet = useIsAtLeastTablet()
  const isDesktop = useIsAtLeastDesktop()
  const tool = tools.find((item) => item.route === location.pathname)
  const minScreen = tool?.minScreen

  // On a phone, tools that need at least a tablet are blocked with a clear message.
  if (!isTablet && (minScreen === 'surfplatta' || minScreen === 'dator')) {
    return <TabletRequired variant={minScreen} reason={tool ? t.tools[tool.id]?.screenReason : undefined} />
  }

  // On a tablet, desktop tools still work but show a soft recommendation.
  const showRecommend = minScreen === 'dator' && isTablet && !isDesktop

  return (
    <>
      {showRecommend && (
        <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-amber-300 dark:border-amber-700/60 hc:border-white bg-amber-50 dark:bg-amber-900/20 hc:bg-black p-3 text-sm text-amber-800 dark:text-amber-200 hc:text-white print:hidden">
          <Monitor className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{t.tabletRequired?.recommend ?? 'Det här verktyget fungerar bäst på en dator.'}</p>
        </div>
      )}
      <Outlet />
    </>
  )
}

const footerLink =
  'flex min-h-11 items-center gap-1.5 text-gray-600 no-underline hover:text-gray-900 hover:underline dark:text-gray-300 dark:hover:text-white hc:text-white'

export default function Layout() {
  const { t } = useLanguage()
  return (
    <div className="wall flex min-h-screen flex-col">
      <div className="print:hidden">
        <Header />
      </div>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 print:max-w-none print:p-0">
        <DeviceGate />
      </main>
      <footer className="print:hidden hc:border-t hc:border-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 py-6 text-sm text-gray-600 dark:text-gray-300 hc:text-white">
          <span className="w-full sm:mr-auto sm:w-auto">ByteBox v{__APP_VERSION__}. By yrrving</span>
          <Link to="/under-huven" className={footerLink}>
            {t.underTheHood?.heading ?? 'Under huven'}
          </Link>
          <Link to="/journal" className={footerLink}>
            {t.journal.heading}
          </Link>
          <a href="https://github.com/yrrving/bytebox" target="_blank" rel="noopener noreferrer" className={footerLink}>
            <GithubIcon className="h-4 w-4" />
            GitHub
          </a>
        </div>
      </footer>
    </div>
  )
}
