function validate({ indicators = [], lists = [], stripes }) {
  if (!indicators.length && !lists.length && !stripes) throw new Error('The answer had no data');
  for (const i of indicators) {
    if (!Number.isFinite(i.value)) throw new Error(`Invalid value for ${i.id}`);
    if (!i.asOf) throw new Error(`Missing date for ${i.id}`);
  }
  return {
    indicators: indicators.map((i) => i.series ? { ...i, series: i.series.filter(([, v]) => Number.isFinite(v)) } : i),
    lists: lists.map((l) => ({ ...l, items: l.items.filter((item) => !('n' in item) || Number.isFinite(item.n)) })),
    stripes,
  };
}

async function collect(source, { now, previous, fetchJson }) {
  const info = { id: source.id, name: source.name, home: source.home };
  try {
    const data = await fetchJson(source.url(now));
    const out = validate(source.parse(data, now));
    const tag = (item) => ({ ...item, source: source.id });
    return {
      info: { ...info, status: 'ok', fetchedAt: now.toISOString() },
      indicators: out.indicators.map(tag),
      lists: out.lists.map(tag),
      stripes: out.stripes && { source: source.id, years: out.stripes },
    };
  } catch (error) {
    const before = previous?.sources.find((s) => s.id === source.id);
    const mine = (item) => item.source === source.id;
    return {
      info: {
        ...info,
        status: before?.fetchedAt ? 'stale' : 'error',
        fetchedAt: before?.fetchedAt ?? null,
        error: error.message,
      },
      indicators: previous?.indicators.filter(mine) ?? [],
      lists: previous?.lists.filter(mine) ?? [],
      stripes: previous?.stripes && mine(previous.stripes) ? previous.stripes : undefined,
    };
  }
}

export async function buildSnapshot(sources, { now = new Date(), previous = null, fetchJson }) {
  const results = await Promise.all(sources.map((s) => collect(s, { now, previous, fetchJson })));
  return {
    generatedAt: now.toISOString(),
    sources: results.map((r) => r.info),
    indicators: results.flatMap((r) => r.indicators),
    lists: results.flatMap((r) => r.lists),
    stripes: results.find((r) => r.stripes)?.stripes ?? null,
  };
}
