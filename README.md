# OK DMR & Digital

An Astro site for the OK DMR & Digital group (Oklahoma City metro). Static output,
React islands only where something actually needs to be interactive.

The design direction is **topographic** — sand and moss, contour-line hero, rounded cards,
light and dark. It was picked from four explored variations; see [Design history](#design-history).

## What is real and what is not

**Real:** club name, service area, meeting day/time/venue, Discord invite and guild ID,
Telegram link, the recurring Discord event, and the Oklahoma Brandmeister talkgroup numbers
(`3140`, `31400`–`31408` — public network data).

**Still placeholder — every one is marked `TODO` in `src/data/site.ts`:**

- `callsign` — still `N0CALL`, the reserved example callsign
- `email`, and the `github` / `map` / `donate` URLs in `links`
- the entire `repeaters` register — site names, frequencies, offsets, tones, DMR IDs
- the entire `nets` schedule
- `stats` — node/member/coverage counts
- talkgroup `slot` and `kind` columns — the numbers are right, but timeslot and
  static/dynamic are set per repeater and need checking against the club codeplug
- the `about` page timeline

## Running it

```bash
npm run dev      # http://localhost:4321
npm run build    # static output to dist/
```

`node_modules` is already installed.

## Pages

- `/` — hero, the four modes, nets, how to join, FAQ, meeting CTA
- `/network` — filterable repeater/backbone register (with callsign + DMR ID), coverage
  map slot, mode explainers, networks we plug into
- `/get-started` — steps, hardware buying guide, licence tracks, FAQ
- `/settings` — Meshtastic/MeshCore RF parameters, DMR codeplug, talkgroup table,
  AREDN conventions
- `/about` — values, timeline, contact, support/donate

## Theming

Light and dark. Every colour is a CSS custom property defined on `:root`, overridden under
both `prefers-color-scheme: dark` and `[data-theme='dark']` so the OS setting and the manual
toggle both win in the right order. An inline script in `<head>` stamps `data-theme` before
first paint, so a stored dark choice never flashes light. The toggle keeps both icons in the
DOM and lets CSS pick — no JS needed to render it correctly.

Dark neutrals are warm charcoal, deliberately **not** green-tinted; moss is an accent
colour only.

## Rebranding

**Edit one file: `src/data/site.ts`.** Club name, callsign, region, links, meeting details,
repeaters, nets, mesh RF settings, devices, FAQ — all of it lives there, and every page
reads from it. Nothing is hardcoded in a template except prose, and prose lives in
`src/content/pages/*.mdx` (MDX content collections).

Grep for `TODO` in `site.ts` to find everything still needing real data.

## Interactivity

React islands, hydrated only where needed (`client:load` / `client:visible`). Everything
else ships as static HTML with zero JS.

- **`NetStatus`** — computes the next occurrence of each weekly net in the visitor's local
  timezone and counts down to it. Renders a neutral placeholder on the server so there's no
  hydration mismatch.
- **`RepeaterTable`** — filter by mode, free-text search across name/frequency/site.
- **`SettingsTabs`** — Meshtastic ⇄ MeshCore, with copy-to-clipboard.
- **`Faq`** — accordion.

## Discord event integration

Ported from [austinmesh/www](https://github.com/austinmesh/www) — the pattern you liked.

```
scripts/update-discord-event.sh              fetches the guild's next scheduled event
src/data/event.json                          the result, committed to the repo
src/components/EventDialog.astro             renders it at build time
.github/workflows/update-discord-event.yml   runs the script hourly and commits
```

The event is baked into the HTML **at build time**, so the banner and modal cost zero
client-side JavaScript beyond a single `showModal()` call.

**No bot and no secret required.** Discord returns a scheduled event unauthenticated if
you ask for it by ID alongside a valid invite code:

```
GET /api/v10/invites/{code}?guild_scheduled_event_id={id}
```

Both values are already the script's defaults and are public anyway. Override with repo
variables `DISCORD_INVITE_CODE` / `DISCORD_EVENT_ID` if they change. Needs `curl`, `jq`
and `node`.

The tracked event is **recurring** (third Saturday), and Discord resolves a recurrence rule
to its next occurrence, so one event feeds the site indefinitely. The trade-off versus a
bot: this pins one event by ID rather than listing the guild, so a **one-off** extra event
will not appear. Switch back to a bot token and `/guilds/{id}/scheduled-events` if that
matters.

If nothing is scheduled, the dialog falls back to the standing meeting from `site.ts`
rather than saying the calendar is empty.

## Brandmeister repeater list

`/network` has a collapsed section listing every Brandmeister repeater in Oklahoma, fetched
**live from the browser** when expanded.

```
src/components/BrandmeisterTable.astro   <details> + vanilla JS, no framework
src/data/brandmeister.json               the fallback snapshot (177 rows) — source of truth
src/pages/brandmeister.json.ts           serves it at /brandmeister.json
scripts/update-brandmeister.sh           refreshes the snapshot
```

The snapshot is committed **once**, in `src/data/`. It is imported at build time for the
row count in the collapsed summary, and a static endpoint re-emits it at
`/brandmeister.json` for the browser fallback to fetch. It used to be two committed copies
kept in sync by a `cp` — deriving the served file removes the chance of drift.

The API sends `Access-Control-Allow-Origin` reflecting the caller, so a browser call works.
There is no server-side filter — `?state=` returns 400 — so it pulls all ~33,000 repeaters
worldwide (9.8 MB raw, **1.2 MB gzipped**) and filters to an Oklahoma bounding box client
side. That is why it is behind a collapsed section: nobody pays that download unless they
ask. Filtering is geographic rather than by the `3140` ID prefix, because plenty of
repeaters sitting in Oklahoma carry an ID issued elsewhere — prefix finds ~90, the bounding
box finds 177.

If the API is unreachable it falls back to the committed snapshot and says so in the
caption. `status` (3 or 4) is fetched but never rendered — the mapping to on-air/offline is
unconfirmed, and guessing would put a wrong badge on 125 repeaters.

## Deploying

Static output — `npm run build` emits `dist/`. Drops onto Cloudflare Workers Static Assets
(what Austin Mesh uses), Cloudflare Pages, Netlify or anything that serves files.

## Design history

Four directions were explored. `01-terminal` and `02-fieldmanual` were cut early. The
finalists:

| | Direction | Feel | Architecture |
|---|---|---|---|
| **topo** (chosen) | Outdoor / topographic | Sand and moss, contour-line hero, rounded cards. Light + dark | MDX content collections |
| **signal** | Modern product | Warm near-black, flat signal orange, hairline rules, square corners. No gradients | Plain `.astro` pages + React islands |

Topo is the more welcoming to a non-technical visitor; signal reads more like a modern
product site.

What survives of `signal` is its palette, at **`archive/signal-theme.css`** — a swatch
sheet, imported by nothing. Colours the original left hardcoded in component rules are
promoted to custom properties there so the theme is complete on its own.

Everything else about the variation is in git history rather than the working tree:
`04-signal/` at commit `5f197ac`, `archive/04-signal/` at `72f172f`. Two things worth
knowing are in there if it's ever revisited:

- **`CoverageEstimator`** — an antenna-height slider driving a 4/3-earth radio horizon
  calculation against each site. Real formula, `d(mi) ≈ 1.415 · √h(ft)`. The live site has
  no equivalent; worth porting if the coverage question comes up.
- Signal was **dark-only**. Reviving it as the site theme means building the light half
  from scratch, since topo ships both.

## Not built yet

- Live map embed — `/network` has a placeholder slot with the iframe left out so pages
  render without an external call
- Search (Austin Mesh uses Pagefind)
- Real images/logo
