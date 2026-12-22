import { useState, useRef, useCallback } from 'react'
import { downloadBlob } from '../../utils/download'
import { Download } from 'lucide-react'
import BackLink from '../../components/BackLink'
import ToolHeader from '../../components/ToolHeader'
import Workbench from '../../components/Workbench'
import ErrorNotice from '../../components/ErrorNotice'
import { loadImageFromFile } from '../../utils/image'
import { filfelText } from '../../utils/filstorlek'
import { useLanguage } from '../../context/LanguageContext'
import { useObjectUrls } from '../../hooks/useObjectUrls'

function formatSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}

function quantizeColor(r: number, g: number, b: number, levels: number): string {
  const step = 256 / levels
  const qr = Math.floor(r / step) * step
  const qg = Math.floor(g / step) * step
  const qb = Math.floor(b / step) * step
  return `rgb(${qr},${qg},${qb})`
}

function generateSvg(
  canvas: HTMLCanvasElement,
  colors: number,
  threshold: number,
  mode: 'bw' | 'color'
): string {
  const ctx = canvas.getContext('2d')!
  const { width, height } = canvas
  const imageData = ctx.getImageData(0, 0, width, height)
  const data = imageData.data

  const rects: { x: number; y: number; w: number; color: string }[] = []

  for (let y = 0; y < height; y++) {
    let runStart = 0
    let runColor = ''

    for (let x = 0; x <= width; x++) {
      let color = ''
      if (x < width) {
        const i = (y * width + x) * 4
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        const a = data[i + 3]

        if (a < 128) {
          color = ''
        } else if (mode === 'bw') {
          const gray = 0.299 * r + 0.587 * g + 0.114 * b
          color = gray < threshold ? '#000000' : ''
        } else {
          color = quantizeColor(r, g, b, colors)
        }
      }

      if (color !== runColor) {
        if (runColor && runStart < x) {
          rects.push({ x: runStart, y, w: x - runStart, color: runColor })
        }
        runStart = x
        runColor = color
      }
    }
  }

  // Merge vertically adjacent rects with same x, w, color
  const merged: { x: number; y: number; w: number; h: number; color: string }[] = []
  const used = new Set<number>()

  for (let i = 0; i < rects.length; i++) {
    if (used.has(i)) continue
    const r = rects[i]
    let h = 1
    for (let j = i + 1; j < rects.length; j++) {
      if (used.has(j)) continue
      const s = rects[j]
      if (s.x === r.x && s.w === r.w && s.color === r.color && s.y === r.y + h) {
        h++
        used.add(j)
      }
    }
    merged.push({ ...r, h })
  }

  const svgRects = merged
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.color}"/>`)
    .join('\n  ')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n  ${svgRects}\n</svg>`
}

export default function PngToSvg() {
  const { t } = useLanguage()
  const ps = t.pngToSvg
  const { createUrl } = useObjectUrls()

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [original, setOriginal] = useState<{ url: string; size: number; width: number; height: number; name: string } | null>(null)
  const [svgOutput, setSvgOutput] = useState('')
  const [svgPreviewUrl, setSvgPreviewUrl] = useState('')
  const [mode, setMode] = useState<'bw' | 'color'>('bw')
  const [threshold, setThreshold] = useState(128)
  const [colors, setColors] = useState(4)
  const [processing, setProcessing] = useState(false)
  const [scale, setScale] = useState(1)
  const [imageError, setImageError] = useState('')

  const loadImage = async (file: File) => {
    setImageError('')
    try {
      const img = await loadImageFromFile(file)
      setOriginal({ url: createUrl(file), size: file.size, width: img.width, height: img.height, name: file.name })
      setSvgOutput('')
      setSvgPreviewUrl('')

      // Auto-scale large images
      const maxDim = 256
      const s = Math.min(1, maxDim / Math.max(img.width, img.height))
      setScale(s)
    } catch (fel) {
      setImageError(filfelText(fel, t.common))
    }
  }

  const convert = useCallback(() => {
    if (!original) return
    setProcessing(true)

    const img = new Image()
    img.onload = () => {
      const w = Math.round(img.width * scale)
      const h = Math.round(img.height * scale)

      const canvas = canvasRef.current || document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0, w, h)

      const svg = generateSvg(canvas, colors, threshold, mode)
      setSvgOutput(svg)
      const blob = new Blob([svg], { type: 'image/svg+xml' })
      setSvgPreviewUrl(createUrl(blob))
      setProcessing(false)
    }
    img.src = original.url
  }, [original, scale, colors, threshold, mode, createUrl])

  const downloadSvg = () => {
    if (!svgOutput || !original) return
    const blob = new Blob([svgOutput], { type: 'image/svg+xml' })
    downloadBlob(blob, original.name.replace(/\.[^.]+$/, '') + '.svg')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-10">
      <BackLink />

      <ToolHeader id="png-till-svg" />

      <canvas ref={canvasRef} className="hidden" />

      <Workbench kind="image" accept="image/*" formats="PNG, JPG, WebP" onFiles={([file]) => loadImage(file)} />

      <ErrorNotice message={imageError} />

      {original && (
        <>
          {/* Settings */}
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 hc:border-white bg-gray-50 dark:bg-gray-800 hc:bg-black p-4 space-y-4">
            {/* Mode */}
            <div>
              <p id="lage" className="mb-2 block text-sm font-medium text-gray-900 dark:text-white">{ps.mode}</p>
              <div role="group" aria-labelledby="lage" className="flex gap-2">
                <button
                  onClick={() => setMode('bw')}
                  aria-pressed={mode === 'bw'}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    mode === 'bw'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-700 hc:bg-gray-900 text-gray-600 dark:text-gray-300 hc:text-white hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {ps.blackWhite}
                </button>
                <button
                  onClick={() => setMode('color')}
                  aria-pressed={mode === 'color'}
                  className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    mode === 'color'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 dark:bg-gray-700 hc:bg-gray-900 text-gray-600 dark:text-gray-300 hc:text-white hover:bg-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {ps.color}
                </button>
              </div>
            </div>

            {/* Threshold (B&W mode) */}
            {mode === 'bw' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="troskel" className="text-sm font-medium text-gray-900 dark:text-white">
                    {ps.threshold}: {threshold}
                  </label>
                </div>
                <input
                  id="troskel"
                  type="range"
                  min={1}
                  max={255}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
                <div className="flex justify-between text-xs text-gray-600 dark:text-gray-300">
                  <span>{ps.moreWhite}</span>
                  <span>{ps.moreBlack}</span>
                </div>
              </div>
            )}

            {/* Colors (color mode) */}
            {mode === 'color' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="farger" className="text-sm font-medium text-gray-900 dark:text-white">
                    {ps.colorCount}: {colors}
                  </label>
                </div>
                <input
                  id="farger"
                  type="range"
                  min={2}
                  max={16}
                  value={colors}
                  onChange={(e) => setColors(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>
            )}

            {/* Scale */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="upplosning" className="text-sm font-medium text-gray-900 dark:text-white">
                  {ps.resolution}: {Math.round(original.width * scale)} x {Math.round(original.height * scale)} px
                </label>
              </div>
              <input
                id="upplosning"
                type="range"
                min={0.05}
                max={1}
                step={0.05}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
              <div className="flex justify-between text-xs text-gray-600 dark:text-gray-300">
                <span>{ps.smallerFile}</span>
                <span>{ps.moreDetail}</span>
              </div>
            </div>

            <button
              onClick={convert}
              disabled={processing}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {processing ? ps.converting : ps.convert}
            </button>
          </div>

          {/* Comparison */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 hc:border-white bg-gray-50 dark:bg-gray-800 hc:bg-black p-4">
              <p className="mb-2 block text-sm font-medium text-gray-900 dark:text-white">{t.common.original}</p>
              <div className="flex items-center justify-center rounded-lg bg-[repeating-conic-gradient(#e5e7eb_0%_25%,#fff_0%_50%)] dark:bg-[repeating-conic-gradient(#374151_0%_25%,#1f2937_0%_50%)] bg-[length:16px_16px] min-h-[120px]">
                <img src={original.url} alt={t.common.original} className="max-w-full max-h-64" />
              </div>
              <div className="mt-2 text-xs text-gray-600 dark:text-gray-300 space-y-0.5">
                <p>{original.width} x {original.height} px</p>
                <p>{formatSize(original.size)}</p>
              </div>
            </div>

            {svgPreviewUrl && (
              <div className="rounded-xl border border-gray-200 dark:border-gray-700 hc:border-white bg-gray-50 dark:bg-gray-800 hc:bg-black p-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">SVG</p>
                  <span className="text-xs font-bold text-green-500">
                    {formatSize(new Blob([svgOutput]).size)}
                  </span>
                </div>
                <div className="flex items-center justify-center rounded-lg bg-[repeating-conic-gradient(#e5e7eb_0%_25%,#fff_0%_50%)] dark:bg-[repeating-conic-gradient(#374151_0%_25%,#1f2937_0%_50%)] bg-[length:16px_16px] min-h-[120px]">
                  <img src={svgPreviewUrl} alt="SVG" className="max-w-full max-h-64" />
                </div>
                <button
                  onClick={downloadSvg}
                  className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 hc:bg-gray-900 hc:border hc:border-white px-3 py-2 text-sm text-gray-600 dark:text-gray-300 hc:text-white transition-colors hover:bg-gray-200 dark:hover:bg-gray-600"
                >
                  <Download className="h-4 w-4" />
                  {ps.download}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
