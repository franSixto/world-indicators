import { useEffect, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { GlassTabs } from '@/components/liquid-glass'
import { GlassCounter } from '@/components/liquid-glass/glass-counter'
import { DotScale, LineChart, Quakes, RankBars, Title } from './charts'
import { changeText, date, number, unitText, type Indicator, type List, type Snapshot, type Source } from './data'
import { Hero } from './Hero'

export type Props = { data: Snapshot; open: (indicator: Indicator) => void }

export const pick = (data: Snapshot, ...ids: string[]) => ids.flatMap((id) => data.indicators.find((i) => i.id === id) ?? [])
export const listOf = (data: Snapshot, id: string) => data.lists.find((l) => l.id === id)
const sourceOf = (data: Snapshot, id: string) => data.sources.find((s) => s.id === id)!

function Credit({ source, when }: { source: Source; when?: string }) {
  return (
    <p className="muted text-xs leading-relaxed">
      {when && `${date(when)}, `}
      <a href={source.home} target="_blank" rel="noopener noreferrer" className="relative underline decoration-white/30 underline-offset-2 hover:decoration-white">{source.name}</a>
      {source.status === 'stale' && source.fetchedAt && <span className="block text-amber-200">Source unavailable. Showing data saved {date(source.fetchedAt)}.</span>}
    </p>
  )
}

const glow = (event: PointerEvent<HTMLElement>) => {
  const box = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--x', `${event.clientX - box.left}px`)
  event.currentTarget.style.setProperty('--y', `${event.clientY - box.top}px`)
}

function Tile({ data, indicator, open, index }: { data: Snapshot; indicator: Indicator; open: Props['open']; index: number }) {
  const history = (indicator.series?.length ?? 0) > 1
  return (
    <article className={`panel flex flex-col p-5 ${history ? 'panel-press' : ''}`} style={{ '--i': index } as CSSProperties} onPointerMove={history ? glow : undefined}>
      <h3 className="text-sm leading-snug font-medium">
        {/* The button covers the panel; the source link sits above it. */}
        {history
          ? <button type="button" className="text-left after:absolute after:inset-0 after:rounded-[24px]" onClick={() => open(indicator)}>{indicator.label}<span className="sr-only">, show history</span></button>
          : indicator.label}
      </h3>
      <p className="mt-1 text-3xl font-semibold tracking-tight">{number(indicator.value, indicator.decimals)}<span className="muted text-sm font-normal tracking-normal">{unitText(indicator.unit)}</span></p>
      {history && <LineChart indicator={indicator} interactive={false} className="my-4 h-12" />}
      <div className="mt-auto pt-1">
        {[changeText(indicator), indicator.note].map((text) => text && <p key={text} className="text-xs leading-relaxed">{text}</p>)}
        <Credit source={sourceOf(data, indicator.source)} when={indicator.asOf} />
      </div>
    </article>
  )
}

function Tiles({ data, open, ids }: Props & { ids: string[] }) {
  return (
    <div className="grid content-start grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-3">
      {pick(data, ...ids).map((indicator, i) => <Tile key={indicator.id} {...{ data, indicator, open }} index={i} />)}
    </div>
  )
}

function Panel({ data, list, title, className = '', children }: { data: Snapshot; list?: List; title?: string; className?: string; children?: ReactNode }) {
  if (!list) return null
  return (
    <section className={`panel flex flex-col p-5 sm:p-7 ${className}`}>
      <h3 className="mb-5 text-xl font-semibold tracking-tight">{title ?? list.title}</h3>
      {list.items.length ? children ?? <Rows list={list} /> : <p className="muted">Nothing to report right now.</p>}
      <div className="mt-auto pt-5"><Credit source={sourceOf(data, list.source)} /></div>
    </section>
  )
}

function Rows({ list }: { list: List }) {
  return (
    <ul className="grid gap-4">
      {list.items.map((item) => {
        const when = item.time ?? item.date
        const meta = [item.value, item.detail, when && date(when)].filter(Boolean).join(', ')
        return <li key={`${item.title}${when}`} className="leading-snug break-words"><Title item={item} />{meta && <span className="muted block text-xs leading-relaxed">{meta}</span>}</li>
      })}
    </ul>
  )
}

function Page({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className={`mx-auto grid max-w-7xl gap-3 px-4 pb-12 sm:px-10 ${title ? 'pt-24 sm:pt-28' : 'pt-10'}`}>
      {title && <h1 className="mb-4 text-[clamp(2.75rem,8vw,6rem)] leading-none font-semibold tracking-[-.045em]">{title}</h1>}
      {children}
    </div>
  )
}
const Sub = ({ children }: { children: ReactNode }) => <h2 className="mt-8 mb-1 text-2xl font-semibold tracking-tight">{children}</h2>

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

function Currencies({ data }: { data: Snapshot }) {
  const all = data.indicators.filter((i) => i.id.startsWith('usd-') && i.series)
  const [code, setCode] = useState('EUR')
  const current = all.find((i) => i.unit === code) ?? all[0]
  if (!current) return null
  return (
    <section className="panel p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <h3 className="font-medium">One US dollar buys</h3>
          <p className="mt-2 text-5xl font-semibold tracking-tight tabular-nums sm:text-7xl">
            <GlassCounter follow locales="en-US" value={current.value} format={{ minimumFractionDigits: 3, maximumFractionDigits: 3 }} />
            <span className="muted ml-2 text-xl font-normal tracking-normal">{current.unit}</span>
          </p>
          <p className="mt-2 text-sm">{current.label.replace(' per US dollar', '')}, {changeText(current)}</p>
        </div>
        <GlassTabs aria-label="Currency" value={current.unit} onValueChange={setCode} options={all.map((i) => ({ value: i.unit, label: i.unit }))}
          highlightClassName="bg-white/25" className="bg-black/30 [&_button]:!text-white max-sm:w-full max-sm:gap-0 max-sm:[&_button]:flex-1 max-sm:[&_button]:!px-0" />
      </div>
      <LineChart indicator={current} className="mt-14 mb-5 h-52 sm:h-72" />
      <Credit source={sourceOf(data, current.source)} when={current.asOf} />
    </section>
  )
}

export function Money(props: Props) {
  return (
    <Page title="Money">
      <Currencies data={props.data} />
      <Sub>Crypto</Sub>
      <Tiles {...props} ids={['bitcoin', 'ethereum', 'solana', 'fear-greed']} />
      <Sub>Economy</Sub>
      <Tiles {...props} ids={['inflation', 'gdp', 'unemployment', 'ecb-rate', 'us-debt']} />
      <Sub>Argentina</Sub>
      <Tiles {...props} ids={['ars-oficial', 'ars-blue', 'ars-bolsa', 'ars-contadoconliqui', 'ar-inflation', 'ar-risk']} />
    </Page>
  )
}

export function People(props: Props) {
  const { data } = props
  const wiki = listOf(data, 'wiki-top')
  return (
    <Page title="People">
      <Panel data={data} list={wiki}>{wiki && <RankBars items={wiki.items} />}</Panel>
      <Sub>How we live</Sub>
      <Tiles {...props} ids={['population', 'life', 'poverty', 'internet']} />
      <Sub>What we talk about</Sub>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel data={data} list={listOf(data, 'tech-news')} />
        <Panel data={data} list={listOf(data, 'holidays')} />
      </div>
    </Page>
  )
}

export function Planet(props: Props) {
  const { data } = props
  const [weather, air, quakes] = ['city-weather', 'city-air', 'quake-list'].map((id) => listOf(data, id))
  return (
    <>
    {data.stripes && <Hero years={data.stripes.years} title="Planet" />}
    <Page title={data.stripes ? undefined : 'Planet'}>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel data={data} list={quakes}>{quakes && <Quakes items={quakes.items} />}</Panel>
        <Panel data={data} list={weather}>{weather && <DotScale items={weather.items} />}</Panel>
      </div>
      <Sub>Climate</Sub>
      <Tiles {...props} ids={['temp-anomaly', 'co2', 'renewables', 'quakes']} />
      <Sub>Air and events</Sub>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel data={data} list={air}>{air && <RankBars items={air.items} />}</Panel>
        <Panel data={data} list={listOf(data, 'natural-events')} />
      </div>
    </Page>
    </>
  )
}

function Launch({ data }: { data: Snapshot }) {
  const now = useNow()
  const launch = nextLaunch(data, now)
  if (!launch) return null
  const time = countdown(Date.parse(launch.time!) - now)
  return (
    <section className="py-6 sm:py-12">
      <h2 className="text-lg font-medium">{launch.title} lifts off in</h2>
      <div role="timer" className="mt-4 grid grid-cols-4 gap-3 sm:flex sm:gap-12">
        {Object.entries(time).map(([unit, value]) => (
          <div key={unit}>
            <p className="text-5xl leading-none font-semibold tracking-tight tabular-nums sm:text-8xl lg:text-9xl"><GlassCounter value={value} format={{ minimumIntegerDigits: 2 }} /></p>
            <p className="muted mt-2 text-sm">{unit}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-sm">{launch.detail}, {date(launch.time!)} your time</p>
    </section>
  )
}

export function Space(props: Props) {
  const { data } = props
  return (
    <Page title="Space">
      <Launch data={data} />
      <div className="grid gap-3 lg:grid-cols-3">
        <Tiles {...props} ids={['kp']} />
        <Panel data={data} list={listOf(data, 'launches')} />
        <Panel data={data} list={listOf(data, 'space-news')} />
      </div>
    </Page>
  )
}
