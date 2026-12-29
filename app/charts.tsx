import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { date, isWeb, reducedMotion, withUnit, type Indicator, type Item, type Point, type Snapshot } from './data'

/** Eases between two sets of values, so changing the series bends the line into its new shape. */
function useMorph(values: number[]) {
  const [shown, setShown] = useState(values)
  const current = useRef(values)
  const key = values.join()
  useEffect(() => {
    const from = current.current
    const show = (next: number[]) => { current.current = next; setShown(next) }
    if (from.length !== values.length || reducedMotion()) return show(values)
    if (from.join() === key) return
    const start = performance.now()
    let raf = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / 550)
      const eased = 1 - (1 - t) ** 4
      show(t === 1 ? values : values.map((v, i) => from[i] + (v - from[i]) * eased))
      if (t < 1) raf = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(raf)
    // `key` stands for `values`, which is a new array on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return shown.length === values.length ? shown : values
}

const HEIGHT = 100

export function LineChart({ indicator, className = '', interactive = true, still = false }: { indicator: Indicator; className?: string; interactive?: boolean; still?: boolean }) {
  const series = indicator.series as Point[]
  const raw = series.map((p) => p[1])
  const min = Math.min(...raw)
  const span = Math.max(...raw) - min || 1
  const heights = useMorph(raw.map((v) => (v - min) / span))
  const [at, setAt] = useState<number | null>(null)

  const x = (i: number) => (i / (series.length - 1)) * 100
  const y = (h: number) => HEIGHT - 3 - h * (HEIGHT - 6)
  const line = heights.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(h).toFixed(2)}`).join('')
  const move = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect()
    setAt(Math.max(0, Math.min(series.length - 1, Math.round(((event.clientX - box.left) / box.width) * (series.length - 1)))))
  }
  const picked = at !== null && at < series.length ? at : null

  return (
    <div className={`relative ${className}`} onPointerMove={interactive ? move : undefined} onPointerDown={interactive ? move : undefined} onPointerLeave={() => setAt(null)}>
      <svg aria-hidden viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" className={`block size-full overflow-visible ${still ? '' : 'draw'}`}>
        <path className="area" d={`${line}L100,${HEIGHT}L0,${HEIGHT}Z`} />
        <path className="line" d={line} />
      </svg>
      {picked !== null && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-white/50" style={{ left: `${x(picked)}%` }}>
          <span className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0b1626] bg-(--accent)" style={{ top: `${y(heights[picked])}%` }} />
          <span className="absolute -top-9 rounded-full bg-white px-3 py-1 text-xs font-medium whitespace-nowrap text-[#0b1626]" style={{ translate: `${-x(picked)}%` }}>
            {date(series[picked][0])}: {withUnit(series[picked][1], indicator)}
          </span>
        </div>
      )}
    </div>
  )
}

export function Credit({ data, id, when }: { data: Snapshot; id: string; when?: string }) {
  const source = data.sources.find((s) => s.id === id)!
  return (
    <p className="text-xs leading-relaxed">
      {when && `${date(when)}, `}
      <a href={source.home} target="_blank" rel="noopener noreferrer" className="relative underline decoration-white/40 underline-offset-2 hover:decoration-white">{source.name}</a>
      {source.status === 'stale' && source.fetchedAt && <span className="block text-amber-200">Source unavailable. Showing data saved {date(source.fetchedAt)}.</span>}
    </p>
  )
}

export function Title({ item }: { item: Item }) {
  if (!isWeb(item.url)) return <>{item.title}</>
  return <a href={item.url} target="_blank" rel="noopener noreferrer" className="decoration-white/40 underline-offset-4 hover:underline">{item.title}</a>
}

const step = (i: number) => ({ '--i': i }) as CSSProperties

/** Horizontal bars from zero, one row per item. */
export function RankBars({ items }: { items: Item[] }) {
  const max = Math.max(...items.map((i) => i.n ?? 0)) || 1
  return (
    <ul className="grid gap-x-10 gap-y-3 sm:grid-cols-2">
      {items.map((item, i) => (
        <li key={item.title} data-row className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5">
          <span className="truncate"><Title item={item} /></span>
          <span className="font-medium tabular-nums">{item.value}{item.detail && <span className="muted font-normal"> {item.detail}</span>}</span>
          <span className="col-span-2 h-2">
            <span className="grow block h-full rounded-r bg-(--accent)" style={{ ...step(i), width: `${((item.n ?? 0) / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Dots on a shared scale, for values that can go below zero. */
export function DotScale({ items }: { items: Item[] }) {
  const values = items.map((i) => i.n ?? 0)
  const min = Math.min(...values)
  const span = Math.max(...values) - min || 1
  return (
    <ul className="grid gap-1.5 text-sm short:gap-1">
      {items.map((item, i) => (
        <li key={item.title} data-row className="grid grid-cols-[6.5rem_minmax(0,1fr)_3.25rem] items-center gap-3">
          <span className="truncate">{item.title}</span>
          <span className="relative h-3 px-1.5">
            <span className="absolute inset-x-0 top-1/2 h-px bg-white/20" />
            <span className="relative block h-full">
              <span className="slide absolute size-3 -translate-x-1/2 rounded-full bg-(--accent)" style={{ ...step(i), left: `${((values[i] - min) / span) * 100}%` }} />
            </span>
          </span>
          <span className="text-right font-medium tabular-nums">{item.value}</span>
        </li>
      ))}
    </ul>
  )
}

/** Rings sized by magnitude, spreading out as the ground does. */
export function Quakes({ items }: { items: Item[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
      {items.map((item, i) => {
        const size = 34 + Math.max(0, (item.n ?? 4.5) - 4.5) * 34
        return (
          <li key={`${item.title}${item.time}`} data-row className="flex flex-col items-center text-center text-sm">
            <span className="relative mb-1 grid h-24 w-full short:h-20 place-items-center">
              {[0, 3].map((offset) => (
                <span key={offset} aria-hidden className="ripple absolute rounded-full border-2 border-(--accent)" style={{ ...step(i + offset), width: size * 1.6, height: size * 1.6 }} />
              ))}
              <span className="relative grid place-items-center rounded-full bg-(--accent) font-semibold text-[#06202c] tabular-nums" style={{ width: size, height: size }}>{item.n?.toFixed(1)}</span>
            </span>
            <Title item={{ ...item, title: item.title.replace(/^M [\d.]+, /, '') }} />
            {item.time && <span className="muted text-xs">{date(item.time)}</span>}
          </li>
        )
      })}
    </ul>
  )
}
