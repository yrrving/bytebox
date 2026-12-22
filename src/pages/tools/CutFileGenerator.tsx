import { useState, useRef, useEffect, useMemo } from 'react'
import { Download, Square, Circle, Pencil, Undo2, Trash2, Hand, Plus, Minus, ImageUp } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import BackLink from '../../components/BackLink'
import ToolHeader from '../../components/ToolHeader'
import Workbench from '../../components/Workbench'
import ErrorNotice from '../../components/ErrorNotice'
import { loadImageFromFile } from '../../utils/image'
import { filfelText } from '../../utils/filstorlek'
import { downloadBlob } from '../../utils/download'
import {
  YTA,
  antalBitar,
  flytta,
  gränser,
  kant,
  skala,
  skärfilSvg,
  skärlinjer,
  träffar,
  ärStorNog,
  type Form,
  type Punkt,
  type Ruta,
} from '../../utils/skarfil'

type Verktyg = 'rect' | 'circle' | 'freehand' | 'move'

/** Ritytans upplösning. Högre än YTA så att linjerna är skarpa på täta skärmar. */
const PIXLAR = 1600
/** Så stor del av ytan bilden får, så att det finns plats att rita runt den. */
const BILDDEL = 0.55
const MAX_BILDSIDA = 3000
const MM = { min: 5, max: 1000 }

/** Gör bilden svartvit: en laser graverar eller låter bli. */
function gravyrbild(img: HTMLImageElement, tröskel: number): HTMLCanvasElement {
  const krymp = Math.min(1, MAX_BILDSIDA / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.width * krymp))
  canvas.height = Math.max(1, Math.round(img.height * krymp))
  const ctx = canvas.getContext('2d')!
  // Genomskinligt räknas som vitt.
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const bild = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d = bild.data
  for (let i = 0; i < d.length; i += 4) {
    const ljus = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    d[i] = d[i + 1] = d[i + 2] = ljus < tröskel ? 0 : 255
  }
  ctx.putImageData(bild, 0, 0)
  return canvas
}

function placera(img: HTMLImageElement): Ruta {
  const s = (YTA * BILDDEL) / Math.max(img.width, img.height)
  const [w, h] = [img.width * s, img.height * s]
  return { x: (YTA - w) / 2, y: (YTA - h) / 2, w, h }
}

function följ(ctx: CanvasRenderingContext2D, linje: Punkt[], sluten = true) {
  linje.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
  if (sluten) ctx.closePath()
}

const avrunda = (mm: number) => (mm < 10 ? mm.toFixed(1) : String(Math.round(mm)))

