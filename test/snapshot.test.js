import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshot } from '../src/snapshot.js';

const now = new Date('2026-12-29T12:00:00Z');
const source = (over = {}) => ({
  id: 'demo', name: 'Demo', home: 'https://demo.test', url: () => 'https://demo.test/api',
  parse: (d) => ({ indicators: [{ id: 'x', category: 'economy', label: 'X', value: d.v, asOf: '2026-12-29' }] }),
  ...over,
});

test('collects parsed indicators and tags them with their source', async () => {
  const snap = await buildSnapshot([source()], { now, fetchJson: async () => ({ v: 7 }) });
  assert.equal(snap.indicators[0].value, 7);
  assert.equal(snap.indicators[0].source, 'demo');
  assert.equal(snap.sources[0].status, 'ok');
  assert.equal(snap.sources[0].fetchedAt, now.toISOString());
});

test('one failing source does not affect the others', async () => {
  const bad = source({ id: 'bad', url: () => 'bad' });
  const fetchJson = async (url) => { if (url === 'bad') throw new Error('HTTP 503'); return { v: 1 }; };
  const snap = await buildSnapshot([bad, source()], { now, fetchJson });
  assert.equal(snap.indicators.length, 1);
  assert.deepEqual(snap.sources.map((s) => s.status), ['error', 'ok']);
  assert.equal(snap.sources[0].error, 'HTTP 503');
});

test('keeps the last good data, marked stale, when a source fails', async () => {
  const previous = await buildSnapshot([source()], { now, fetchJson: async () => ({ v: 7 }) });
  const later = new Date('2026-12-29T13:00:00Z');
  const snap = await buildSnapshot([source()], { now: later, previous, fetchJson: async () => { throw new Error('down'); } });
  assert.equal(snap.indicators[0].value, 7);
  assert.equal(snap.sources[0].status, 'stale');
  assert.equal(snap.sources[0].fetchedAt, now.toISOString());
});

test('rejects non-numeric values instead of publishing them', async () => {
  for (const v of [null, NaN, '7', undefined]) {
    const snap = await buildSnapshot([source()], { now, fetchJson: async () => ({ v }) });
    assert.equal(snap.indicators.length, 0);
    assert.equal(snap.sources[0].status, 'error');
  }
});

test('an answer with nothing in it keeps the last good data', async () => {
  const previous = await buildSnapshot([source()], { now, fetchJson: async () => ({ v: 7 }) });
  const empty = source({ parse: () => ({ indicators: [] }) });
  const snap = await buildSnapshot([empty], { now, previous, fetchJson: async () => ({}) });
  assert.equal(snap.sources[0].status, 'stale');
  assert.equal(snap.indicators[0].value, 7);
});

test('leaves out history points and list items without a number', async () => {
  const gaps = source({ parse: () => ({
    indicators: [{ id: 'x', value: 2, asOf: '2026-12-29', series: [['2026-12-28', null], ['2026-12-29', 2]] }],
    lists: [{ id: 'l', items: [{ title: 'A', n: null }, { title: 'B', n: 0 }, { title: 'C' }] }],
  }) });
  const snap = await buildSnapshot([gaps], { now, fetchJson: async () => ({}) });
  assert.deepEqual(snap.indicators[0].series, [['2026-12-29', 2]]);
  assert.deepEqual(snap.lists[0].items.map((i) => i.title), ['B', 'C']);
});
