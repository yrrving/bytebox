import { useState, useRef, useCallback } from 'react'
import { Download, Loader2, Upload, QrCode as QrCodeIcon } from 'lucide-react'
import QRCode from 'qrcode'
import ErrorNotice from '../../components/ErrorNotice'
import { useLanguage } from '../../context/LanguageContext'
import { parseLines, safeFileName, MAX_BATCH } from '../../utils/qr'

interface QrItem {
  content: string
  label: string
  url: string
}


interface BatchQrViewProps {
  size: number
  fgColor: string
  bgColor: string
}

/** Fliken "Flera koder" i QR-verktyget. Delar storlek och färger med enkelläget. */
export default function BatchQrView({ size, fgColor, bgColor }: BatchQrViewProps) {
  const { t } = useLanguage()
  const bq = t.batchQr
  const [input, setInput] = useState('')
  const [showLabels, setShowLabels] = useState(true)
  const [items, setItems] = useState<QrItem[]>([])
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const generate = useCallback(async () => {
    const rows = parseLines(input)
    if (rows.length === 0) {
      setError(bq.errorEmpty)
      setItems([])
      return
    }
    if (rows.length > MAX_BATCH) {
      setError(bq.errorTooMany.replace('{max}', String(MAX_BATCH)))
      return
    }
    setError('')
    setGenerating(true)
    try {
      const generated: QrItem[] = []
      for (const row of rows) {
        const url = await QRCode.toDataURL(row.content, {
          width: size,
          margin: 2,
          color: { dark: fgColor, light: bgColor },
        })
        generated.push({ content: row.content, label: row.label, url })
      }
      setItems(generated)
    } catch {
      setError(bq.errorFailed)
    } finally {
      setGenerating(false)
    }
  }, [input, size, fgColor, bgColor, bq])

  const handleFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      setInput(typeof reader.result === 'string' ? reader.result : '')
      setError('')
    }
    reader.onerror = () => setError(t.common.fileReadError)
    reader.readAsText(file)
  }

  const download = (item: QrItem, index: number) => {
    const base = item.label || item.content
    const name = safeFileName(base, `qr-${index + 1}`)
    const a = document.createElement('a')
    a.href = item.url
    a.download = `${name}.png`
    a.click()
  }

  const downloadAll = () => {
    items.forEach((item, i) => {
      // Liten fördröjning så webbläsaren hinner med flera nedladdningar
      setTimeout(() => download(item, i), i * 120)
    })
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-gray-200 dark:border-gray-700 hc:border-white bg-gray-50 dark:bg-gray-800 hc:bg-black p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="qr-lista" className="block text-sm font-medium text-gray-900 dark:text-white">
            {bq.listLabel}
          </label>
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 hc:bg-gray-900 hc:border hc:border-white px-3 py-1.5 text-xs text-gray-600 dark:text-gray-300 hc:text-white transition-colors hover:bg-gray-200 dark:hover:bg-gray-600"
          >
            <Upload className="h-3.5 w-3.5" />
            {bq.upload}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.csv,text/plain,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleFile(f)
              e.target.value = ''
            }}
          />
        </div>
        <textarea
          id="qr-lista"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={bq.example}
          rows={7}
          spellCheck={false}
          className="w-full resize-y rounded-lg border border-gray-200 dark:border-gray-700 hc:border-white bg-white dark:bg-gray-700 hc:bg-gray-900 px-4 py-3 font-mono text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
        />
        <p className="text-xs text-gray-600 dark:text-gray-300 hc:text-gray-200">
          {bq.tip}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 hc:text-white">
          <input
            type="checkbox"
            checked={showLabels}
            onChange={(e) => setShowLabels(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 dark:border-gray-600"
          />
          {bq.showLabels}
        </label>
        <button
          onClick={generate}
          disabled={generating}
          className="ml-auto inline-flex items-center gap-2 rounded-lg bg-blue-600 hc:bg-white hc:text-black px-4 py-2.5 font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCodeIcon className="h-4 w-4" />}
          {generating ? bq.generating : bq.generate}
        </button>
      </div>

      <ErrorNotice message={error} />

      {items.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-gray-600 dark:text-gray-300 hc:text-gray-200">
              {bq.created.replace('{antal}', String(items.length))}
            </span>
            <button
              onClick={downloadAll}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hc:bg-white hc:text-black px-4 py-2 font-medium text-white transition-colors hover:bg-blue-700"
            >
              <Download className="h-4 w-4" />
              {bq.downloadAll}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {items.map((item, i) => (
              <button
                key={i}
                onClick={() => download(item, i)}
                title={item.content}
                className="group flex flex-col items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-700 hc:border-white bg-gray-50 dark:bg-gray-800 hc:bg-gray-900 p-2 text-center transition-colors hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <img
                  src={item.url}
                  alt={item.label || item.content}
                  className="aspect-square w-full rounded bg-white"
                  style={{ imageRendering: 'pixelated' }}
                />
                {showLabels && (
                  <span className="w-full truncate text-xs text-gray-700 dark:text-gray-300 hc:text-white">
                    {item.label || item.content}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-xs text-gray-600 dark:text-gray-300 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                  <Download className="h-3 w-3" />
                  PNG
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
