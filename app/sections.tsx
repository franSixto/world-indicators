import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GlassCard, GlassTabs } from '@/components/liquid-glass'
import { GlassCounter } from '@/components/liquid-glass/glass-counter'
import { Credit, DotScale, Quakes, RankBars, Title } from './charts'
import { date, reducedMotion, type Art, type Indicator, type List, type Snapshot } from './data'
import { Hero } from './Hero'
import { Discover, gsap, Letters } from './motion'
import { Scene } from './Scene'
import { Stage } from './Stage'

export type Props = { data: Snapshot; open: (indicator: Indicator) => void }

export const pick = (data: Snapshot, ...ids: string[]) => ids.flatMap((id) => data.indicators.find((i) => i.id === id) ?? [])
export const listOf = (data: Snapshot, id: string) => data.lists.find((l) => l.id === id)

type Chapter = { name: string; view: (live: boolean) => ReactNode }

/** A section: its painting, its name, and chapters that take turns on the same screen. */
function Chapters({ title, art, chapters }: { title: string; art?: Art | null; chapters: Chapter[] }) {
  const [tab, setTab] = useState(0)
  const [shown, setShown] = useState(0)
  const content = useRef<HTMLDivElement>(null)

  // The chapter leaves before the next one arrives; the camera is already on its way.
  useEffect(() => {
    if (tab === shown) return
    if (reducedMotion()) return setShown(tab)
    const tween = gsap.to(content.current, { autoAlpha: 0, y: -18, duration: 0.18, ease: 'power2.in', onComplete: () => setShown(tab) })
    return () => { tween.kill(); gsap.set(content.current, { clearProps: 'all' }) }
  }, [tab, shown])

  return (
    <Scene art={art} focus={tab + 1}>{(live) => (
      <>
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <h1 className="on-art text-[clamp(3rem,7vw,6rem)] leading-[.9] font-semibold tracking-[-.05em]"><Letters text={title} /></h1>
          {/* The highlight must be opaque: the moving lens takes its colour without the alpha. */}
          <GlassTabs aria-label={`${title} chapters`} value={String(tab)} onValueChange={(value: string) => setTab(Number(value))} options={chapters.map((c, i) => ({ value: String(i), label: c.name }))}
            highlightClassName="bg-[#434954]" className="bg-black/40 [&_button]:!text-white max-sm:w-full max-sm:gap-0 max-sm:[&_button]:flex-1 max-sm:[&_button]:!px-0" />
        </div>
        <div ref={content} key={shown} className="flex flex-1 flex-col">{chapters[shown].view(live)}</div>
      </>
    )}</Scene>
  )
}

function Panel({ data, list, title, live, className = '', children }: { data: Snapshot; list?: List; title?: string; live: boolean; className?: string; children?: ReactNode }) {
  if (!list) return null
  return (
    <section data-drop className={`min-w-0 ${className}`}>
      <GlassCard adaptive={false} live={live} tintColor="#0b101aa6" className="flex h-full flex-col rounded-[28px] p-5 text-white sm:p-6 short:p-4">
        <h2 className="mb-4 text-lg short:mb-2 font-semibold tracking-tight">{(title ?? list.title).replace(/\d{4}-\d{2}-\d{2}/, date)}</h2>
        {list.items.length ? children ?? <Rows list={list} /> : <p>Nothing to report right now.</p>}
        <div className="mt-auto pt-4 short:pt-2"><Credit data={data} id={list.source} /></div>
      </GlassCard>
    </section>
  )
}

function Rows({ list, columns = 'sm:grid-cols-2' }: { list: List; columns?: string }) {
  return (
    <ul className={`grid gap-x-10 gap-y-3 ${columns}`}>
      {list.items.map((item) => {
        const when = item.time ?? item.date
        const meta = [item.value, item.detail, when && date(when)].filter(Boolean).join(', ')
        return <li key={`${item.title}${item.detail}${when}`} data-row className="text-sm leading-snug break-words"><span className="line-clamp-2 font-medium"><Title item={item} /></span>{meta && <span className="muted block text-xs leading-relaxed">{meta}</span>}</li>
      })}
    </ul>
  )
}

/** Panels rest at the bottom, so the painting keeps the sky. */
const Shelf = ({ live, className = '', children }: { live: boolean; className?: string; children: ReactNode }) => (
  <Discover live={live} className={`mt-auto grid gap-3 pt-[24dvh] lg:pt-6 ${className}`}>{children}</Discover>
)

export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

export function nextLaunch(data: Snapshot, now: number) {
  return listOf(data, 'launches')?.items.find((l) => Date.parse(l.time!) > now)
}
export function countdown(ms: number) {
  const s = Math.floor(ms / 1000)
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 }
}

