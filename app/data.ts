export type Point = [date: string, value: number]
export type Source = { id: string; name: string; home: string; status: 'ok' | 'stale' | 'error'; fetchedAt: string | null }
export type Indicator = {
  id: string; category: string; label: string; value: number; unit: string; decimals: number; asOf: string; source: string
  note?: string; series?: Point[]; change?: { value: number; unit: string; since: string }
}
export type Item = { title: string; n?: number; value?: string; detail?: string; time?: string; date?: string; url?: string }
export type List = { id: string; category: string; title: string; source: string; items: Item[] }
export type Art = { id: number; title: string; artist: string; year: string; url: string; large: string; small: string }
export type Snapshot = {
  art?: Partial<Record<Section, Art | null>>
  generatedAt: string; sources: Source[]; indicators: Indicator[]; lists: List[]
  stripes: { source: string; years: [year: number, anomaly: number][] } | null
}

export const SECTIONS = ['today', 'money', 'people', 'planet', 'space'] as const
export type Section = (typeof SECTIONS)[number]

const SECTION_OF: Record<string, Section> = {
  markets: 'money', economy: 'money', argentina: 'money', society: 'people', attention: 'people',
  planet: 'planet', cities: 'planet', space: 'space',
}
export const sectionOf = (category: string): Section => SECTION_OF[category] ?? 'today'

export const number = (n: number, decimals: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
export const unitText = (unit: string) => (unit === '%' ? '%' : unit && ` ${unit}`)
export const withUnit = (n: number, i: Pick<Indicator, 'unit' | 'decimals'>) => number(n, i.decimals) + unitText(i.unit)
export const signed = (n: number, decimals = 2) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(decimals)}`

/** Dates keep the precision of the source: a year, a month, a day or an instant. */
export function date(value: string) {
  if (/^\d{4}$/.test(value)) return value
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', options).format(new Date(value))
  if (/^\d{4}-\d{2}$/.test(value)) return format({ month: 'short', year: 'numeric', timeZone: 'UTC' })
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return format({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return format({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function changeText({ change }: Indicator) {
  if (!change) return null
  if (change.value === 0) return `No change since ${date(change.since)}`
  return `${change.value > 0 ? '▲' : '▼'} ${Math.abs(change.value)}${unitText(change.unit)} since ${date(change.since)}`
}

export const isWeb = (url?: string): url is string => /^https?:\/\//.test(url ?? '')
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
