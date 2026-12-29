import { readFile, rename, writeFile } from 'node:fs/promises';
import { collectScenes } from './art.js';
import { buildSnapshot } from './snapshot.js';
import { sources } from './sources.js';

const file = new URL('../public/data/snapshot.json', import.meta.url);

async function fetchOk(url) {
  const response = await fetch(url, {
    headers: { 'user-agent': 'world-indicators/0.1' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}
const fetchJson = async (url) => (await fetchOk(url)).json();

const previous = await readFile(file, 'utf8').then(JSON.parse).catch(() => null);
const now = new Date();
const [snapshot, { art, errors }] = await Promise.all([
  buildSnapshot(sources, { now, previous, fetchJson }),
  collectScenes({ now, folder: new URL('art/', file), previous: previous?.art, fetchOk }),
]);

for (const error of errors) console.log(`stale painting, ${error}`);
for (const s of snapshot.sources) console.log(`${s.status.padEnd(5)} ${s.id}${s.error ? `: ${s.error}` : ''}`);

if (snapshot.sources.every((s) => s.status !== 'ok')) {
  console.error('Every source failed; keeping the existing snapshot.');
  process.exit(1);
}

const temp = new URL('snapshot.tmp', file);
await writeFile(temp, JSON.stringify({ ...snapshot, art }));
await rename(temp, file);
console.log(`${snapshot.indicators.length} indicators, ${snapshot.lists.length} lists, paintings: ${Object.values(art).map((a) => a?.title ?? 'none').join('; ')}`);
