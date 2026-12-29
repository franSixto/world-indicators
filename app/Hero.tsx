import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { GlassCard } from '@/components/liquid-glass'
import { reducedMotion, signed } from './data'

type Year = [year: number, anomaly: number]
const COLD = [58, 134, 236], MID = [214, 222, 232], HOT = [240, 58, 48]
const INTRO = 2800

export function colour(v: number, limit: number) {
  const t = Math.min(1, Math.abs(v) / limit)
  const end = v < 0 ? COLD : HOT
  return `rgb(${MID.map((c, i) => Math.round(c + (end[i] - c) * t ** 0.75))})`
}

let introPlayed = false

/** 146 years of temperature as bars, and a glass lens that rides along their tops. */
export function Hero({ years, title }: { years: Year[]; title: string }) {
  const last = years.length - 1
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const progress = useRef(1)
  const [index, setIndex] = useState(last)
  const [moving, setMoving] = useState(false)
  const indexRef = useRef(index)
  const settle = useRef(0)

  const draw = useCallback(() => {
    const [box, node, glass] = [stage.current, canvas.current, lens.current]
    const ctx = node?.getContext('2d')
    if (!box || !node || !glass || !ctx) return
    const { clientWidth: w, clientHeight: h } = box
    const scale = Math.min(devicePixelRatio, 2)
    if (node.width !== Math.round(w * scale) || node.height !== Math.round(h * scale)) {
      node.width = Math.round(w * scale)
      node.height = Math.round(h * scale)
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const values = years.map((y) => y[1])
    const low = Math.min(...values), high = Math.max(...values)
    const limit = Math.max(Math.abs(low), Math.abs(high))
    const bar = w / years.length
    const heightOf = (i: number) => h * (0.38 + 0.36 * ((values[i] - low) / (high - low)))
    years.forEach(([, v], i) => {
      const grown = Math.max(0, Math.min(1, (progress.current * (years.length + 14) - i) / 14))
      const height = heightOf(i) * (1 - (1 - grown) ** 3)
      ctx.fillStyle = colour(v, limit)
      ctx.fillRect(i * bar, h - height, bar + 0.6, height)
      if (i === indexRef.current && grown === 1) {
        ctx.fillStyle = '#fff'
        ctx.fillRect(i * bar - 1, h - height - 5, Math.max(bar + 2, 6), 5)
      }
    })
    const i = indexRef.current
    const { offsetWidth: gw, offsetHeight: gh } = glass
    const x = Math.max(12, Math.min(w - gw - 12, (i + 0.5) * bar - gw / 2))
    // Rides the top of the bars, but never over the search field or the title.
    const words = text.current
    const top = words && x < words.offsetLeft + words.offsetWidth + 16 ? words.offsetTop + words.offsetHeight + 8 : 76
    const y = Math.max(top, h - heightOf(i) - gh * 0.55)
    glass.style.transform = `translate(${x}px, ${y}px)`
  }, [years])

  const go = useCallback((next: number) => {
    indexRef.current = Math.max(0, Math.min(last, next))
    setIndex(indexRef.current)
    setMoving(true)
    clearTimeout(settle.current)
    settle.current = window.setTimeout(() => setMoving(false), 400)
    draw()
  }, [draw, last])

  useEffect(() => {
    const observer = new ResizeObserver(draw)
    observer.observe(stage.current!)
    let raf = 0
    if (!introPlayed && !reducedMotion()) {
      const start = performance.now()
      progress.current = 0
      raf = requestAnimationFrame(function step(now) {
        const t = Math.min(1, Math.max(0, now - start) / INTRO)
        progress.current = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
        go(Math.round(progress.current * last))
        if (t < 1) raf = requestAnimationFrame(step)
        else introPlayed = true
      })
    } else draw()
    return () => { observer.disconnect(); cancelAnimationFrame(raf); clearTimeout(settle.current) }
  }, [draw, go, last])

  const point = (event: PointerEvent) => {
    if (progress.current < 1) return
    const box = stage.current!.getBoundingClientRect()
    go(Math.floor(((event.clientX - box.left) / box.width) * years.length))
  }
  const keys = (event: KeyboardEvent) => {
    const jump = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10, Home: -last, End: last }[event.key]
    if (!jump || progress.current < 1) return
    event.preventDefault()
    go(indexRef.current + jump)
  }

  const [year, value] = years[index]
  return (
    <div
      ref={stage}
      className="relative isolate h-[88dvh] min-h-[38rem] touch-pan-y overflow-hidden select-none"
      onPointerDown={(event) => {
        if ((event.target as Element).closest('a, button, input')) return
        event.currentTarget.setPointerCapture(event.pointerId)
        point(event)
      }}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && point(event)}
    >
      <canvas ref={canvas} aria-hidden className="absolute inset-0 -z-10 size-full" />
      <div ref={text} className="w-fit px-5 pt-24 sm:px-10 sm:pt-28">
        <h1 className="text-[clamp(2.75rem,8vw,6rem)] leading-none font-semibold tracking-[-.045em]">{title}</h1>
        <p className="muted mt-4 max-w-[34ch] text-base sm:text-lg">Each bar is a year of global temperature. Drag the lens to travel from {years[0][0]} to {years[last][0]}.</p>
      </div>
      <div
        ref={lens}
        role="slider"
        tabIndex={0}
        aria-label="Year"
        aria-valuemin={years[0][0]}
        aria-valuemax={years[last][0]}
        aria-valuenow={year}
        aria-valuetext={`${year}, ${signed(value)} °C compared with the 1951–1980 average`}
        onKeyDown={keys}
        className="absolute top-0 left-0 cursor-grab rounded-[32px] active:cursor-grabbing"
      >
        <div className="hint">
          <GlassCard surface="clear" tintColor="#0a1a308c" live={moving} className="w-40 rounded-[32px] p-5 text-center sm:w-52 sm:p-6">
            <p className="text-4xl leading-none font-semibold tracking-tight tabular-nums sm:text-5xl">{year}</p>
            <p className="mt-2 text-lg leading-tight font-medium tabular-nums sm:text-xl">{signed(value)} °C</p>
            <p className="mt-1 text-xs font-medium">vs 1951–1980 average</p>
          </GlassCard>
        </div>
      </div>
    </div>
  )
}
