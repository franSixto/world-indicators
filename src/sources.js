// Each source is { id, name, home, url(now), parse(data, now) }.
// parse is pure and returns { indicators, lists?, stripes? }. Series are [date, value], oldest first.

const DAY = 86_400_000;
const day = (date) => date.toISOString().slice(0, 10);
const daysAgo = (now, n) => new Date(now.getTime() - n * DAY);
const round = (n, digits = 2) => Number(n.toFixed(digits));

/** Builds an indicator from a series; the change compares its last point with an earlier one. */
function fromSeries(series, { change, ...rest }) {
  if (!series.length) throw new Error(`Empty series for ${rest.id}`);
  const [asOf, value] = series.at(-1);
  const indicator = { ...rest, value, asOf, series };
  if (change && series.length > 1) {
    const [from, base] = change.against === 'first' ? series[0] : series.at(-2);
    const diff = value - base;
    indicator.change = {
      value: round(change.unit === '%' ? (diff / base) * 100 : diff),
      unit: change.unit,
      since: from,
    };
  }
  return indicator;
}

const CURRENCIES = { EUR: ['Euro', 3], GBP: ['British pound', 3], JPY: ['Japanese yen', 1], CNY: ['Chinese yuan', 3], BRL: ['Brazilian real', 2], MXN: ['Mexican peso', 2] };

const CITIES = [
  ['Buenos Aires', -34.6, -58.4], ['São Paulo', -23.55, -46.63], ['Mexico City', 19.43, -99.13],
  ['New York', 40.71, -74.01], ['Madrid', 40.42, -3.7], ['London', 51.51, -0.13],
  ['Lagos', 6.52, 3.38], ['Cairo', 30.04, 31.24], ['Delhi', 28.61, 77.21],
  ['Beijing', 39.9, 116.41], ['Tokyo', 35.68, 139.69], ['Sydney', -33.87, 151.21],
];
const cityQuery = `latitude=${CITIES.map((c) => c[1])}&longitude=${CITIES.map((c) => c[2])}`;

const aqiLabel = (n) => ['Good', 'Moderate', 'Unhealthy for sensitive groups', 'Unhealthy', 'Very unhealthy', 'Hazardous'][[50, 100, 150, 200, 300].filter((limit) => n > limit).length];

function worldBank(id, code, indicator) {
  return {
    id: `wb-${id}`,
    name: 'World Bank',
    home: `https://data.worldbank.org/indicator/${code}?locations=1W`,
    url: () => `https://api.worldbank.org/v2/country/WLD/indicator/${code}?format=json&mrnev=25`,
    parse([, rows]) {
      const scale = indicator.scale ?? 1;
      const series = rows.filter((r) => r.value !== null).map((r) => [r.date, r.value / scale]).reverse();
      const { scale: _, ...rest } = indicator;
      return { indicators: [fromSeries(series, { id, change: { unit: rest.unit === '%' ? 'pp' : rest.unit }, ...rest })] };
    },
  };
}