export function Money({ data, open }: Props) {
  const stage = (name: string, ...ids: string[]): Chapter => ({ name, view: (live) => <Stage indicators={pick(data, ...ids)} {...{ data, live, open }} /> })
  return (
    <Chapters title="Money" art={data.art?.money} chapters={[
      stage('Currencies', 'usd-eur', 'usd-gbp', 'usd-jpy', 'usd-cny', 'usd-brl', 'usd-mxn'),
      stage('Crypto', 'bitcoin', 'ethereum', 'solana', 'fear-greed'),
      stage('Economy', 'inflation', 'gdp', 'unemployment', 'ecb-rate', 'us-debt'),
      stage('Argentina', 'ar-risk', 'ar-inflation', 'ars-oficial', 'ars-blue', 'ars-bolsa', 'ars-contadoconliqui'),
    ]} />
  )
}

export function People({ data, open }: Props) {
  const [wiki, tech, holidays] = ['wiki-top', 'tech-news', 'holidays'].map((id) => listOf(data, id))
  const wide = 'lg:w-3/4 lg:max-w-5xl'
  return (
    <Chapters title="People" art={data.art?.people} chapters={[
      { name: 'Reading', view: (live) => <Shelf live={live} className={wide}><Panel data={data} list={wiki} live={live}>{wiki && <RankBars items={wiki.items} />}</Panel></Shelf> },
      { name: 'Technology', view: (live) => <Shelf live={live} className={wide}><Panel data={data} list={tech} live={live} /></Shelf> },
      { name: 'Holidays', view: (live) => <Shelf live={live} className={wide}><Panel data={data} list={holidays} live={live} /></Shelf> },
      { name: 'Living', view: (live) => <Stage indicators={pick(data, 'population', 'life', 'poverty', 'internet')} {...{ data, live, open }} /> },
    ]} />
  )
}

export function Planet({ data, open }: Props) {
  const [weather, air, quakes, events] = ['city-weather', 'city-air', 'quake-list', 'natural-events'].map((id) => listOf(data, id))
  return (
    <Chapters title="Planet" art={data.art?.planet} chapters={[
      { name: 'Earth', view: (live) => (
        <Shelf live={live} className="lg:grid-cols-[3fr_2fr]">
          <Panel data={data} list={quakes} live={live}>{quakes && <Quakes items={quakes.items} />}</Panel>
          <Panel data={data} list={events} live={live}>{events && <Rows list={events} columns="" />}</Panel>
        </Shelf>
      ) },
      { name: 'Cities', view: (live) => (
        <Shelf live={live} className="lg:grid-cols-2">
          <Panel data={data} list={weather} live={live}>{weather && <DotScale items={weather.items} />}</Panel>
          <Panel data={data} list={air} title="Air quality index (US scale, lower is better)" live={live}>{air && <DotScale items={air.items} />}</Panel>
        </Shelf>
      ) },
      { name: 'Climate', view: (live) => <Stage indicators={pick(data, 'co2', 'temp-anomaly')} {...{ data, live, open }} /> },
      ...(data.stripes ? [{ name: 'Warming', view: () => <Hero years={data.stripes!.years} /> }] : []),
    ]} />
  )
}

function Launch({ data }: { data: Snapshot }) {
  const now = useNow()
  const launch = nextLaunch(data, now)
  if (!launch) return null
  const time = countdown(Date.parse(launch.time!) - now)
  return (
    <section data-drop className="on-art mt-auto">
      <h2 className="text-lg font-medium sm:text-xl">{launch.title} lifts off in</h2>
      <div role="timer" className="mt-3 grid grid-cols-4 gap-3 sm:flex sm:gap-12">
        {Object.entries(time).map(([unit, value]) => (
          <div key={unit}>
            <p className="text-5xl leading-none font-semibold tracking-tight tabular-nums sm:text-8xl lg:text-9xl short:text-6xl"><GlassCounter value={value} format={{ minimumIntegerDigits: 2 }} /></p>
            <p className="mt-2 text-sm">{unit}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm">{launch.detail}, {date(launch.time!)} your time</p>
    </section>
  )
}

export function Space({ data, open }: Props) {
  const [launches, news] = ['launches', 'space-news'].map((id) => listOf(data, id))
  return (
    <Chapters title="Space" art={data.art?.space} chapters={[
      { name: 'Launches', view: (live) => (
        <Discover live={live} className="mt-auto flex flex-1 flex-col gap-8 pt-6 short:gap-4 short:pt-2">
          <Launch data={data} />
          <Panel data={data} list={launches} live={live}>{launches && <Rows list={launches} columns="sm:grid-cols-2 lg:grid-cols-3" />}</Panel>
        </Discover>
      ) },
      { name: 'Solar storms', view: (live) => <Stage indicators={pick(data, 'kp')} {...{ data, live, open }} /> },
      { name: 'Headlines', view: (live) => <Shelf live={live} className="lg:w-3/4 lg:max-w-5xl"><Panel data={data} list={news} live={live} /></Shelf> },
    ]} />
  )
}
