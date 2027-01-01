import { useEffect, useMemo, useState } from 'react'
import { ChartLine, Coins, Globe, List as ListIcon, Rocket, Sun, Users } from 'lucide-react'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { GlassSearch, type GlassSearchLayer } from '@/components/liquid-glass/glass-search'
import { GlassTabBar, GlassTabBarPanel } from '@/components/liquid-glass/glass-tab-bar'
import { LineChart } from './charts'
import { artOf, open, update } from './feed'
import { changeText, date, time, isWeb, number, SECTIONS, sectionOf, withUnit, type Indicator, type Section, type Snapshot } from './data'
import { Money, People, Planet, Space } from './sections'
import { Today } from './Today'

const VIEWS = { today: Today, money: Money, people: People, planet: Planet, space: Space }
const ITEMS = [
  { value: 'today', label: 'Today', icon: <Sun /> },
  { value: 'money', label: 'Money', icon: <Coins /> },
  { value: 'people', label: 'People', icon: <Users /> },
  { value: 'planet', label: 'Planet', icon: <Globe /> },
  { value: 'space', label: 'Space', icon: <Rocket /> },
]
// Every section has its own light. The accents are light enough to read on all of the scenes.
const SCENES: Record<Section, { accent: string; background: string }> = {
  today: { accent: '#ffffff', background: 'linear-gradient(#0d1118, #0d1118)' },
  money: { accent: '#7fe3b0', background: 'radial-gradient(70rem circle at 85% 0%, #0e6b52, transparent), radial-gradient(60rem circle at 0% 90%, #5c5a14, transparent), linear-gradient(#052522, #052522)' },
  people: { accent: '#ffb0a3', background: 'radial-gradient(70rem circle at 10% 0%, #8a2a55, transparent), radial-gradient(60rem circle at 100% 80%, #7a3a1c, transparent), linear-gradient(#2a0f2b, #2a0f2b)' },
  planet: { accent: '#7fdcec', background: 'radial-gradient(70rem circle at 90% 10%, #0b6a86, transparent), radial-gradient(60rem circle at 0% 100%, #1b6a4a, transparent), linear-gradient(#04222f, #04222f)' },
  space: { accent: '#c4b5ff', background: 'radial-gradient(60rem circle at 80% 100%, #43308f, transparent), radial-gradient(40rem circle at 10% 20%, #1c2a6b, transparent), linear-gradient(#090a1f, #090a1f)' },
}

const fromHash = (): Section => SECTIONS.find((s) => s === location.hash.slice(1)) ?? 'today'

