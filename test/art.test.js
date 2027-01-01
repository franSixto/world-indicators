import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describeArt } from '../src/art.js';
import { COLLECTION, pickArt, pickScenes, THEMES } from '../src/collection.js';

const at = (iso) => pickArt(new Date(iso)).id;

test('the painting holds all day and changes the next one', () => {
  assert.equal(at('2026-12-29T00:00:00Z'), at('2026-12-29T23:59:59Z'));
  assert.notEqual(at('2026-12-29T12:00:00Z'), at('2026-12-30T12:00:00Z'));
});

test('no painting repeats until the whole collection has been shown', () => {
  const days = COLLECTION.map((_, i) => at(new Date(Date.UTC(2026, 11, 29 + i)).toISOString()));
  assert.equal(new Set(days).size, COLLECTION.length);
  assert.ok(COLLECTION.length >= 31);
});

const artwork = (over = {}) => ({
  id: 1, title: 'Twilight\n', creation_date: '1860', url: 'https://clevelandart.org/art/1', share_license_status: 'CC0',
  creators: [{ description: 'Frederic Edwin Church (American, 1826–1900)' }], images: { print: { url: 'https://x/print.jpg' } }, ...over,
});

test('describes an artwork with a clean title and artist', () => {
  assert.deepEqual(describeArt(artwork()), { id: 1, title: 'Twilight', artist: 'Frederic Edwin Church', year: '1860', url: 'https://clevelandart.org/art/1', image: 'https://x/print.jpg' });
  assert.equal(describeArt(artwork({ creators: [] })).artist, 'Unknown artist');
});

test('refuses an artwork that is no longer CC0', () => {
  assert.throws(() => describeArt(artwork({ share_license_status: 'Copyrighted' })), /CC0/);
});

test('every section has its own painting, all different on any day', () => {
  for (let day = 0; day < 400; day++) {
    const ids = Object.values(pickScenes(new Date(Date.UTC(2026, 11, 29 + day)))).map((work) => work.id);
    assert.equal(ids.length, 5);
    assert.equal(new Set(ids).size, 5, `day ${day}: ${ids}`);
  }
});

test('themes only name paintings of the collection', () => {
  const known = new Set(COLLECTION.map((work) => work.id));
  for (const id of Object.values(THEMES).flat()) assert.ok(known.has(id), String(id));
});

test('every painting of the collection is saved and described', () => {
  const paintings = JSON.parse(readFileSync(new URL('../src/paintings.json', import.meta.url)));
  for (const { id } of COLLECTION) {
    assert.equal(paintings[id]?.id, id, `painting ${id}`);
    for (const file of [paintings[id].large, paintings[id].small]) assert.ok(existsSync(new URL(`../public/${file}`, import.meta.url)), file);
  }
});
