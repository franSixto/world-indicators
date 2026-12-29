import test from 'node:test';
import assert from 'node:assert/strict';
import { sources } from '../src/sources.js';

const now = new Date('2026-12-29T12:00:00Z');
const parse = (id, data) => sources.find((s) => s.id === id).parse(data, now);
const byId = (out, id) => out.indicators.find((i) => i.id === id);

test('source ids are unique and urls are https', () => {
  assert.equal(new Set(sources.map((s) => s.id)).size, sources.length);
  for (const s of sources) assert.match(s.url(now), /^https:\/\//);
});

test('frankfurter: builds a series and percent change per currency', () => {
  const day = (n) => Object.fromEntries(['EUR', 'GBP', 'JPY', 'CNY', 'BRL', 'MXN'].map((c) => [c, n]));
  const out = parse('frankfurter', { rates: { '2026-12-02': day(110), '2026-12-01': day(100) } });
  const eur = byId(out, 'usd-eur');
  assert.equal(eur.value, 110);
  assert.equal(Math.round(eur.change.value), 10);
  assert.deepEqual(eur.series.map((p) => p[1]), [100, 110]);
});

test('world bank: sorts oldest first and skips null years', () => {
  const out = parse('wb-inflation', [{}, [{ date: '2025', value: 3 }, { date: '2024', value: null }, { date: '2023', value: 5 }]]);
  assert.deepEqual(out.indicators[0].series, [['2023', 5], ['2025', 3]]);
  assert.equal(out.indicators[0].change.value, -2);
});

test('treasury: converts debt strings to trillions', () => {
  const out = parse('us-treasury', { data: [
    { record_date: '2026-12-24', tot_pub_debt_out_amt: '40000000000000' },
    { record_date: '2026-12-23', tot_pub_debt_out_amt: '39000000000000' }] });
  assert.equal(out.indicators[0].value, 40);
  assert.equal(out.indicators[0].asOf, '2026-12-24');
});

test('ecb: pairs observations with their dates', () => {
  const out = parse('ecb', {
    dataSets: [{ series: { '0:0': { observations: { 0: [2.5], 1: [2.75] } } } }],
    structure: { dimensions: { observation: [{ values: [{ id: '2026-12-28' }, { id: '2026-12-29' }] }] } } });
  assert.equal(out.indicators[0].value, 2.75);
  assert.equal(out.indicators[0].asOf, '2026-12-29');
});

test('fear and greed: numeric strings become an ascending series', () => {
  const out = parse('fear-greed', { data: [
    { value: '12', value_classification: 'Extreme Fear', timestamp: '1798502400' },
    { value: '16', value_classification: 'Fear', timestamp: '1798416000' }] });
  assert.equal(out.indicators[0].value, 12);
  assert.equal(out.indicators[0].change.value, -4);
  assert.equal(out.indicators[0].note, 'Extreme Fear');
});

test('usgs: counts quakes and lists the strongest first', () => {
  const q = (mag, place) => ({ properties: { mag, place, time: 1798550261976, url: 'https://earthquake.usgs.gov/x' } });
  const out = parse('usgs', { metadata: { generated: 1798556802000 }, features: [q(4.6, 'A'), q(6.1, 'B')] });
  assert.equal(byId(out, 'quakes').value, 2);
  assert.equal(out.lists[0].items[0].title, 'M 6.1, B');
});

test('usgs: a day without quakes is a valid zero', () => {
  const out = parse('usgs', { metadata: { generated: 1798556802000 }, features: [] });
  assert.equal(byId(out, 'quakes').value, 0);
});

test('wikipedia: drops non-article pages', () => {
  const out = parse('wikipedia', { items: [{ year: '2026', month: '12', day: '27', articles: [
    { article: 'Main_Page', views: 9 }, { article: 'Special:Search', views: 8 }, { article: 'Clint_Eastwood', views: 7 }] }] });
  assert.deepEqual(out.lists[0].items.map((i) => i.title), ['Clint Eastwood']);
});

test('temperature: averages months into complete years only', () => {
  const months = Array.from({ length: 12 }, (_, i) => ({ time: (2025 + (i + 0.5) / 12).toFixed(2), station: '9', land: '1.2' }));
  const out = parse('temperature', { result: [...months, { time: '2026.04', station: '9', land: '1.5' }] });
  assert.equal(byId(out, 'temp-anomaly').value, 1.5);
  assert.deepEqual(out.stripes, [[2025, 1.2]]);
});

test('ranked lists carry the raw number that charts need', () => {
  const wiki = parse('wikipedia', { items: [{ year: '2026', month: '12', day: '27', articles: [{ article: 'A', views: 1200 }] }] });
  assert.equal(wiki.lists[0].items[0].n, 1200);
  const places = Array.from({ length: 12 }, (_, i) => ({ current: { temperature_2m: i - 2.4, us_aqi: i } }));
  assert.equal(parse('open-meteo', places).lists[0].items.at(-1).n, -2.4);
  assert.equal(parse('open-meteo-air', places).lists[0].items[0].n, 11);
  const quake = { properties: { mag: 5.3, place: 'X', time: 1798550261976, url: 'https://x' } };
  assert.equal(parse('usgs', { metadata: { generated: 1798556802000 }, features: [quake] }).lists[0].items[0].n, 5.3);
});
