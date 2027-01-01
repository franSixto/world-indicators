import type { ReactNode } from 'react'
import { GlassCard } from '@/components/liquid-glass'
import { LineChart } from './charts'
import { changeText, number, signed, time, type Indicator, type Section, type Snapshot } from './data'
import { colour } from './Hero'
import { Count, Discover, Letters } from './motion'
import { Scene } from './Scene'
import { countdown, listOf, nextLaunch, pick, useNow, type Props } from './sections'

/** A glance at one section; the whole widget opens it. */
function Widget({ to, title, live, children }: { to: Section; title: string; live: boolean; children: ReactNode }) {
  return (
    <div data-drop className="min-w-0">
      <GlassCard adaptive={false} live={live} tintColor="#0b101a66" className="flex h-full flex-col rounded-[26px] p-4 text-white transition-transform duration-300 hover:scale-[1.015] sm:p-5">
        <h2 className="text-sm font-medium">
          <a href={`#${to}`} className="after:absolute after:inset-0 after:rounded-[26px]">{title}</a>
        </h2>
        {children}
      </GlassCard>
    </div>
  )
}

const Big = ({ children }: { children: ReactNode }) => <p className="mt-1 truncate text-2xl leading-tight font-semibold tracking-tight tabular-nums sm:text-[2rem]">{children}</p>

function Rows({ rows }: { rows: [name: string, value: string][] }) {
  return (
    <ul className="mt-auto grid gap-1.5 pt-3 text-sm">
      {rows.map(([name, value]) => (
        <li key={name} className="flex justify-between gap-3"><span className="min-w-0 truncate">{name}</span><span className="shrink-0 font-medium tabular-nums">{value}</span></li>
      ))}
    </ul>
  )
}

function MoneyFace({ btc, others }: { btc: Indicator; others: Indicator[] }) {
  return (
    <>
      <Big>$<Count value={btc.value} format={(v) => number(v, 0)} delay={0.3} /></Big>
      <p className="truncate text-xs">Bitcoin, {changeText(btc)?.replace(/ since.*/, '')} this week</p>
      <LineChart indicator={btc} interactive={false} className="mt-3 h-9 max-sm:hidden short:h-5" />
      <Rows rows={others.map((i) => [i.unit === 'EUR' ? 'EUR per USD' : i.label, `${number(i.value, i.decimals)}`])} />
    </>
  )
}

function ClimateFace({ years, co2 }: { years: [number, number][]; co2?: Indicator }) {
  const limit = Math.max(...years.map(([, v]) => Math.abs(v)))
  const bands = years.map(([, v], i) => `${colour(v, limit)} ${(i / years.length) * 100}% ${((i + 1) / years.length) * 100}%`)
  const [year, value] = years.at(-1)!
  return (
    <>
      <Big><Count value={value} format={(v) => signed(v)} delay={0.3} /> °C</Big>
      <p className="truncate text-xs">{year} vs 1951–1980 average</p>
      <div role="img" aria-label={`Global temperature by year, ${years[0][0]} to ${year}, from blue to red`} className="draw mt-3 h-9 rounded-lg short:h-5" style={{ background: `linear-gradient(90deg, ${bands})` }} />
      {co2 && <Rows rows={[['CO₂', `${number(co2.value, 1)} ppm`]]} />}
    </>
  )
}

function LaunchFace({ data }: { data: Snapshot }) {
  const now = useNow()
  const launch = nextLaunch(data, now)
  if (!launch) return <p className="mt-2 text-sm">No launch scheduled.</p>
  const { days, hours, minutes, seconds } = countdown(Date.parse(launch.time!) - now)
  const two = (n: number) => String(n).padStart(2, '0')
  return (
    <>
      <Big>{days ? `${days}d ` : ''}{two(hours)}:{two(minutes)}:{two(seconds)}</Big>
      <p className="mt-0.5 line-clamp-2 text-xs">{launch.title}</p>
      <p className="mt-auto truncate pt-3 text-sm">{launch.detail}</p>
    </>
  )
}

function QuakeFace({ count, data }: { count: Indicator; data: Snapshot }) {
  const top = listOf(data, 'quake-list')?.items[0]
  return (
    <>
      <Big><Count value={count.value} format={(v) => number(v, 0)} delay={0.3} /></Big>
      <p className="truncate text-xs">4.5 or more, last 24 h</p>
      {top && <p className="mt-auto line-clamp-2 pt-3 text-sm">Strongest: {top.title}</p>}
    </>
  )
}

export function Today({ data }: Props) {
  const [btc, co2, quakes] = ['bitcoin', 'co2', 'quakes'].map((id) => pick(data, id)[0])
  const reads = listOf(data, 'wiki-top')?.items.slice(0, 4) ?? []
  const cities = listOf(data, 'city-weather')?.items ?? []
  const shown = ['Buenos Aires', 'Madrid', 'New York', 'Tokyo'].flatMap((name) => cities.find((c) => c.title === name) ?? [])
  const today = new Date()

  return (
    <Scene art={data.art?.today}>{(live) => (
      <Discover live={live} className="grid flex-1 grid-cols-2 gap-3 lg:grid-cols-4 lg:grid-rows-[minmax(0,1fr)_auto]">
        <div className="on-art col-span-2 flex min-h-[34dvh] flex-col lg:col-span-3 lg:min-h-0">
          <p className="text-base font-medium sm:text-lg">World indicators <span className="font-normal">updated {time(data.generatedAt)}</span></p>
          <h1 className="mt-1 text-[clamp(3rem,8.5vw,7rem)] leading-[.9] font-semibold tracking-[-.05em]">
            <Letters text={today.toLocaleDateString('en-GB', { weekday: 'long' })} />
            <span className="mt-2 block text-[.42em] leading-tight font-normal tracking-[-.03em]">{today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</span>
          </h1>
        </div>

          <div className="col-span-2 grid grid-cols-2 gap-3 max-lg:order-last lg:col-span-1 lg:grid-cols-1 lg:content-end short:[&_li:nth-child(4)]:hidden">
            {shown.length > 0 && <Widget to="planet" title="Around the world" live={live}><Rows rows={shown.map((c) => [c.title, c.value!])} /></Widget>}
            {reads.length > 0 && (
              <Widget to="people" title="Most read on Wikipedia" live={live}>
                <ol className="mt-auto grid gap-1.5 pt-3 text-sm">{reads.map((r) => <li key={r.title} className="truncate">{r.title}</li>)}</ol>
              </Widget>
            )}
          </div>
          {btc && <Widget to="money" title="Money" live={live}><MoneyFace btc={btc} others={pick(data, 'usd-eur')} /></Widget>}
          {data.stripes && <Widget to="planet" title="Climate" live={live}><ClimateFace years={data.stripes.years} co2={co2} /></Widget>}
          <Widget to="space" title="Next rocket launch" live={live}><LaunchFace data={data} /></Widget>
          {quakes && <Widget to="planet" title="Earthquakes today" live={live}><QuakeFace count={quakes} data={data} /></Widget>}
      </Discover>
    )}</Scene>
  )
}
