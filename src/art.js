import { access, mkdir } from 'node:fs/promises';
import sharp from 'sharp';

/**
 * Paintings from the Cleveland Museum of Art's open access collection (CC0), chosen by eye:
 * wide, calm enough to carry widgets, and ordered so that neighbouring days differ in mood.
 * `inset` trims that share off every side: a sliver by default for the canvas edge, more where the mount shows.
 */
export const COLLECTION = [
  { id: 141639 }, // Twilight in the Wilderness, Frederic Edwin Church
  { id: 125234 }, // Low Tide at Pourville, near Dieppe, 1882, Claude Monet
  { id: 151343, inset: 0.05 }, // Famous Views of Ōmi, unknown artist
  { id: 172815 }, // Mount Starr King, Yosemite, Albert Bierstadt
  { id: 136510 }, // Water Lilies (Agapanthus), Claude Monet
  { id: 109239 }, // A Winter Sky, George Inness
  { id: 119697 }, // Boats at Berck-sur-Mer, Édouard Manet
  { id: 136911 }, // View of Florence, Thomas Cole
  { id: 127224 }, // Mount Vesuvius at Midnight, Albert Bierstadt
  { id: 125236 }, // View of Lake Pepin, Minnesota, Robert S. Duncanson
  { id: 155626 }, // The Lock at Pontoise, Camille Pissarro
  { id: 144967 }, // Point Judith, Rhode Island, Martin Johnson Heade
  { id: 173632 }, // Landscape near Granby, Connecticut, Hendrik Dirk Kruseman van Elten
  { id: 95272 }, // Gardener's House at Antibes, Claude Monet
  { id: 141640 }, // Labrador Coast, William Bradford
  { id: 148312 }, // Capri, William Stanley Haseltine
  { id: 151344, inset: 0.05 }, // Famous Views of Ōmi, unknown artist
  { id: 93014 }, // View of Schroon Mountain, Essex County, New York, After a Storm, Thomas Cole
  { id: 135840 }, // View of Emmerich, Jan van Goyen
  { id: 135173 }, // The Brook, Paul Cezanne
  { id: 106088 }, // Early Morning After a Storm at Sea, Winslow Homer
  { id: 143477 }, // An October Day in the White Mountains, John Frederick Kensett
  { id: 173180 }, // The Monastery of San Pedro (Our Lady of the Snows), Frederic Edwin Church
  { id: 169614 }, // Haverstraw Bay, Sanford Robinson Gifford
  { id: 141168 }, // Panoramic View of the Alps, Les Dents du Midi, Gustave Courbet
  { id: 140338 }, // Sunset on the River Oise, Charles François Daubigny
  { id: 143261 }, // Landscape with Saint John the Baptist, Herri met de Bles
  { id: 150968 }, // Fir Trees and Storm Clouds, Albert Bierstadt
  { id: 147464 }, // Castle on a River, Salomon van Ruysdael
  { id: 150054 }, // Landscape at Saint-André, Near Marseilles, Paul Guigou
  { id: 150129 }, // Capri, Jean Achille Benouville
  { id: 151904 }, // The Biglin Brothers Turning the Stake, Thomas Eakins
  { id: 139815 }, // View of a Lake, Thomas Doughty
];

const FIRST_DAY = Date.UTC(2026, 11, 29);

export function pickArt(now) {
  const days = Math.floor((now.getTime() - FIRST_DAY) / 86_400_000);
  return COLLECTION.at(days % COLLECTION.length);
}

/** Paintings that suit each section: trade and gold, people at work, wild nature, night skies. */
export const THEMES = {
  money: [151343, 136911, 119697, 155626, 151344, 135840, 147464],
  people: [173180, 151904, 95272, 150054, 173632, 143261, 169614],
  planet: [172815, 141168, 106088, 93014, 135173, 125236, 143477],
  space: [144967, 109239, 127224, 150968, 141640, 141639, 140338],
};

/** The painting of the day for the cover, and one per section that no other place shows that day. */
export function pickScenes(now) {
  const days = Math.floor((now.getTime() - FIRST_DAY) / 86_400_000);
  const scenes = { today: pickArt(now) };
  for (const [section, ids] of Object.entries(THEMES)) {
    const used = Object.values(scenes).map((work) => work.id);
    const id = ids.map((_, i) => ids.at((days + i) % ids.length)).find((candidate) => !used.includes(candidate));
    scenes[section] = COLLECTION.find((work) => work.id === id);
  }
  return scenes;
}

export function describeArt(artwork) {
  if (artwork.share_license_status !== 'CC0') throw new Error(`Artwork ${artwork.id} is not CC0`);
  return {
    id: artwork.id,
    title: artwork.title.trim(),
    artist: artwork.creators?.[0]?.description?.split(' (')[0] ?? 'Unknown artist',
    year: artwork.creation_date,
    url: artwork.url,
    image: artwork.images.print.url,
  };
}

/** Saves a painting in two sizes and returns what the page needs to show it. */
async function savePainting({ id, inset = 0.012 }, { folder, previous, fetchOk }) {
  const files = { large: `${id}-2560.webp`, small: `${id}-1400.webp` };
  const saved = await Promise.all(Object.values(files).map((f) => access(new URL(f, folder)))).then(() => true, () => false);
  if (saved && previous?.id === id) return previous;

  const { data } = await (await fetchOk(`https://openaccess-api.clevelandart.org/api/artworks/${id}`)).json();
  const { image, ...art } = describeArt(data);
  const original = sharp(Buffer.from(await (await fetchOk(image)).arrayBuffer()));
  const { width, height } = await original.metadata();
  const [left, top] = [Math.round(width * inset), Math.round(height * inset)];
  const painting = original.extract({ left, top, width: width - 2 * left, height: height - 2 * top });
  await mkdir(folder, { recursive: true });
  await Promise.all([[files.large, 2560], [files.small, 1400]].map(([file, size]) =>
    painting.clone().resize({ width: size }).webp({ quality: 82 }).toFile(decodeURIComponent(new URL(file, folder).pathname))));
  return { ...art, large: `data/art/${files.large}`, small: `data/art/${files.small}` };
}

export async function collectScenes({ now, folder, previous, fetchOk }) {
  const errors = [];
  const scenes = await Promise.all(Object.entries(pickScenes(now)).map(async ([section, work]) => {
    const before = previous?.[section] ?? null;
    try {
      return [section, await savePainting(work, { folder, previous: before, fetchOk })];
    } catch (error) {
      errors.push(`${section}: ${error.message}`);
      return [section, before];
    }
  }));
  return { art: Object.fromEntries(scenes), errors };
}
