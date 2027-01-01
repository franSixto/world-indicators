import { pickScenes } from '../src/collection.js'
import { clean, mergeSnapshots, refresh } from '../src/live.js'
import paintings from '../src/paintings.json'
import { SECTIONS, type Art, type Section, type Snapshot } from './data'

async function fetchJson(url: string, options?: RequestInit) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000), ...options })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

const read = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key)!) } catch { return null } }
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Private windows and full disks: it is asked again next time. */ } }
const kept = () => clean(read('snapshot'))
const failures = () => new Map(Object.entries(read('failures') ?? {}) as [string, number][])

/** The newest data at hand: what was published, and what this browser read on an earlier visit. */
export async function open(): Promise<Snapshot> {
  const before = kept()
  const published = await fetchJson('data/snapshot.json', { cache: 'no-cache' }).catch((error) => { if (before) return null; throw error })
  return mergeSnapshots(clean(published), before)!
}

/**
 * Asks the sources themselves, straight from the browser, for whatever is no longer fresh.
 * Readings are saved as they arrive and shared between tabs, so no source is asked twice.
 */
export async function update(snapshot: Snapshot, onUpdate: (snapshot: Snapshot) => void) {
  const failed = failures()
  const next = await refresh(mergeSnapshots(snapshot, kept())!, {
    fetchJson: (url) => fetchJson(url), failed,
    onUpdate: (now) => { write('snapshot', mergeSnapshots(now, kept())); onUpdate(now) },
  })
  write('failures', Object.fromEntries(failed))
  return next
}

/** The painting of each section for the visitor's own day, so they all change at their midnight. */
export function artOf(now: Date) {
  const scenes = pickScenes(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())))
  const known = paintings as Record<string, Art>
  return Object.fromEntries(SECTIONS.map((s) => [s, known[scenes[s].id] ?? null])) as Record<Section, Art | null>
}
