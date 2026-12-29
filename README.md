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

`src/collect.js` calls every source once and writes `public/data/snapshot.json`. The page only reads that file, so visitors never call the APIs. If a source fails, its last good data stays on the page with a notice.

## Paintings

`src/art.js` holds a hand-picked list of CC0 paintings from the Cleveland Museum of Art. Each day the collector saves one for the cover and one per section in `public/data/art/`, so the page never calls the museum. To add one, use a wide work without text or frames, check it behind the widgets, and list its id in `THEMES` if it suits a section.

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

`.github/workflows/publish.yml` does the same every hour. It needs two repository secrets: `CLOUDFLARE_API_TOKEN` (from the "Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`. An open page checks for new data every five minutes.

The collector runs on GitHub because it needs about 50 ms of CPU and `sharp`; Cloudflare's free cron allows 10 ms.

Check source terms first. Open-Meteo's free API, for example, is for non-commercial use, and CoinGecko requires attribution.
