# World indicators

A public page of free, openly accessible indicators: money, people, the planet and space. No API keys.

React, Vite and Tailwind, with glass from [Liquid Glass UI](https://liquidglass.onemorethink.dev) (MIT).

## Run

```bash
npm install
npm run collect
npm start
```

Open http://localhost:4173. Needs Node 22 or later. `npm run build` writes the site to `dist/`.

## How it works

`src/collect.js` calls every source once and writes `public/data/snapshot.json`. The page shows that file at once, then `src/live.js` asks each source again from the visitor's browser whenever its time has come (`EVERY`, from five minutes to a day), and keeps the result in `localStorage`. So the data stays current even if nothing is published for weeks. If a source fails, its last good data stays; if it keeps failing, the page says so.

Sources must allow reads from other sites (CORS). `vite.config.ts` limits the page to the sources' own addresses.

## Paintings

`src/collection.js` holds a hand-picked list of CC0 paintings from the Cleveland Museum of Art. They are all published in `public/art/`, and the page picks the day's cover and one per section from the visitor's date. To add one, use a wide work without text or frames, check it behind the widgets, list its id in `THEMES` if it suits a section, then run `npm run paint`.

## Sections and motion

Each section is one screen: a painting (`app/Scene.tsx`) and chapters (`app/sections.tsx`). Changing chapter moves the camera over the painting. `app/motion.tsx` holds the [GSAP](https://gsap.com) reveals: mark an element with `data-drop` or `data-row` inside `Discover`. Nothing moves when the visitor prefers reduced motion.

GSAP's standard licence is free as long as visitors are not charged for access.

## Add a source

Write a test in `test/sources.test.js`, then add an entry to `src/sources.js` with an `id`, `name`, `home`, `url(now)` and a pure `parse(data, now)`. Then place its indicators or lists in a chapter in `app/sections.tsx`. New categories also go in `SECTION_OF` in `app/data.ts`.

## Glass

- `app/components/liquid-glass/` is copied verbatim. Do not edit it; use props and classes.
- `@ui-sdk` is pinned to the beta the kit was built on. Update both together.
- The glass paints `position: fixed` elements last, so never use one as a backdrop.
- Keep glass for controls and a few cards. Data panels are plain elements.

## Publish

The site runs on Cloudflare as static files (`wrangler.jsonc`). To publish by hand:

```bash
npx wrangler login
npm run collect
npm run deploy
```

`.github/workflows/publish.yml` does the same every hour. It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (from the "Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`. This only freshens the first figures a visitor sees; the page updates itself either way.

Check source terms first. Open-Meteo's free API, for example, is for non-commercial use, and CoinGecko requires attribution.
