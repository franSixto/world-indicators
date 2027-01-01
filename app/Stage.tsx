import { useLayoutEffect, useRef, useState } from 'react'
import { History } from 'lucide-react'
import { GlassButton, GlassCard } from '@/components/liquid-glass'
import { Credit, LineChart } from './charts'
import { changeText, number, reducedMotion, unitText, type Indicator, type Snapshot } from './data'
import { Count, Discover, gsap } from './motion'

/** The line is drawn over the painting by a point of light, which then rests on the latest value. */
function Drawn({ indicator }: { indicator: Indicator }) {
  const wipe = useRef<HTMLDivElement>(null)
  const light = useRef<HTMLSpanElement>(null)
  const series = indicator.series!
  const values = series.map((p) => p[1])
  const low = Math.min(...values)
  const span = Math.max(...values) - low || 1
  const top = (at: number) => 97 - ((values[Math.round(at * (values.length - 1))] - low) / span) * 94
  const topRef = useRef(top)
  topRef.current = top
  const latest = top(1)

  useLayoutEffect(() => {
    const [cover, point] = [wipe.current!, light.current!]
    const pen = { at: 0 }
    const move = () => {
      cover.style.clipPath = pen.at < 1 ? `inset(-40% ${100 - pen.at * 100}% -40% -5%)` : ''
      point.style.left = `${pen.at * 100}%`
      point.style.top = `${topRef.current(pen.at)}%`
    }
    if (reducedMotion()) { pen.at = 1; move(); return }
    move()
    const tween = gsap.to(pen, { at: 1, duration: 1.2, delay: 0.2, ease: 'power2.inOut', onUpdate: move })
    return () => { tween.kill() }
  }, [])
  // The line bends into the next series; the light rides along.
  useLayoutEffect(() => {
    if (!wipe.current!.style.clipPath) gsap.to(light.current, { top: `${topRef.current(1)}%`, duration: reducedMotion() ? 0 : 0.55, ease: 'power4.out' })
  }, [indicator.id, latest])

  return (
    <div className="on-art-line absolute inset-0">
      <div ref={wipe} className="h-full"><LineChart indicator={indicator} className="h-full" still /></div>
      <span ref={light} aria-hidden className="light pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
    </div>
  )
}

const COLUMNS: Record<number, string> = { 1: 'lg:grid-cols-4', 2: 'lg:grid-cols-4', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-6' }

/** One indicator on stage, drawn over the painting, and the rest of its group waiting below. */
export function Stage({ data, indicators, live, open }: { data: Snapshot; indicators: Indicator[]; live: boolean; open: (indicator: Indicator) => void }) {
  const [id, setId] = useState(indicators[0]?.id)
  const current = indicators.find((i) => i.id === id) ?? indicators[0]
  if (!current) return <p className="on-art mt-auto">No data right now.</p>
  const drawn = (current.series?.length ?? 0) > 1

  return (
    <Discover live={live} className="flex flex-1 flex-col gap-6 pt-6 lg:gap-8">
      <div className="grid flex-1 gap-6 lg:grid-cols-[minmax(20rem,1fr)_2fr] lg:gap-10">
        <div className="on-art self-end lg:self-center" aria-live="polite">
          <h2 className="text-lg leading-snug font-medium text-balance sm:text-xl">{current.label}</h2>
          <p className="mt-1 text-[clamp(3.25rem,6.6vw,6.5rem)] leading-none font-semibold tracking-[-.05em] whitespace-nowrap tabular-nums">
            <Count value={current.value} format={(v) => number(v, current.decimals)} delay={0.15} />
            <span className="text-[.3em] font-normal tracking-normal">{unitText(current.unit)}</span>
          </p>
          <div className="mt-3 text-sm leading-relaxed">
            {[changeText(current), current.note].map((text) => text && <p key={text}>{text}</p>)}
            <Credit data={data} id={current.source} when={current.asOf} />
          </div>
          {drawn && <GlassButton className="mt-4" icon={<History />} iconPosition="start" onClick={() => open(current)}>History</GlassButton>}
        </div>
        <div className={`relative min-h-[22dvh] lg:min-h-28 ${drawn ? '' : 'max-lg:hidden'}`}>
          {/* Remounts only when the shapes cannot bend into each other. */}
          {drawn && <Drawn key={current.series!.length} indicator={current} />}
        </div>
      </div>

      {indicators.length > 1 && (
        <ul className={`grid grid-cols-2 gap-3 ${COLUMNS[indicators.length] ?? 'lg:grid-cols-6'}`}>
          {indicators.map((i) => {
            const on = i === current
            return (
              <li key={i.id} data-drop className="min-w-0">
                <GlassCard adaptive={false} live={live} tintColor={on ? '#ffffff38' : '#0b101a73'} className="flex h-full flex-col rounded-[24px] p-4 text-white transition-transform duration-300 hover:-translate-y-1">
                  <h3 className="text-sm leading-snug font-medium">
                    <button type="button" aria-pressed={on} onClick={() => setId(i.id)} className="on-art text-left after:absolute after:inset-0 after:rounded-[24px]">{i.label.replace(' per US dollar', '').replace(', selling price', '')}</button>
                  </h3>
                  <p className="on-art mt-auto truncate pt-2 text-xl leading-tight font-semibold tracking-tight tabular-nums xl:text-2xl">
                    <Count value={i.value} format={(v) => number(v, i.decimals)} delay={0.3} />
                    <span className="text-xs font-normal tracking-normal">{unitText(i.unit)}</span>
                  </p>
                  {(i.series?.length ?? 0) > 1 && <LineChart indicator={i} interactive={false} className="mt-2 h-7 short:hidden" />}
                </GlassCard>
              </li>
            )
          })}
        </ul>
      )}
    </Discover>
  )
}
