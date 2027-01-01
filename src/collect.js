import { readFile, rename, writeFile } from 'node:fs/promises';
import { buildSnapshot } from './snapshot.js';
import { sources } from './sources.js';

const file = new URL('../public/data/snapshot.json', import.meta.url);

async function fetchJson(url) {
  const response = await fetch(url, {
    // With an origin, shared caches keep the permission that visitors' browsers need to read the same address.
    headers: { 'user-agent': 'world-indicators/0.1', origin: 'https://world-indicators.example' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const previous = await readFile(file, 'utf8').then(JSON.parse).catch(() => null);
const now = new Date();
const snapshot = await buildSnapshot(sources, { now, previous, fetchJson });

for (const s of snapshot.sources) console.log(`${s.status.padEnd(5)} ${s.id}${s.error ? `: ${s.error}` : ''}`);

if (snapshot.sources.every((s) => s.status !== 'ok')) {
  console.error('Every source failed; keeping the existing snapshot.');
  process.exit(1);
}

const temp = new URL('snapshot.tmp', file);
await writeFile(temp, JSON.stringify(snapshot));
await rename(temp, file);
console.log(`${snapshot.indicators.length} indicators, ${snapshot.lists.length} lists`);
