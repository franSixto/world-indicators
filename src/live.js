import { buildSnapshot } from './snapshot.js';
import { sources as all } from './sources.js';

/** Minutes between two readings of each source: as often as it has something new, without abusing it. */
export const EVERY = {
  coingecko: 5, dolarapi: 5, usgs: 5,
  'open-meteo': 15, 'hacker-news': 15, swpc: 30, 'launch-library': 30, 'spaceflight-news': 30,
  'open-meteo-air': 60, 'fear-greed': 60, eonet: 60, frankfurter: 60,
  ecb: 360, 'us-treasury': 360, wikipedia: 360, holidays: 360, 'ar-risk': 360, 'ar-inflation': 360,
  co2: 720, temperature: 1440,
  'wb-inflation': 1440, 'wb-gdp': 1440, 'wb-unemployment': 1440, 'wb-population': 1440, 'wb-life': 1440, 'wb-poverty': 1440, 'wb-internet': 1440,
};

/** Minutes before asking again a source that failed, and before the page says it is unavailable. */
const retryAfter = (minutes) => Math.min(60, minutes);
const giveUpAfter = (minutes) => Math.max(60, 6 * minutes);

const ageOf = (snapshot, id) => Date.parse(snapshot?.sources.find((s) => s.id === id)?.fetchedAt ?? '') || 0;

/** Saved data, or null if it is not whole; what came from sources since removed is dropped. */
export function clean(snapshot, sources = all) {
  const whole = ['sources', 'indicators', 'lists'].every((key) => Array.isArray(snapshot?.[key]) && snapshot[key].every((item) => item && typeof item === 'object'));
  if (!whole) return null;
  const known = new Set(sources.map((s) => s.id));
  const mine = (item) => known.has(item.source);
  return {
    ...snapshot,
    sources: snapshot.sources.filter((s) => known.has(s.id)),
    indicators: snapshot.indicators.filter(mine),
    lists: snapshot.lists.filter(mine),
    stripes: snapshot.stripes && mine(snapshot.stripes) ? snapshot.stripes : null,
  };
}

/** Joins two snapshots: everything a source gave comes from whichever asked it last. */
export function mergeSnapshots(a, b) {
  if (!a || !b) return a ?? b;
  const ids = [...new Set([...a.sources, ...b.sources].map((s) => s.id))];
  const from = new Map(ids.map((id) => [id, ageOf(b, id) > ageOf(a, id) ? b : a]));
  const take = (key) => ids.flatMap((id) => from.get(id)[key].filter((item) => item.source === id));
  const infos = ids.map((id) => from.get(id).sources.find((s) => s.id === id));
  const stripes = [a, b].map((s) => s.stripes).filter(Boolean);
  return {
    generatedAt: infos.map((s) => s.fetchedAt).filter(Boolean).sort().at(-1) ?? a.generatedAt,
    sources: infos,
    indicators: take('indicators'),
    lists: take('lists'),
    stripes: stripes.find((s) => from.get(s.source).stripes === s) ?? stripes[0] ?? null,
  };
}

/**
 * Asks again every source whose time has come. What arrives is handed over in batches, at most one
 * every `pause` ms, so a slow source holds nobody back; a source that fails keeps what it had. `failed` remembers failures between calls.
 */
export async function refresh(snapshot, { sources = all, every = EVERY, now = new Date(), fetchJson, onUpdate, pause = 700, failed = new Map() }) {
  const passed = (since, minutes) => now.getTime() < since || now.getTime() - since >= minutes * 60_000;
  const due = sources.filter(({ id }) => passed(ageOf(snapshot, id), every[id]) && passed(failed.get(id) ?? 0, retryAfter(every[id])));
  let current = snapshot;
  let changed = false;
  const hand = () => { if (changed) { changed = false; onUpdate?.(current); } };
  const timer = setInterval(hand, pause);
  await Promise.all(due.map(async (source) => {
    const one = await buildSnapshot([source], { now, previous: null, fetchJson });
    if (one.sources[0].status === 'ok') {
      failed.delete(source.id);
      // A reading from the future comes from a wrong clock: it must not win over this one.
      const past = { ...current, sources: current.sources.map((s) => s.id === source.id ? { ...s, fetchedAt: null } : s) };
      current = mergeSnapshots(past, one);
    } else {
      failed.set(source.id, now.getTime());
      const info = current.sources.find((s) => s.id === source.id);
      if (info?.status !== 'ok' || !passed(ageOf(current, source.id), giveUpAfter(every[source.id]))) return;
      current = { ...current, sources: current.sources.map((s) => s === info ? { ...s, status: 'stale' } : s) };
    }
    changed = true;
  }));
  clearInterval(timer);
  hand();
  return current;
}
