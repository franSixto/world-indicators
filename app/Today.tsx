import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Download, Eye, EyeOff } from 'lucide-react'
import { GlassButton, GlassCard } from '@/components/liquid-glass'
import { LineChart } from './charts'
import { changeText, number, signed, time, type Indicator, type Section, type Snapshot } from './data'
import { colour } from './Hero'
import { countdown, listOf, nextLaunch, pick, useNow, type Props } from './sections'

/** A glance at one section; the whole widget opens it. */
function Widget({ to, title, index, live, className = '', children }: { to: Section; title: string; index: number; live: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`arrive min-w-0 ${className}`} style={{ '--i': index } as CSSProperties}>
      <GlassCard live={live} tintColor="#0b101a66" className="flex h-full flex-col rounded-[26px] p-4 text-white transition-transform duration-300 hover:scale-[1.015] sm:p-5">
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
      <Big>${number(btc.value, 0)}</Big>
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
      <Big>{signed(value)} °C</Big>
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
      <Big>{count.value}</Big>
      <p className="truncate text-xs">4.5 or more, last 24 h</p>
      {top && <p className="mt-auto line-clamp-2 pt-3 text-sm">Strongest: {top.title}</p>}
    </>
  )
}

export function Today({ data }: Props) {
  const { art } = data
  const [bare, setBare] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [settled, setSettled] = useState(false)
  // The widgets repaint what is behind them only while the painting is coming into place.
  useEffect(() => {
    if (!loaded && art) return
    const id = setTimeout(() => setSettled(true), 3200)
    return () => clearTimeout(id)
  }, [loaded, art])

  const [btc, co2, quakes] = ['bitcoin', 'co2', 'quakes'].map((id) => pick(data, id)[0])
  const reads = listOf(data, 'wiki-top')?.items.slice(0, 4) ?? []
  const cities = listOf(data, 'city-weather')?.items ?? []
  const shown = ['Buenos Aires', 'Madrid', 'New York', 'Tokyo'].flatMap((name) => cities.find((c) => c.title === name) ?? [])
  const live = !settled
  const today = new Date()

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden px-4 pt-24 pb-28 sm:px-10 lg:pt-20 short:pb-24">
      {art && (
        <img
          src={art.large}
          srcSet={`${art.small} 1400w, ${art.large} 2560w`}
          sizes="(orientation: portrait) 180vh, 100vw"
          alt={`${art.title}, painting by ${art.artist}`}
          onLoad={() => setLoaded(true)}
          className={`absolute inset-x-0 top-0 -z-20 h-dvh w-full object-cover lg:h-full ${loaded ? 'reveal' : 'opacity-0'}`}
        />
      )}
      {/* Keeps the date and the caption readable on bright paintings. */}
      <div aria-hidden className={`absolute inset-x-0 top-0 -z-10 h-dvh transition-opacity duration-700 lg:h-full ${bare ? 'opacity-0' : ''}`} style={{ background: 'linear-gradient(180deg, rgba(5,8,16,.5), rgba(5,8,16,0) 38%, rgba(5,8,16,0) 60%, rgba(5,8,16,.45))' }} />
      {/* On a phone the page is longer than the painting, which melts into the page. */}
      <div aria-hidden className="absolute inset-x-0 top-[60dvh] -z-10 h-[calc(40dvh+1px)] lg:hidden" style={{ background: 'linear-gradient(180deg, rgba(13,17,24,0), rgba(13,17,24,1))' }} />

      <div className="grid flex-1 grid-cols-2 gap-3 lg:grid-cols-4 lg:grid-rows-[minmax(0,1fr)_auto]">
        <div className={`on-art col-span-2 flex min-h-[34dvh] flex-col transition-opacity duration-500 lg:col-span-3 lg:min-h-0 ${bare ? 'pointer-events-none opacity-0' : ''}`}>
          <p className="text-base font-medium sm:text-lg">World indicators <span className="font-normal">updated {time(data.generatedAt)}</span></p>
          <h1 className="mt-1 text-[clamp(3rem,8.5vw,7rem)] leading-[.9] font-semibold tracking-[-.05em]">
            {today.toLocaleDateString('en-GB', { weekday: 'long' })}
            <span className="mt-2 block text-[.42em] leading-tight font-normal tracking-[-.03em]">{today.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</span>
          </h1>
        </div>

        <div inert={bare} className={`contents ${bare ? '[&>*]:opacity-0' : ''} [&>*]:transition-opacity [&>*]:duration-500`}>
          <div className="col-span-2 grid grid-cols-2 gap-3 max-lg:order-last lg:col-span-1 lg:grid-cols-1 lg:content-end short:[&_li:nth-child(4)]:hidden">
            {shown.length > 0 && <Widget to="planet" title="Around the world" index={4} live={live}><Rows rows={shown.map((c) => [c.title, c.value!])} /></Widget>}
            {reads.length > 0 && (
              <Widget to="people" title="Most read on Wikipedia" index={5} live={live}>
                <ol className="mt-auto grid gap-1.5 pt-3 text-sm">{reads.map((r) => <li key={r.title} className="truncate">{r.title}</li>)}</ol>
              </Widget>
            )}
          </div>
          {btc && <Widget to="money" title="Money" index={0} live={live}><MoneyFace btc={btc} others={pick(data, 'usd-eur')} /></Widget>}
          {data.stripes && <Widget to="planet" title="Climate" index={1} live={live}><ClimateFace years={data.stripes.years} co2={co2} /></Widget>}
          <Widget to="space" title="Next rocket launch" index={2} live={live}><LaunchFace data={data} /></Widget>
          {quakes && <Widget to="planet" title="Earthquakes today" index={3} live={live}><QuakeFace count={quakes} data={data} /></Widget>}
        </div>
      </div>

      {art && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 lg:pointer-events-none lg:absolute lg:inset-x-10 lg:bottom-6 lg:mt-0 lg:min-h-13 lg:[&>*]:pointer-events-auto">
          <p className="on-art text-sm leading-snug lg:max-w-[calc(50vw-17.5rem)]">
            <a href={art.url} target="_blank" rel="noopener noreferrer" className="font-medium underline decoration-white/50 underline-offset-4 hover:decoration-white">{art.title}</a>
            <span className="block text-xs">{art.artist}, {art.year}. Cleveland Museum of Art, CC0.</span>
          </p>
          <div className="flex gap-2">
            <GlassButton icon={bare ? <EyeOff /> : <Eye />} iconPosition="start" onClick={() => setBare(!bare)}>{bare ? 'Show widgets' : 'View painting'}</GlassButton>
            <GlassButton asChild><a href={art.large} download={`${art.title}.webp`} aria-label="Download painting as wallpaper"><Download /></a></GlassButton>
          </div>
        </div>
      )}
    </div>
  )
}
