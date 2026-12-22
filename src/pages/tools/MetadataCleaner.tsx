import { useState } from 'react'
import { Download, Loader2, ShieldCheck, MapPin, Calendar, Camera, Trash2 } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import BackLink from '../../components/BackLink'
import ToolHeader from '../../components/ToolHeader'
import Workbench from '../../components/Workbench'
import ErrorNotice from '../../components/ErrorNotice'
import { loadImageFromFile } from '../../utils/image'
import { doldaDelar } from '../../utils/doltIBild'
import { filfelText } from '../../utils/filstorlek'
import { useObjectUrls } from '../../hooks/useObjectUrls'

/** Bildens egna mått och färgläge i en PNG. Inget dolt. */
const BILDENS_MÅTT = new Set(['ImageWidth', 'ImageHeight', 'BitDepth', 'ColorType', 'Compression', 'Filter', 'Interlace'])

interface MetaSummary {
  gps: { lat: number; lon: number } | null
  date: string | null
  camera: string | null
  tagCount: number
  /** Filen gick att visa men inte att läsa av. Då vet vi inte om något är dolt. */
  unread: boolean
}

export default function MetadataCleaner() {
  const { t } = useLanguage()
  const { createUrl } = useObjectUrls()
  const m = t.metadataCleaner

  const [fileName, setFileName] = useState('')
  const [imgUrl, setImgUrl] = useState('')
  const [imgType, setImgType] = useState('image/jpeg')
  const [meta, setMeta] = useState<MetaSummary | null>(null)
  const [reading, setReading] = useState(false)
  const [cleanedUrl, setCleanedUrl] = useState('')
  const [imageError, setImageError] = useState('')

  const handleFile = async (file: File) => {
    setImageError('')
    try {
      await loadImageFromFile(file)
    } catch (fel) {
      setImageError(filfelText(fel, t.common))
      return
    }
    setReading(true)
    setMeta(null)
    setCleanedUrl('')
    setFileName(file.name)
    setImgType(file.type)
    setImgUrl(createUrl(file))
    try {
      // Avgör om något är dolt. exifr nedan berättar bara vad, och missar
      // till exempel kommentarer, så dess tystnad räcker inte som "ren".
      const dolda = doldaDelar(new Uint8Array(await file.arrayBuffer()))
      const exifr = (await import('exifr')).default
      const parsed: Record<string, unknown> | null = await exifr
        .parse(file, { xmp: true, iptc: true, ihdr: true })
        .catch(() => null)
      const gps = await exifr.gps(file).catch(() => null)
      const camera = [parsed?.Make, parsed?.Model].filter(Boolean).join(' ') || null
      const tagen = parsed?.DateTimeOriginal
      const date = tagen instanceof Date || typeof tagen === 'string' ? new Date(tagen).toLocaleString() : null
      const fält = Object.keys(parsed ?? {}).filter((namn) => !BILDENS_MÅTT.has(namn)).length
      setMeta({
        gps: gps && typeof gps.latitude === 'number' ? { lat: gps.latitude, lon: gps.longitude } : null,
        date,
        camera,
        tagCount: dolda === 0 ? 0 : Math.max(fält, dolda ?? 0),
        unread: dolda === null,
      })
    } catch {
      setMeta({ gps: null, date: null, camera: null, tagCount: 0, unread: true })
    } finally {
      setReading(false)
    }
  }

  const clean = () => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      // Re-encoding through canvas drops all EXIF/metadata
      const outType = imgType === 'image/png' ? 'image/png' : 'image/jpeg'
      canvas.toBlob(
        (blob) => { if (blob) setCleanedUrl(createUrl(blob)) },
        outType,
        outType === 'image/jpeg' ? 0.95 : undefined,
      )
    }
    img.src = imgUrl
  }

  const download = () => {
    if (!cleanedUrl) return
    const a = document.createElement('a')
    a.href = cleanedUrl
    const base = fileName.replace(/\.[^.]+$/, '')
    a.download = `${base}-utan-metadata.${imgType === 'image/png' ? 'png' : 'jpg'}`
    a.click()
  }

  const hasMeta = meta && (meta.gps || meta.date || meta.camera || meta.tagCount > 0)

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-10">
      <BackLink />

      <ToolHeader id="metadata-tvatt" />

      <div className="flex items-start gap-2 rounded-lg border border-green-200 dark:border-green-900 hc:border-white bg-green-50 dark:bg-green-950/30 hc:bg-black p-3 text-sm text-green-800 dark:text-green-300 hc:text-white">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{m?.privacy ?? 'Allt sker lokalt i din webbläsare. Bilden laddas aldrig upp någonstans.'}</span>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-700 hc:border-white bg-gray-50 dark:bg-gray-700 hc:bg-black p-4 space-y-4">
        <Workbench
          kind="image"
          accept="image/*"
          formats="JPG, PNG, WebP"
          onFiles={([file]) => handleFile(file)}
          preview={imgUrl && <img src={imgUrl} className="pointer-events-none max-h-40 rounded-lg object-contain" alt="" />}
        />

        <ErrorNotice message={imageError} />

        {reading && (
          <div className="flex items-center justify-center gap-2 py-4 text-gray-600 dark:text-gray-300">
            <Loader2 className="h-5 w-5 animate-spin" /> {m?.reading ?? 'Läser metadata…'}
          </div>
        )}

        {/* Metadata summary */}
        {meta && !reading && (
          <div className="space-y-3">
            {hasMeta ? (
              <div className="space-y-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4">
                <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
                  {m?.found ?? 'Den här bilden innehåller dold metadata:'}
                </p>
                <ul className="space-y-1.5 text-sm text-amber-900 dark:text-amber-200">
                  {meta.gps && (
                    <li className="flex items-center gap-2 font-semibold">
                      <MapPin className="h-4 w-4 shrink-0" />
                      {m?.location ?? 'Exakt plats (GPS)'}: {meta.gps.lat.toFixed(5)}, {meta.gps.lon.toFixed(5)}
                    </li>
                  )}
                  {meta.date && (
                    <li className="flex items-center gap-2"><Calendar className="h-4 w-4 shrink-0" />{m?.date ?? 'Datum'}: {meta.date}</li>
                  )}
                  {meta.camera && (
                    <li className="flex items-center gap-2"><Camera className="h-4 w-4 shrink-0" />{m?.camera ?? 'Kamera'}: {meta.camera}</li>
                  )}
                  {meta.tagCount > 0 && (
                    <li className="text-xs opacity-80">{meta.tagCount} {m?.tags ?? 'metadatafält totalt'}</li>
                  )}
                </ul>
              </div>
            ) : (
              <p className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 text-sm text-gray-600 dark:text-gray-300">
                {meta.unread
                  ? (m?.unreadable ?? 'Det går inte att se vad som är dolt i den här sortens fil. Rensa den ändå, så försvinner allt.')
                  : m?.none ?? 'Ingen metadata hittades i den här bilden, den är redan ren.'}
              </p>
            )}

            {!cleanedUrl ? (
              <button
                onClick={clean}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-blue-600 hc:bg-white hc:text-black px-4 py-2.5 font-medium text-white transition-colors hover:bg-blue-700"
              >
                <Trash2 className="h-4 w-4" />
                {m?.clean ?? 'Rensa metadata'}
              </button>
            ) : (
              <div className="space-y-2">
                <p className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-400">
                  <ShieldCheck className="h-4 w-4" />{m?.cleaned ?? 'Metadata borttagen. Ladda ner den rena bilden.'}
                </p>
                <button
                  onClick={download}
                  className="w-full flex items-center justify-center gap-2 rounded-lg bg-green-600 hc:bg-white hc:text-black px-4 py-2.5 font-medium text-white transition-colors hover:bg-green-700"
                >
                  <Download className="h-4 w-4" />{m?.download ?? 'Ladda ner ren bild'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