function Detail({ indicator, onClose }: { indicator: Indicator | null; onClose: () => void }) {
  // Keeps the last indicator on the pane while it plays its way out.
  const [shown, setShown] = useState(indicator)
  if (indicator && indicator !== shown) setShown(indicator)
  const series = shown?.series ?? []
  const values = series.map((p) => p[1])
  return (
    <GlassDialog open={indicator !== null} onOpenChange={(open: boolean) => { if (!open) onClose() }}>
      <GlassDialogContent initialFocus="#close-detail" dim={0.55} tint={0.86} className="w-[min(44rem,calc(100%-1.5rem))]">
        <GlassDialogTitle>{shown?.label}</GlassDialogTitle>
        <GlassDialogDescription>{shown && `${withUnit(shown.value, shown)}. ${changeText(shown) ?? `Latest: ${date(shown.asOf)}`}`}</GlassDialogDescription>
        {shown && series.length > 1 && (
          <div tabIndex={0} role="region" aria-label="History" className="min-h-0 overflow-y-auto px-1 pt-10">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs tabular-nums">
              <div className="flex flex-col justify-between text-right"><span>{number(Math.max(...values), shown.decimals)}</span><span>{number(Math.min(...values), shown.decimals)}</span></div>
              <LineChart key={shown.id} indicator={shown} className="h-52" />
              <div className="col-start-2 flex justify-between"><span>{date(series[0][0])}</span><span>{date(series.at(-1)![0])}</span></div>
            </div>
            <table className="mt-6 w-full text-sm tabular-nums">
              <thead><tr><th scope="col" className="py-1.5 text-left">Date</th><th scope="col" className="text-right">Value</th></tr></thead>
              <tbody>{series.toReversed().map(([d, v]) => <tr key={d} className="border-t border-white/15"><td className="py-1.5">{date(d)}</td><td className="text-right">{withUnit(v, shown)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        <GlassDialogFooter><GlassDialogClose id="close-detail">Close</GlassDialogClose></GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}

export function App() {
  const [data, setData] = useState<Snapshot | null>(null)
  const [failed, setFailed] = useState(false)
  const [section, setSection] = useState(fromHash)
  const [detail, setDetail] = useState<Indicator | null>(null)

  useEffect(() => {
    let current: Snapshot | null = null
    let busy = false
    const show = (next: Snapshot) => { current = next; setData({ ...next, art: artOf(new Date()) }) }
    const load = async () => {
      if (busy) return
      busy = true
      try {
        if (!current) show(await open())
        show(await update(current!, show))
      } catch (error) { console.error(error); setFailed(true) } finally { busy = false }
    }
    load()
    // An open page keeps up by itself: every minute it asks the sources whose time has come.
    const tick = () => { if (!document.hidden) load() }
    const timer = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    const sync = () => { setSection(fromHash()); scrollTo(0, 0) }
    addEventListener('hashchange', sync)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); removeEventListener('hashchange', sync) }
  }, [])

  const go = (next: string) => {
    if (next === section) return
    history.pushState(null, '', `#${next}`)
    setSection(next as Section)
    scrollTo(0, 0)
  }
  useEffect(() => {
    const back = () => setSection(fromHash())
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [])

  // Fetches the other paintings once the first is on screen, so changing section does not wait.
  const paintings = Object.values(data?.art ?? {}).flatMap((art) => art ?? []).map((art) => `${art.small} ${art.large}`).join()
  useEffect(() => {
    const id = setTimeout(() => {
      for (const pair of paintings.split(',').filter(Boolean)) {
        const [small, large] = pair.split(' ')
        const image = new Image()
        image.sizes = '(orientation: portrait) 180vh, 115vw'
        image.srcset = `${small} 1400w, ${large} 2560w`
      }
    }, 4000)
    return () => clearTimeout(id)
  }, [paintings])

  const layers = useMemo<GlassSearchLayer[]>(() => data ? [
    { value: 'figures', label: 'Figures', icon: <ChartLine />, items: data.indicators.map((i) => ({ value: i.id, label: i.label, description: withUnit(i.value, i), keywords: [i.category] })) },
    { value: 'lists', label: 'Lists', icon: <ListIcon />, items: data.lists.map((l) => ({ value: l.id, label: l.title, keywords: [l.category, ...l.items.map((i) => i.title)] })) },
  ] : [], [data])

  if (!data) {
    return <p role="status" className="grid min-h-dvh place-items-center p-8 text-center">{failed ? 'The data could not be loaded. Check your connection, then reload this page.' : 'Loading the latest data…'}</p>
  }

  const providers = [...new Map(data.sources.map((s) => [s.name, s])).values()].filter((s) => isWeb(s.home))
  return (
    <div className="relative isolate" style={{ '--accent': SCENES[section].accent, '--tab-bar-accent': SCENES[section].accent } as React.CSSProperties}>
      {/* Not `fixed`: the glass paints fixed elements last, so they would hide what is behind it. */}
      {SECTIONS.map((s) => <div key={s} aria-hidden className="scene absolute inset-0 -z-10" style={{ background: SCENES[s].background, opacity: s === section ? 1 : 0 }}
        // Resting glass keeps its last picture of the page; a resize makes it look again.
        onTransitionEnd={() => dispatchEvent(new Event('resize'))} />)}

      <header className="chrome absolute inset-x-0 top-0 z-10 flex justify-end px-4 pt-5 sm:px-10">
        <GlassSearch
          label="Search indicators"
          placeholder="Search indicators"
          layers={layers}
          className="w-full sm:w-80"
          onAction={(item, layer) => {
            const found = layer.value === 'figures' ? data.indicators.find((i) => i.id === item.value) : data.lists.find((l) => l.id === item.value)
            if (!found) return
            go(sectionOf(found.category))
            if ('series' in found && found.series) setDetail(found)
          }}
        />
      </header>

      <main>
        <GlassTabBar aria-label="Sections" items={ITEMS} value={section} onValueChange={go} className="chrome fixed inset-x-0 bottom-5 z-20 mx-auto" style={{ width: 'min(28rem, calc(100% - 1.5rem))' }}>
          {SECTIONS.map((s) => {
            const View = VIEWS[s]
            return <GlassTabBarPanel key={s} value={s}>{s === section && <View data={data} open={setDetail} />}</GlassTabBarPanel>
          })}
        </GlassTabBar>
      </main>

      <footer className="chrome mx-auto max-w-7xl px-4 pt-10 pb-36 text-sm sm:px-10">
        <h2 className="text-lg font-semibold">Sources</h2>
        <p className="muted mt-1 max-w-[60ch]">Updated {date(data.generatedAt)}, {time(data.generatedAt)}. Every figure comes from a free, publicly accessible source. Check each source's terms before reusing its data.</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5">
          {providers.map((s) => <li key={s.id}><a href={s.home} target="_blank" rel="noopener noreferrer" className="underline decoration-white/30 underline-offset-4 hover:decoration-white">{s.name}</a></li>)}
        </ul>
      </footer>

      <Detail indicator={detail && (data.indicators.find((i) => i.id === detail.id) ?? detail)} onClose={() => setDetail(null)} />
    </div>
  )
}
