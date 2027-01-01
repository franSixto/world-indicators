// Saves every painting of the collection, ready to publish: `npm run paint`. Needed only when the
// collection changes; the page itself picks the ones of the day.
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { COLLECTION } from './collection.js';
import { describeArt } from './art.js';

const folder = new URL('../public/art/', import.meta.url);
const index = new URL('./paintings.json', import.meta.url);

async function fetchOk(url) {
  const response = await fetch(url, { headers: { 'user-agent': 'world-indicators/0.1' }, signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
}

async function save({ id, inset = 0.012 }, known) {
  const files = { large: `${id}-2560.webp`, small: `${id}-1400.webp` };
  const saved = await Promise.all(Object.values(files).map((f) => access(new URL(f, folder)))).then(() => true, () => false);
  if (saved && known) return known;

  const { data } = await (await fetchOk(`https://openaccess-api.clevelandart.org/api/artworks/${id}`)).json();
  const { image, ...art } = describeArt(data);
  const original = sharp(Buffer.from(await (await fetchOk(image)).arrayBuffer()));
  const { width, height } = await original.metadata();
  const [left, top] = [Math.round(width * inset), Math.round(height * inset)];
  const painting = original.extract({ left, top, width: width - 2 * left, height: height - 2 * top });
  await Promise.all([[files.large, 2560], [files.small, 1400]].map(([file, size]) =>
    painting.clone().resize({ width: size }).webp({ quality: 82 }).toFile(fileURLToPath(new URL(file, folder)))));
  return { ...art, large: `art/${files.large}`, small: `art/${files.small}` };
}

await mkdir(folder, { recursive: true });
const known = await readFile(index, 'utf8').then(JSON.parse).catch(() => ({}));
const queue = [...COLLECTION];
const done = {};
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let work; (work = queue.shift());) {
    try {
      done[work.id] = await save(work, known[work.id]);
      console.log(`ok     ${work.id} ${done[work.id].title}`);
    } catch (error) {
      console.error(`failed ${work.id}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}));
await writeFile(index, `${JSON.stringify(done, null, 1)}\n`);
console.log(`${Object.keys(done).length} of ${COLLECTION.length} paintings`);
