# OK DMR & Digital

An Astro site for the OK DMR & Digital group (Oklahoma City metro). Static output,
React islands only where something actually needs to be interactive.

The design direction is **topographic** — sand and moss, contour-line hero, rounded cards,
light and dark. It was picked from four explored variations; see [Design history](#design-history).

## What is real and what is not

The group is an **informal monthly meetup with a Discord**, and the site is written to
say exactly that. Confirmed with the group: there are no on-air nets, no club-owned
repeaters, no formal membership, no club callsign or email, and no loaner radios,
classes or battery backup. Copy that implied otherwise has been removed rather than
softened — see the "Cut the invented claims" commits.

**Real:** group name, service area, meeting day/time/venue, Discord invite and guild ID,
Telegram link, the recurring Discord event, the Oklahoma Brandmeister talkgroup numbers
(`3140`, `31400`–`31408` — public network data), and both live feeds (Brandmeister
repeaters, AREDN nodes).

**Still placeholder:**

- the `github` URL in `links` — still `example`, and not currently rendered
- `/get-started` claims a free quarterly study class, a self-hosted exam session and
  `mailto:info@example.org`, none of which exist — that page has not had its pass yet
- `meshSettings` — Meshtastic region/preset/channel/PSK are confirmed defaults, but
  `Frequency slot: 20` is non-default and unsourced, and the MeshCore parameters have
  not been checked against anything

**Deliberately not listed:** there is no analog FM repeater register. The group owns no repeaters,
and RepeaterBook — the obvious source — moved to token auth in March 2026 with terms
prohibiting "public directories, maps, or competing services". `/voice` points at
RepeaterBook's own site instead.

## Running it

```bash
npm run dev      # http://localhost:4321
npm run build    # static output to dist/
```

`node_modules` is already installed.

## Pages

The three network pages are organised **by mode**, not by concern. An earlier structure
split them across `/network` (what exists) and `/settings` (how to configure it), which
meant every mode's content lived in two places; both pages are gone and each mode page is
now self-contained. The taxonomy is unlicensed / licensed voice / licensed data.

- `/` — hero, the four modes, when we meet, FAQ
- `/mesh` — Meshtastic + MeshCore, RF parameter tabs, siting, hardware pointer
- `/voice` — analog FM primer → DMR, Oklahoma talkgroups, DMR IDs, live Brandmeister table
- `/aredn` — what AREDN is, naming conventions, live AREDN node table
- `/get-started` — steps, hardware buying guide, licence tracks, FAQ
- `/about` — informal group introduction, meetups, Discord and Telegram

FM and DMR share `/voice` because they are the same bands, the same licence and usually
the same radio. FM has no live register (see above), so it is a guide that leads into DMR,
which carries the real data.

## Theming

Light and dark. Every colour is a CSS custom property defined on `:root`, overridden under
both `prefers-color-scheme: dark` and `[data-theme='dark']` so the OS setting and the manual
toggle both win in the right order. An inline script in `<head>` stamps `data-theme` before
first paint, so a stored dark choice never flashes light. The toggle keeps both icons in the
DOM and lets CSS pick — no JS needed to render it correctly.

Dark neutrals are warm charcoal, deliberately **not** green-tinted; moss is an accent
colour only.

## Rebranding

**Edit one file: `src/data/site.ts`.** Group name, region, links, meeting details,
talkgroups, mesh RF settings, devices, FAQ — all of it lives there, and every page
reads from it. Nothing is hardcoded in a template except prose, and prose lives in
`src/content/pages/*.mdx` (MDX content collections).

Grep for `TODO` in `site.ts` to find everything still needing real data.

## Interactivity

React islands, hydrated only where needed (`client:load` / `client:visible`). Everything
else ships as static HTML with zero JS.

- **`SettingsTabs`** — Meshtastic ⇄ MeshCore, with copy-to-clipboard.
- **`Faq`** — accordion.

## Discord event integration

Ported from [austinmesh/www](https://github.com/austinmesh/www) — the pattern you liked.

```
src/lib/discord-event.mjs          fetches and shapes the event — one copy
worker/index.js                    serves it live at /api/event
scripts/update-discord-event.mjs   refreshes the snapshot; runs as `prebuild`
src/data/event.json                the snapshot, rendered at build time
src/components/EventDialog.astro   renders it, then refreshes from /api/event
```

Two layers, and the order matters:

1. **Server-rendered from `src/data/event.json`.** The header banner and the modal are in
   the HTML before any JavaScript runs. This is what a visitor sees at first paint, and
   what they see with JS disabled.
2. **Refreshed from `/api/event`.** After the page is interactive, a deferred module script
   fetches the live event from the Worker and patches the already-rendered nodes in place.

There is **no scheduled GitHub Action**. The snapshot is refreshed by the `prebuild` hook,
so every Cloudflare deploy fetches the current event as part of building — nothing commits
to `main` on a timer. The hook is fail-open: if Discord is unreachable it warns, keeps the
committed snapshot and lets the build finish, so an outage at Discord cannot break a
deploy. The committed `event.json` is what `npm run dev` uses and the last-resort fallback
if a build cannot reach Discord.

The fetch is deliberately non-blocking: it is a `type="module"` script (deferred by
default) wrapped in `requestIdleCallback`, it never runs before paint, and every failure
path returns early and leaves the server-rendered content alone. The header cannot be held
up by Discord being slow or down, because the header never waits for it.

The Worker caches Discord's response at the edge for 10 minutes, so traffic does not hit
Discord per-visitor. The `fetchEvent`/`shapeEvent` logic lives in **one** module imported
by both the Worker and the update script — the JSON shape is not defined twice.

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

`/voice` has a collapsed, searchable section listing Brandmeister repeaters with reported
locations inside Oklahoma, fetched
**live** when expanded — same shape as the AREDN table below.

```
src/lib/brandmeister.mjs                 fetch + filter + project — one copy
worker/index.js                          serves it live at /api/brandmeister
scripts/update-brandmeister.mjs          refreshes the snapshot; runs as `prebuild`
src/data/brandmeister.json               that snapshot — source of truth
src/pages/brandmeister.json.ts           serves it at /brandmeister.json
src/components/BrandmeisterTable.astro   <details> + vanilla JS, no framework
```

**The browser fetches our Worker, not Brandmeister.** The Worker reduces the worldwide
repeater feed at the edge and caches the result for an hour. Both the Worker and snapshot
updater request `https://api.brandmeister.network/v2/device/?repeater=1`. Brandmeister
excludes hotspots and returns repeaters seen in the last seven days (the unfiltered
endpoint covers only the last day). See the
[official API specification](https://api.brandmeister.network/api-docs?api-docs.json).

We do not apply a local ID-length or prefix filter. Our shared reducer requires a
nonblank callsign and valid reported coordinates inside Oklahoma. The browser validates
the response structure and renders the filtered rows without checking ID length.

The geographic check uses a bounding box followed by the committed Census boundary in
`src/data/oklahoma-boundary.json`. It is GeoJSON converted from the **2025 Census
1:500,000 state KML**, selecting `STATEFP=40`, retaining every exterior/interior ring
and longitude/latitude coordinate, and discarding altitude. The source URL, vintage,
scale, and conversion notes are embedded in the asset. No Census request is made at
build time or at runtime. Source archive:
[2025 state boundaries](https://www2.census.gov/geo/tiger/GENZ2025/kml/cb_2025_us_state_500k.zip).

The default bounding box encloses the full boundary, including its small deviations
past 37° N and 103° W. `OK_LAT_MIN` / `OK_LAT_MAX` / `OK_LNG_MIN` / `OK_LNG_MAX` can narrow
the area in the Worker or snapshot script; widening them cannot admit out-of-state
sites. Points on the Census boundary are included, points inside polygon holes are
excluded. This is a geographic listing based on self-reported device locations and a
cartographic boundary, not a guarantee of location accuracy or on-air status.

`project()` carries the six table fields plus numeric `lat` and `lng` for the map.
`status` is omitted because its on-air/offline meaning has not been verified. Both
`/api/brandmeister` and `/brandmeister.json` retain the `{ fetchedAt, count, repeaters }`
response shape. The map deployment uses a new cache version to bypass older responses
without coordinates.

Malformed non-array upstream responses throw, allowing the updater to preserve the
previous snapshot and the browser to use its fallback. A valid empty array remains a
valid empty list. The Brandmeister edge-cache key is versioned independently of the
other feeds, so this deployment bypasses responses cached from the older unfiltered
upstream request.

The snapshot is committed **once**, in `src/data/`. It is imported at build time for the
row count in the collapsed summary, and a static endpoint re-emits it at
`/brandmeister.json` for the fallback to fetch. If `/api/brandmeister` is unreachable the
table falls back to that snapshot and says so in the caption.

The old `update-brandmeister.sh` reimplemented the bounding box and the projection in `jq`.
It is gone: the script and the Worker now share `src/lib/brandmeister.mjs`, so the snapshot
and the live response cannot drift apart in shape, and `curl`/`jq` are no longer needed.

### Repeater map

The expandable section loads Leaflet 1.9.4 and its CSS only when opened. The map and
table use the same fetched data and search results. The map starts at Oklahoma;
**Fit results** zooms to matches and **Reset to Oklahoma** restores the statewide view.
Markers at identical coordinates share a popup listing each repeater. Missing
coordinates leave the table row available. Map or tile failures do not disable the table.

Standard OpenStreetMap tiles stay light in both site themes, retaining streets and POIs.
Tiles load directly from `tile.openstreetmap.org` with visible attribution and normal
browser caching; there is no prefetch or offline download. The tile URL and attribution
are defined in `src/scripts/brandmeister-map.mjs`. Follow the
[OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/).

### Checking repeater changes

`npm test` runs deterministic upstream-query, geography, snapshot-contract, and Worker-cache
tests. `npm run build` refreshes the committed feed snapshots before building; inspect
the diff and retain only intentional snapshot changes. To build without refreshing
feeds, use `npm exec astro build`.

For a repeater update, run `node scripts/update-brandmeister.mjs` with upstream access
and confirm it reports a successful write. Refresh from upstream so the snapshot contains current coordinates as well as table data. In the browser, verify
live loading, saved-snapshot fallback, both-source failure and retry, search, empty
results, and the collapsed count. Check mobile and both themes. After deployment,
verify the live and static endpoints and confirm the versioned Worker cache is used.

## AREDN node list

`/aredn` has a collapsed section listing AREDN nodes in the OKC metro, fetched **live**
when expanded — same pattern as the Brandmeister table.

```
src/lib/aredn.mjs                fetch + filter + redact — one copy
worker/index.js                  serves it live at /api/aredn
scripts/update-aredn.mjs         refreshes the fallback snapshot; runs as `prebuild`
src/data/aredn.json              that snapshot, rendered server-side
src/components/ArednTable.astro  renders it, then swaps in live data on expand
```

**Both feeds go through our Worker.** In addition to reducing payload size, the AREDN
route redacts sensitive fields: across ~2500 nodes it carries interface **MAC
addresses** (2132 nodes), **private LAN IPs** like `192.168.1.161` (1172 nodes),
coordinates to about a metre, uptime and peer hostnames. Handing that to visitors would
publish home router addresses for people who never agreed to it.

So `/api/aredn` fetches the feed at the edge and returns only the reduced subset. `project()`
in `src/lib/aredn.mjs` is an **allowlist** — node name, model, firmware, RF status and
channel, grid square, gateway/supernode flags, a link *count*, and a last-seen date.
Anything not named there is dropped, so a new upstream field cannot leak by default.
Location is the 6-character grid square only, about a 3 × 4 mile box; lat/lon never leave
the Worker.

That also shrinks 4.4 MB of upstream JSON to ~15 KB on the wire, and the response is cached
at the edge for 15 minutes so the worldmap is hit once per colo rather than once per
visitor.

Same two layers as the event: the committed snapshot renders server-side, so the table has
rows before any JavaScript and still works with JS off; expanding the section swaps in live
data, and any failure leaves the snapshot in place.

Widen or move the box with `OKC_LAT_MIN` / `OKC_LAT_MAX` / `OKC_LON_MIN` / `OKC_LON_MAX` —
as Worker vars in `wrangler.toml`, or env vars for the script. The default covers OKC,
Norman, Edmond, Moore and Yukon; Oklahoma statewide is ~102 nodes.

## Deploying

**Cloudflare Workers Static Assets**, at `https://okdmr.chrisgibson.dev`. Config is
`wrangler.toml`; the Worker itself is `worker/index.js`.

Deploys run through **Cloudflare's own Git integration (Workers Builds)** — not a GitHub
Action — so there is no API token in GitHub secrets and no deploy workflow to maintain.
Cloudflare watches `main` and builds on push.

Connect it once, in the dashboard under **Workers & Pages → ok-dmr-digital-site → Settings → Builds**:

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |
| Production branch | `main` |

The Worker's name in the dashboard and `name` in `wrangler.toml` must match. Workers
Builds named the Worker `ok-dmr-digital-site` after the repo when it was connected, and
the **CI name wins**: when the two disagreed, the build logged

```
[WARNING] Failed to match Worker name. Your config file is using the Worker name
"okdmr", but the CI system expected "ok-dmr-digital-site". Overriding using the CI
provided Worker name.
```

and deployed under the CI name anyway (it will also offer to open a PR fixing the
config). So a mismatch is a warning rather than a failed build — but `wrangler deploy`
run by hand from a laptop would target the *other* name, which is why the config now
says `ok-dmr-digital-site`.

`okdmr.chrisgibson.dev` is declared as a custom domain in `wrangler.toml`, so Cloudflare
creates the DNS record on first deploy. `chrisgibson.dev` is already a zone on the account,
which is what makes that work without touching DNS by hand.

## Local development

```bash
npm run dev          # Astro dev server, with stand-ins for all three /api/* routes
npm run dev:worker   # builds, then runs the real Worker under wrangler
```

Use `npm run dev` for essentially everything — HMR, fast reloads, and `/api/event`,
`/api/aredn` and `/api/brandmeister` all answer with live upstream data. They are Vite dev
middleware defined in `astro.config.mjs`, marked `apply: 'serve'`, so they exist only while
the dev server is running: nothing is emitted to `dist/` and production is served by
`worker/index.js`. Each one calls the same `src/lib/*.mjs` module the Worker calls, so the
JSON is identical, and they cache for 60s so editing a component does not hammer upstream.

Use `npm run dev:worker` when the thing you are changing **is** the Worker — routing,
response headers, the edge cache, `run_worker_first` behaviour. That runs the real
`worker/index.js` under `workerd` and is the only way to test it, but there is no HMR and
you must rebuild to see markup changes.

What the dev middleware does **not** cover: it is a plain Node handler, so it does not
exercise the Worker's `caches.default` usage, its `Cache-Control` headers, or its
GET/HEAD/405 method handling. Those need `dev:worker`.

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

- Search (Austin Mesh uses Pagefind)
- Real images/logo
