import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Wrench, Sun, Moon, Eye, Globe, BookOpen, Cpu, Menu, X } from 'lucide-react'
import { useTheme, type Theme } from '../context/ThemeContext'
import { useLanguage, type Language } from '../context/LanguageContext'
import InstallButton from './InstallButton'

const languageOptions: { value: Language; label: string }[] = [
  { value: 'sv', label: 'Svenska' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'pt', label: 'Português' },
]

const themeIcon: Record<Theme, typeof Sun> = {
  light: Sun,
  dark: Moon,
  'high-contrast': Eye,
}

export default function Header() {
  const { theme, setTheme } = useTheme()
  const { language, setLanguage, t } = useLanguage()
  const [menuOpen, setMenuOpen] = useState(false)

  const themeOptions: { value: Theme; label: string }[] = [
    { value: 'light', label: t.theme.light },
    { value: 'dark', label: t.theme.dark },
    { value: 'high-contrast', label: t.theme.highContrast },
  ]

  const ThemeIcon = themeIcon[theme]

  const hoodLink = (
    <Link
      to="/under-huven"
      onClick={() => setMenuOpen(false)}
      className="flex items-center gap-1.5 min-h-11 px-3 text-base text-gray-600 dark:text-gray-300 hc:text-white no-underline hover:text-gray-900 dark:hover:text-gray-100"
    >
      <Cpu className="h-4 w-4" />
      {t.underTheHood?.heading ?? 'Under huven'}
    </Link>
  )

  const journalLink = (
    <Link
      to="/journal"
      onClick={() => setMenuOpen(false)}
      className="flex items-center gap-1.5 min-h-11 px-3 text-base text-gray-600 dark:text-gray-300 hc:text-white no-underline hover:text-gray-900 dark:hover:text-gray-100"
    >
      <BookOpen className="h-4 w-4" />
      {t.journal.heading}
    </Link>
  )

  const languageSelect = (
    <div className="relative flex items-center">
      <Globe className="pointer-events-none absolute left-3 h-4 w-4 text-gray-600 dark:text-gray-300 hc:text-white" />
      <select
        value={language}
        onChange={(e) => setLanguage(e.target.value as Language)}
        aria-label={t.common.language}
        className="w-full appearance-none cursor-pointer min-h-11 rounded-lg bg-[var(--board)] pl-9 pr-3 md:[field-sizing:content] md:pr-0 text-base text-gray-900 dark:text-gray-100 hc:text-white outline-none hover:underline underline-offset-4"
      >
        {languageOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )

  const themeSelect = (
    <div className="relative flex items-center">
      <ThemeIcon className="pointer-events-none absolute left-3 h-4 w-4 text-gray-600 dark:text-gray-300 hc:text-white" />
      <select
        value={theme}
        onChange={(e) => setTheme(e.target.value as Theme)}
        aria-label={t.common.theme}
        className="w-full appearance-none cursor-pointer min-h-11 rounded-lg bg-[var(--board)] pl-9 pr-3 md:[field-sizing:content] md:pr-0 text-base text-gray-900 dark:text-gray-100 hc:text-white outline-none hover:underline underline-offset-4"
      >
        {themeOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )

  return (
    <header className="hc:border-b hc:border-white">
      <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between gap-2">
        <Link
          to="/"
          onClick={() => setMenuOpen(false)}
          className="flex min-h-11 items-center gap-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-white no-underline"
        >
          <Wrench className="h-7 w-7 text-blue-600 dark:text-blue-300 hc:text-white" strokeWidth={2.5} aria-hidden="true" />
          ByteBox
        </Link>

        {/* Desktop controls */}
        <div className="hidden md:flex items-center gap-3">
          <InstallButton />
          {languageSelect}
          {themeSelect}
        </div>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={t.menu ?? 'Menu'}
          aria-expanded={menuOpen}
          className="md:hidden flex h-11 w-11 items-center justify-center rounded-lg text-gray-700 dark:text-gray-200 hc:text-white transition-colors hover:border-gray-400 dark:hover:border-gray-600"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu panel */}
      {menuOpen && (
        <div className="md:hidden border-t border-gray-200 dark:border-gray-700 hc:border-white px-4 py-4">
          <div className="flex flex-col gap-3 [&>*]:w-full">
            <InstallButton />
            {hoodLink}
            {journalLink}
            {languageSelect}
            {themeSelect}
          </div>
        </div>
      )}
    </header>
  )
}