export default function CutFileGenerator() {
  const { t, language } = useLanguage()
  const ct = t.cutFileGenerator

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [fileName, setFileName] = useState('')
  const [imageError, setImageError] = useState('')
  const [tröskel, setTröskel] = useState(128)
  const [tool, setTool] = useState<Verktyg>('rect')
  const [bort, setBort] = useState(false)
  const [former, setFormer] = useState<Form[]>([])
  const [historik, setHistorik] = useState<Form[][]>([])
  const [ritas, setRitas] = useState<Form | null>(null)
  const [vald, setVald] = useState<number | null>(null)
  const [breddText, setBreddText] = useState('50')
  const dragRef = useRef<{ start: Punkt; senast: Punkt; före: Form[] } | null>(null)

  const bredd = Number(breddText.replace(',', '.'))
  const breddOk = bredd >= MM.min && bredd <= MM.max

  const bildruta = useMemo(() => (image ? placera(image) : null), [image])
  const gravyr = useMemo(() => (image ? gravyrbild(image, tröskel) : null), [image, tröskel])

  // En frihandslinje är öppen medan man ritar och räknas först när man släpper.
  const linjer = useMemo(
    () => skärlinjer(ritas && ritas.typ !== 'frihand' ? [...former, ritas] : former),
    [former, ritas],
  )
  const bit = gränser(linjer)
  const mmPerEnhet = bit && breddOk ? bredd / bit.w : null
  const aktiv = ritas ?? (vald !== null ? former[vald] : undefined)
  const aktivRuta = aktiv ? gränser([kant(aktiv)]) : null

  const mått = (r: Ruta) => {
    if (!mmPerEnhet) return ''
    const tal = (n: number) => (language === 'en' ? avrunda(n * mmPerEnhet) : avrunda(n * mmPerEnhet).replace('.', ','))
    return `${tal(r.w)} × ${tal(r.h)} mm`
  }

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx || !gravyr || !bildruta) return
    ctx.setTransform(PIXLAR / YTA, 0, 0, PIXLAR / YTA, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(0, 0, YTA, YTA)

    // Materialet som blir kvar är vitt, så att hål syns som hål.
    ctx.beginPath()
    linjer.forEach((l) => följ(ctx, l))
    ctx.fillStyle = '#ffffff'
    ctx.fill('evenodd')

    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(gravyr, bildruta.x, bildruta.y, bildruta.w, bildruta.h)
    ctx.globalCompositeOperation = 'source-over'

    // Formerna var för sig, så att man ser vad man kan flytta.
    ctx.setLineDash([8, 8])
    ctx.lineWidth = 2
    former.forEach((form, i) => {
      if (tool !== 'move' && i !== vald) return
      ctx.strokeStyle = i === vald ? '#1d4ed8' : '#64748b'
      ctx.beginPath()
      följ(ctx, kant(form))
      ctx.stroke()
    })
    ctx.setLineDash([])

    ctx.strokeStyle = '#ff0000'
    ctx.lineWidth = 3
    ctx.beginPath()
    linjer.forEach((l) => följ(ctx, l))
    if (ritas?.typ === 'frihand') följ(ctx, ritas.punkter, false)
    ctx.stroke()
  }, [gravyr, bildruta, linjer, former, ritas, tool, vald])

  const handleImage = async (file: File) => {
    setImageError('')
    try {
      const img = await loadImageFromFile(file)
      setImage(img)
      setFileName(file.name.replace(/\.[^.]+$/, ''))
      setFormer([])
      setHistorik([])
      setVald(null)
      setTröskel(128)
    } catch (fel) {
      setImageError(filfelText(fel, t.common))
    }
  }

  const ändra = (nya: Form[], före = former) => {
    setHistorik((h) => [...h, före])
    setFormer(nya)
  }

  const plats = (e: React.PointerEvent<HTMLCanvasElement>): Punkt => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * YTA, y: ((e.clientY - r.top) / r.height) * YTA }
  }

  const ner = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    const p = plats(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    if (tool === 'move') {
      // Ligger flera på varandra tar man den minsta, annars nås aldrig hålen.
      const storlek = (form: Form) => {
        const g = gränser([kant(form)])
        return g ? g.w * g.h : 0
      }
      const [i = -1] = former
        .map((_, index) => index)
        .filter((index) => träffar(former[index], p))
        .sort((x, y) => storlek(former[x]) - storlek(former[y]))
      setVald(i === -1 ? null : i)
      dragRef.current = i === -1 ? null : { start: p, senast: p, före: former }
      return
    }
    setVald(null)
    dragRef.current = { start: p, senast: p, före: former }
    if (tool === 'freehand') setRitas({ typ: 'frihand', punkter: [p], bort })
  }

  const drag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current
    if (!d || !e.isPrimary) return
    const p = plats(e)
    if (tool === 'move') {
      const [dx, dy] = [p.x - d.senast.x, p.y - d.senast.y]
      setFormer((alla) => alla.map((form, i) => (i === vald ? flytta(form, dx, dy) : form)))
    } else if (tool === 'freehand') {
      setRitas((f) => (f?.typ === 'frihand' ? { ...f, punkter: [...f.punkter, p] } : f))
    } else {
      setRitas({
        typ: tool === 'rect' ? 'rektangel' : 'cirkel',
        x: Math.min(d.start.x, p.x),
        y: Math.min(d.start.y, p.y),
        w: Math.abs(p.x - d.start.x),
        h: Math.abs(p.y - d.start.y),
        bort,
      })
    }
    d.senast = p
  }

  const upp = () => {
    const d = dragRef.current
    dragRef.current = null
    if (tool === 'move') {
      if (d && (d.senast.x !== d.start.x || d.senast.y !== d.start.y)) ändra(former, d.före)
      return
    }
    if (d && ritas && ärStorNog(ritas)) {
      ändra([...former, ritas])
      setVald(former.length)
    }
    setRitas(null)
  }

  // Allt utom frihand går att göra med tangentbordet.
  const tangent = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Enter' && (tool === 'rect' || tool === 'circle')) {
      e.preventDefault()
      const sida = former.length === 0 ? YTA * 0.7 : YTA * 0.1
      const start = (YTA - sida) / 2
      ändra([...former, { typ: tool === 'rect' ? 'rektangel' : 'cirkel', x: start, y: start, w: sida, h: sida, bort }])
      setVald(former.length)
      return
    }
    if (vald === null || !former[vald]) return
    const steg = e.shiftKey ? 2 : 10
    const nya: Record<string, () => Form> = {
      ArrowLeft: () => flytta(former[vald], -steg, 0),
      ArrowRight: () => flytta(former[vald], steg, 0),
      ArrowUp: () => flytta(former[vald], 0, -steg),
      ArrowDown: () => flytta(former[vald], 0, steg),
      '+': () => skala(former[vald], 1.05),
      '-': () => skala(former[vald], 1 / 1.05),
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      ändra(former.filter((_, i) => i !== vald))
      setVald(null)
    } else if (nya[e.key]) {
      e.preventDefault()
      const ny = nya[e.key]()
      if (ärStorNog(ny)) ändra(former.map((form, i) => (i === vald ? ny : form)))
    }
  }

  const undo = () => {
    const förra = historik.at(-1)
    if (!förra) return
    setFormer(förra)
    setHistorik((h) => h.slice(0, -1))
    setVald(null)
  }

  const clearAll = () => {
    ändra([])
    setVald(null)
  }

  const exportSvg = () => {
    if (!gravyr || !bildruta || !bit || !breddOk) return
    const svg = skärfilSvg({ linjer, breddMm: bredd, bild: { ...bildruta, dataUrl: gravyr.toDataURL('image/png') } })
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `${fileName || 'bytebox'}-laser.svg`)
  }

  const toolList: { id: Verktyg; icon: typeof Square; label: string }[] = [
    { id: 'rect', icon: Square, label: ct.rect },
    { id: 'circle', icon: Circle, label: ct.circle },
    { id: 'freehand', icon: Pencil, label: ct.freehand },
    { id: 'move', icon: Hand, label: ct.move },
  ]

  const knapp = 'flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors disabled:opacity-40'
  const vanlig = `${knapp} border-gray-200 dark:border-gray-600 hc:border-gray-500 bg-white dark:bg-gray-700 hc:bg-gray-900 text-gray-700 dark:text-gray-200 hc:text-white hover:bg-gray-100 dark:hover:bg-gray-600`
  const tryckt = `${knapp} border-transparent bg-blue-600 text-white hc:bg-white hc:text-black`

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-10">
      <BackLink />

      <ToolHeader id="skarfilsgenerator" />

      {!image && (
        <Workbench
          kind="image"
          accept="image/*"
          formats="PNG, JPG, WebP"
          large
          onFiles={([file]) => handleImage(file)}
        />
      )}

      <ErrorNotice message={imageError} />

      {image && (
        <>
          <p id="skarfil-hjalp" className="text-base text-gray-800 dark:text-gray-100 hc:text-white">
            {ct.help}
          </p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div role="group" aria-label={ct.shapes} className="flex flex-wrap gap-2">
              {toolList.map(({ id, icon: Icon, label }) => (
                <button key={id} type="button" aria-pressed={tool === id} onClick={() => setTool(id)} className={tool === id ? tryckt : vanlig}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            <div role="group" aria-label={ct.shapeDoes} className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={!bort} disabled={tool === 'move'} onClick={() => setBort(false)} className={bort ? vanlig : tryckt}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {ct.add}
              </button>
              <button type="button" aria-pressed={bort} disabled={tool === 'move'} onClick={() => setBort(true)} className={bort ? tryckt : vanlig}>
                <Minus className="h-4 w-4" aria-hidden="true" />
                {ct.cutAway}
              </button>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={PIXLAR}
            height={PIXLAR}
            tabIndex={0}
            role="application"
            aria-label={ct.canvas}
            aria-describedby="skarfil-hjalp skarfil-tangenter"
            className={`block aspect-square w-full touch-none rounded-xl border border-gray-200 dark:border-gray-700 hc:border-white focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-300 hc:focus-visible:outline-yellow-400 ${tool === 'move' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
            onPointerDown={ner}
            onPointerMove={drag}
            onPointerUp={upp}
            onPointerCancel={upp}
            onKeyDown={tangent}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-gray-700 dark:text-gray-200 hc:text-white">
              {aktivRuta && mmPerEnhet && `${ct.shapeSize}: ${mått(aktivRuta)}`}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={undo} disabled={historik.length === 0} className={vanlig}>
                <Undo2 className="h-4 w-4" aria-hidden="true" />
                {ct.undo}
              </button>
              <button type="button" onClick={clearAll} disabled={former.length === 0} className={vanlig}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {ct.clearAll}
              </button>
              <button type="button" onClick={() => setImage(null)} className={vanlig}>
                <ImageUp className="h-4 w-4" aria-hidden="true" />
                {ct.changeImage}
              </button>
            </div>
          </div>

          <div className="grid gap-6 rounded-xl border border-gray-200 dark:border-gray-700 hc:border-white bg-gray-50 dark:bg-gray-800 hc:bg-black p-4 sm:grid-cols-2">
            <div>
              <label htmlFor="skarfil-bredd" className="mb-2 block text-sm font-medium text-gray-900 dark:text-white">
                {ct.width}
              </label>
              <input
                id="skarfil-bredd"
                type="text"
                inputMode="decimal"
                value={breddText}
                onChange={(e) => setBreddText(e.target.value)}
                aria-invalid={!breddOk}
                aria-describedby="skarfil-matt"
                className="min-h-11 w-32 rounded-lg border border-gray-400 dark:border-gray-500 hc:border-white bg-white dark:bg-gray-700 hc:bg-gray-900 px-3 text-base text-gray-900 dark:text-white"
              />
              <p id="skarfil-matt" role="status" className="mt-2 text-sm text-gray-700 dark:text-gray-200 hc:text-white">
                {!breddOk
                  ? ct.widthError.replace('{min}', String(MM.min)).replace('{max}', String(MM.max))
                  : bit && `${mått(bit)}. ${ct.pieces}: ${antalBitar(linjer)}`}
              </p>
            </div>
            <div>
              <label htmlFor="skarfil-gravyr" className="mb-2 block text-sm font-medium text-gray-900 dark:text-white">
                {ct.engraving}
              </label>
              <input
                id="skarfil-gravyr"
                type="range"
                min={1}
                max={255}
                value={tröskel}
                onChange={(e) => setTröskel(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
              <div className="flex justify-between text-sm text-gray-700 dark:text-gray-200 hc:text-white">
                <span>{ct.less}</span>
                <span>{ct.more}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={exportSvg}
            disabled={!bit || !breddOk}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 hc:bg-white hc:text-black px-4 text-base font-bold text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
          >
            <Download className="h-5 w-5" aria-hidden="true" />
            {ct.exportSvg}
          </button>

          <p id="skarfil-tangenter" className="text-sm text-gray-700 dark:text-gray-200 hc:text-white">
            {ct.keyboard}
          </p>
        </>
      )}
    </div>
  )
}