export const sources = [
  {
    id: 'frankfurter',
    name: 'Frankfurter, central bank rates',
    home: 'https://frankfurter.dev',
    url: (now) => `https://api.frankfurter.dev/v1/${day(daysAgo(now, 30))}..?base=USD&symbols=${Object.keys(CURRENCIES)}`,
    parse({ rates }) {
      const dates = Object.keys(rates).sort();
      return {
        indicators: Object.entries(CURRENCIES).map(([code, [name, decimals]]) =>
          fromSeries(dates.map((d) => [d, rates[d][code]]), {
            id: `usd-${code.toLowerCase()}`, category: 'markets', label: `${name} per US dollar`,
            unit: code, decimals, change: { unit: '%', against: 'first' },
          })),
      };
    },
  },
  {
    id: 'coingecko',
    name: 'CoinGecko',
    home: 'https://www.coingecko.com',
    url: () => 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,solana&sparkline=true',
    parse: (coins) => ({
      indicators: coins.map((c) => {
        const end = Date.parse(c.last_updated);
        const prices = c.sparkline_in_7d.price;
        const series = prices.map((p, i) => [new Date(end - (prices.length - i) * 3_600_000).toISOString(), p]);
        return fromSeries([...series, [c.last_updated, c.current_price]], {
          id: c.id, category: 'markets', label: c.name, unit: 'USD',
          decimals: c.current_price >= 1000 ? 0 : 2, change: { unit: '%', against: 'first' },
        });
      }),
    }),
  },
  {
    id: 'fear-greed',
    name: 'Alternative.me',
    home: 'https://alternative.me/crypto/fear-and-greed-index/',
    url: () => 'https://api.alternative.me/fng/?limit=30',
    parse({ data }) {
      const series = data.map((d) => [new Date(d.timestamp * 1000).toISOString().slice(0, 10), Number(d.value)]).reverse();
      return { indicators: [fromSeries(series, {
        id: 'fear-greed', category: 'markets', label: 'Crypto fear and greed index', unit: '/ 100', decimals: 0,
        note: data[0].value_classification, change: { unit: 'points' },
      })] };
    },
  },
  {
    id: 'ecb',
    name: 'European Central Bank',
    home: 'https://data.ecb.europa.eu',
    url: () => 'https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV?lastNObservations=365&format=jsondata',
    parse({ dataSets, structure }) {
      const dates = structure.dimensions.observation[0].values;
      const [{ observations }] = Object.values(dataSets[0].series);
      const series = Object.entries(observations).map(([i, [v]]) => [dates[i].id, v]);
      return { indicators: [fromSeries(series, {
        id: 'ecb-rate', category: 'economy', label: 'ECB deposit rate', unit: '%', decimals: 2,
        change: { unit: 'pp', against: 'first' },
      })] };
    },
  },
  {
    id: 'us-treasury',
    name: 'US Treasury',
    home: 'https://fiscaldata.treasury.gov/datasets/debt-to-the-penny/',
    url: () => 'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny?sort=-record_date&page[size]=250&fields=record_date,tot_pub_debt_out_amt',
    parse: ({ data }) => ({ indicators: [fromSeries(
      data.map((d) => [d.record_date, Number(d.tot_pub_debt_out_amt) / 1e12]).reverse(),
      { id: 'us-debt', category: 'economy', label: 'US public debt', unit: 'trillion USD', decimals: 2, change: { unit: '%', against: 'first' } },
    )] }),
  },
  worldBank('inflation', 'FP.CPI.TOTL.ZG', { category: 'economy', label: 'World inflation', unit: '%', decimals: 1 }),
  worldBank('gdp', 'NY.GDP.MKTP.KD.ZG', { category: 'economy', label: 'World GDP growth', unit: '%', decimals: 1 }),
  worldBank('unemployment', 'SL.UEM.TOTL.ZS', { category: 'economy', label: 'World unemployment', unit: '%', decimals: 1 }),
  worldBank('population', 'SP.POP.TOTL', { category: 'society', label: 'World population', unit: 'billion', decimals: 2, scale: 1e9 }),
  worldBank('life', 'SP.DYN.LE00.IN', { category: 'society', label: 'Life expectancy', unit: 'years', decimals: 1 }),
  worldBank('poverty', 'SI.POV.DDAY', { category: 'society', label: 'Living on less than $3 a day', unit: '%', decimals: 1 }),
  worldBank('internet', 'IT.NET.USER.ZS', { category: 'society', label: 'People using the internet', unit: '%', decimals: 1 }),
  {
    id: 'temperature',
    name: 'NASA GISTEMP via global-warming.org',
    home: 'https://global-warming.org',
    url: () => 'https://global-warming.org/api/temperature-api',
    parse({ result }) {
      // "land" is the combined land-ocean index; "station" covers weather stations only.
      const months = result.map((r) => {
        const year = Math.floor(Number(r.time));
        const month = Math.floor((Number(r.time) - year) * 12) + 1;
        return { year, date: `${year}-${String(month).padStart(2, '0')}`, value: Number(r.land) };
      });
      const years = Map.groupBy(months, (m) => m.year);
      const stripes = [...years]
        .filter(([, list]) => list.length === 12)
        .map(([year, list]) => [year, round(list.reduce((sum, m) => sum + m.value, 0) / 12, 3)]);
      return {
        stripes,
        indicators: [fromSeries(months.slice(-120).map((m) => [m.date, m.value]), {
          id: 'temp-anomaly', category: 'planet', label: 'Global temperature above 1951–1980', unit: '°C', decimals: 2,
        })],
      };
    },
  },
  {
    id: 'co2',
    name: 'NOAA via global-warming.org',
    home: 'https://gml.noaa.gov/ccgg/trends/',
    url: () => 'https://global-warming.org/api/co2-api',
    parse({ co2 }) {
      const rows = co2.slice(-366);
      const pad = (n) => String(n).padStart(2, '0');
      return { indicators: [fromSeries(rows.map((r) => [`${r.year}-${pad(r.month)}-${pad(r.day)}`, Number(r.trend)]), {
        id: 'co2', category: 'planet', label: 'Atmospheric CO₂, seasonally adjusted', unit: 'ppm', decimals: 1, change: { unit: 'ppm', against: 'first' },
      })] };
    },
  },
  worldBank('renewables', 'EG.FEC.RNEW.ZS', { category: 'planet', label: 'Renewable share of energy use', unit: '%', decimals: 1 }),
  {
    id: 'usgs',
    name: 'US Geological Survey',
    home: 'https://earthquake.usgs.gov',
    url: () => 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
    parse({ features, metadata }) {
      const quakes = features.map((f) => f.properties).sort((a, b) => b.mag - a.mag);
      return {
        indicators: [{
          id: 'quakes', category: 'planet', label: 'Earthquakes of magnitude 4.5 or more, last 24 hours',
          value: quakes.length, unit: '', decimals: 0, asOf: new Date(metadata.generated).toISOString(),
        }],
        lists: [{
          id: 'quake-list', category: 'planet', title: 'Strongest earthquakes, last 24 hours',
          items: quakes.slice(0, 6).map((q) => ({ title: `M ${q.mag.toFixed(1)}, ${q.place}`, n: q.mag, time: new Date(q.time).toISOString(), url: q.url })),
        }],
      };
    },
  },
  {
    id: 'eonet',
    name: 'NASA EONET',
    home: 'https://eonet.gsfc.nasa.gov',
    url: () => 'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=14',
    parse: ({ events }) => ({
      indicators: [],
      lists: [{
        id: 'natural-events', category: 'planet', title: 'Open natural events',
        items: events
          .map((e) => ({ title: e.title, detail: e.categories[0]?.title, time: e.geometry.at(-1).date, url: e.link }))
          .sort((a, b) => b.time.localeCompare(a.time)).slice(0, 6),
      }],
    }),
  },
  {
    id: 'open-meteo',
    name: 'Open-Meteo',
    home: 'https://open-meteo.com',
    url: () => `https://api.open-meteo.com/v1/forecast?${cityQuery}&current=temperature_2m`,
    parse: (places) => ({
      indicators: [],
      lists: [{
        id: 'city-weather', category: 'cities', title: 'Temperature, latest reading',
        items: places.map((p, i) => ({ title: CITIES[i][0], n: p.current.temperature_2m, value: `${Math.round(p.current.temperature_2m)} °C` }))
          .sort((a, b) => b.n - a.n),
      }],
    }),
  },
  {
    id: 'open-meteo-air',
    name: 'Open-Meteo, CAMS',
    home: 'https://open-meteo.com/en/docs/air-quality-api',
    url: () => `https://air-quality-api.open-meteo.com/v1/air-quality?${cityQuery}&current=us_aqi`,
    parse: (places) => ({
      indicators: [],
      lists: [{
        id: 'city-air', category: 'cities', title: 'Air quality index, latest reading (US scale, lower is better)',
        items: places.map((p, i) => ({ title: CITIES[i][0], n: p.current.us_aqi, value: String(p.current.us_aqi), detail: aqiLabel(p.current.us_aqi) }))
          .sort((a, b) => b.n - a.n),
      }],
    }),
  },
  {
    id: 'swpc',
    name: 'NOAA Space Weather Prediction Center',
    home: 'https://www.swpc.noaa.gov/products/planetary-k-index',
    url: () => 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
    parse: (rows) => ({ indicators: [fromSeries(rows.map((r) => [`${r.time_tag}Z`, r.Kp]), {
      id: 'kp', category: 'space', label: 'Geomagnetic activity (Kp index)', unit: '/ 9', decimals: 1,
      note: rows.at(-1).Kp >= 5 ? 'Geomagnetic storm' : 'Below storm level',
    })] }),
  },
  {
    id: 'launch-library',
    name: 'The Space Devs',
    home: 'https://thespacedevs.com',
    url: () => 'https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=12&mode=list',
    parse: ({ results }, now) => ({
      indicators: [],
      lists: [{
        id: 'launches', category: 'space', title: 'Next rocket launches',
        items: results.filter((r) => Date.parse(r.net) > now.getTime()).slice(0, 6)
          .map((r) => ({ title: r.name.replace(' | ', ', '), detail: r.lsp_name, time: r.net })),
      }],
    }),
  },
  {
    id: 'spaceflight-news',
    name: 'Spaceflight News API',
    home: 'https://spaceflightnewsapi.net',
    url: () => 'https://api.spaceflightnewsapi.net/v4/articles/?limit=6',
    parse: ({ results }) => ({
      indicators: [],
      lists: [{
        id: 'space-news', category: 'space', title: 'Space headlines',
        items: results.map((r) => ({ title: r.title, detail: r.news_site, time: r.published_at, url: r.url })),
      }],
    }),
  },
  {
    id: 'wikipedia',
    name: 'Wikimedia Foundation',
    home: 'https://pageviews.wmcloud.org/topviews/',
    url: (now) => `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${day(daysAgo(now, 2)).replaceAll('-', '/')}`,
    parse({ items: [{ year, month, day: d, articles }] }) {
      // .xxx and XXX are perennial bot-traffic artefacts, not reader interest.
      const skip = /^(Main_Page$|\.?xxx$|Special:|Wikipedia:|Portal:|Help:|File:|User:|Template:|Category:)/i;
      return {
        indicators: [],
        lists: [{
          id: 'wiki-top', category: 'attention', title: `Most read on Wikipedia, ${year}-${month}-${d}`,
          items: articles.filter((a) => !skip.test(a.article)).slice(0, 10).map((a) => ({
            title: a.article.replaceAll('_', ' '), n: a.views, value: a.views.toLocaleString('en-US'),
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(a.article)}`,
          })),
        }],
      };
    },
  },
  {
    id: 'hacker-news',
    name: 'Hacker News',
    home: 'https://news.ycombinator.com',
    url: () => 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30',
    parse: ({ hits }) => ({
      indicators: [],
      lists: [{
        id: 'tech-news', category: 'attention', title: 'Top technology stories',
        items: hits.sort((a, b) => b.points - a.points).slice(0, 10).map((h) => ({
          title: h.title, value: `${h.points.toLocaleString('en-US')} points`, url: `https://news.ycombinator.com/item?id=${h.objectID}`,
        })),
      }],
    }),
  },
  {
    id: 'holidays',
    name: 'Nager.Date',
    home: 'https://date.nager.at',
    url: () => 'https://date.nager.at/api/v3/NextPublicHolidaysWorldwide',
    parse(rows) {
      const country = new Intl.DisplayNames('en', { type: 'region' });
      const groups = Map.groupBy(rows.filter((r) => r.global), (r) => `${r.date}|${r.name}`);
      return {
        indicators: [],
        lists: [{
          id: 'holidays', category: 'attention', title: 'Public holidays in the next week',
          items: [...groups.values()].slice(0, 10).map((g) => ({
            title: g[0].name, date: g[0].date,
            detail: g.length > 3 ? `${g.length} countries` : g.map((r) => country.of(r.countryCode)).join(', '),
          })),
        }],
      };
    },
  },
  {
    id: 'dolarapi',
    name: 'DolarApi',
    home: 'https://dolarapi.com',
    url: () => 'https://dolarapi.com/v1/dolares',
    parse(rows) {
      const names = { oficial: 'Official dollar', blue: 'Blue dollar', bolsa: 'MEP dollar', contadoconliqui: 'CCL dollar' };
      return { indicators: rows.filter((r) => names[r.casa]).map((r) => ({
        id: `ars-${r.casa}`, category: 'argentina', label: `${names[r.casa]}, selling price`, value: r.venta, unit: 'ARS', decimals: 0, asOf: r.fechaActualizacion,
      })) };
    },
  },
  {
    id: 'ar-inflation',
    name: 'ArgentinaDatos',
    home: 'https://argentinadatos.com',
    url: () => 'https://api.argentinadatos.com/v1/finanzas/indices/inflacion',
    parse: (rows) => ({ indicators: [fromSeries(rows.slice(-36).map((r) => [r.fecha, r.valor]), {
      id: 'ar-inflation', category: 'argentina', label: 'Monthly inflation', unit: '%', decimals: 1, change: { unit: 'pp' },
    })] }),
  },
  {
    id: 'ar-risk',
    name: 'ArgentinaDatos',
    home: 'https://argentinadatos.com',
    url: () => 'https://api.argentinadatos.com/v1/finanzas/indices/riesgo-pais',
    parse: (rows) => ({ indicators: [fromSeries(rows.slice(-90).map((r) => [r.fecha, r.valor]), {
      id: 'ar-risk', category: 'argentina', label: 'Country risk', unit: 'basis points', decimals: 0, change: { unit: 'points', against: 'first' },
    })] }),
  },
];
