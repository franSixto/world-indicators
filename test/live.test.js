import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, EVERY, mergeSnapshots, refresh } from '../src/live.js';
import { sources } from '../src/sources.js';

const old = '2027-01-01T10:00:00.000Z';
const source = (id, value, over = {}) => ({
  id, name: id, home: 'https://x', url: () => `https://x/${id}`,
  parse: (data) => ({ indicators: [{ id: `${id}-n`, value: data.value ?? value, asOf: '2027-01-01' }] }), ...over,
});
const snapshot = (entries) => ({
  generatedAt: old, stripes: null, lists: [],
  sources: entries.map(([id, fetchedAt]) => ({ id, name: id, home: 'https://x', status: 'ok', fetchedAt })),
  indicators: entries.map(([id, , value]) => ({ id: `${id}-n`, source: id, value, asOf: '2026-12-29' })),
});
const value = (s, id) => s.indicators.find((i) => i.id === `${id}-n`).value;
const every = { a: 5, b: 60 };

test('asks only the sources whose time has come', async () => {
  const asked = [];
  const next = await refresh(snapshot([['a', old, 1], ['b', old, 2]]), {
    sources: [source('a'), source('b')], every, now: new Date('2027-01-01T10:10:00Z'),
    fetchJson: async (url) => { asked.push(url); return { value: 9 }; },
  });
  assert.deepEqual(asked, ['https://x/a']);
  assert.equal(value(next, 'a'), 9);
  assert.equal(value(next, 'b'), 2);
});

test('a source that fails keeps its last data and its real age', async () => {
  const next = await refresh(snapshot([['a', old, 1], ['b', old, 2]]), {
    sources: [source('a'), source('b')], every, now: new Date('2027-01-01T12:00:00Z'),
    fetchJson: async (url) => { if (url.endsWith('a')) throw new Error('offline'); return { value: 7 }; },
  });
  assert.equal(value(next, 'a'), 1);
  assert.equal(next.sources.find((s) => s.id === 'a').fetchedAt, old);
  assert.equal(value(next, 'b'), 7);
});

test('a source that keeps failing says so', async () => {
  const run = async (now) => (await refresh(snapshot([['a', old, 1]]), {
    sources: [source('a')], every, now: new Date(now), fetchJson: async () => { throw new Error('offline'); },
  })).sources[0].status;
  assert.equal(await run('2027-01-01T10:30:00Z'), 'ok');
  assert.equal(await run('2027-01-01T12:00:00Z'), 'stale');
});

test('the update time does not move when nothing could be read', async () => {
  const next = await refresh(snapshot([['a', old, 1]]), {
    sources: [source('a')], every, now: new Date('2027-01-01T12:00:00Z'), fetchJson: async () => { throw new Error('offline'); },
  });
  assert.equal(next.generatedAt, old);
});

test('a source that failed is not asked again until some minutes later', async () => {
  const failed = new Map();
  let asked = 0;
  const at = (now) => refresh(snapshot([['a', old, 2]]), {
    sources: [source('a')], every, failed, now: new Date(now), fetchJson: async () => { asked++; throw new Error('offline'); },
  });
  await at('2027-01-01T12:00:00Z');
  await at('2027-01-01T12:01:00Z');
  assert.equal(asked, 1);
  await at('2027-01-01T12:10:00Z');
  assert.equal(asked, 2);
});

test('a failure never makes a source be asked more often than usual', async () => {
  let asked = 0;
  const failed = new Map([['b', Date.parse('2027-01-01T12:00:00Z')]]);
  await refresh(snapshot([['b', old, 2]]), {
    sources: [source('b')], every, failed, now: new Date('2027-01-01T12:30:00Z'), fetchJson: async () => { asked++; return {}; },
  });
  assert.equal(asked, 0);
});

test('saved data is used only when whole, and without sources that no longer exist', () => {
  for (const broken of [null, {}, [], 'x', { sources: [], indicators: {}, lists: [] }, { sources: [null], indicators: [], lists: [] }]) assert.equal(clean(broken, [source('a')]), null);
  const kept = clean(snapshot([['a', old, 1], ['gone', old, 2]]), [source('a')]);
  assert.deepEqual(kept.sources.map((s) => s.id), ['a']);
  assert.deepEqual(kept.indicators.map((i) => i.source), ['a']);
});

test('a reading dated in the future, from a wrong clock, does not block updates', async () => {
  const next = await refresh(snapshot([['a', '2030-01-01T00:00:00Z', 1]]), {
    sources: [source('a')], every, now: new Date('2027-01-01T12:00:00Z'), fetchJson: async () => ({ value: 6 }),
  });
  assert.equal(value(next, 'a'), 6);
});

test('reports quick sources without waiting for slow ones', async () => {
  const seen = [];
  let release;
  const slow = new Promise((resolve) => { release = resolve; });
  const done = refresh(snapshot([['a', old, 1], ['b', old, 2]]), {
    sources: [source('a'), source('b')], every, now: new Date('2027-01-01T12:00:00Z'), pause: 5,
    fetchJson: async (url) => { if (url.endsWith('b')) await slow; return { value: 5 }; },
    onUpdate: (s) => { seen.push([value(s, 'a'), value(s, 'b')]); release(); },
  });
  await done;
  assert.deepEqual(seen, [[5, 2], [5, 5]]);
});

test('of two snapshots, each source comes from the newest', () => {
  const merged = mergeSnapshots(
    snapshot([['a', '2027-01-01T10:00:00Z', 1], ['b', '2027-01-01T12:00:00Z', 2]]),
    snapshot([['a', '2027-01-01T11:00:00Z', 3], ['b', '2027-01-01T09:00:00Z', 4]]),
  );
  assert.deepEqual([value(merged, 'a'), value(merged, 'b')], [3, 2]);
  assert.equal(merged.generatedAt, '2027-01-01T12:00:00Z');
});

test('every source has its own pace, a day at most', () => {
  for (const { id } of sources) assert.ok(EVERY[id] >= 5 && EVERY[id] <= 1440, id);
});
