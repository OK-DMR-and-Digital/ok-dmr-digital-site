# OK DMR & Digital

Astro site for an informal monthly meetup in the Oklahoma City metro. Public pages
are prerendered; four Astro API endpoints supply live data. React islands handle
settings, FAQ, and temperature charts.

## Run and verify

Use Node 24.11 or newer within Node 24 (see `.node-version`).

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
npm run preview
```

The Cloudflare adapter runs the same endpoints in local workerd during development
and production. `dev:worker` builds and starts Wrangler directly. The adapter
build also starts a local workerd process for prerendering.

All application modules, snapshot scripts, and tests use TypeScript. Node executes
scripts and tests with native type stripping; imports name their `.ts` extension.
`build` runs `astro check` and the separate Node TypeScript project before emitting
assets. No standalone Worker project remains. `npm run types` regenerates binding
declarations without adding Worker globals to browser code; the runtime boundary
declares only the platform APIs it consumes. TypeScript 6 is pinned to match the
Astro checker's supported majors.

`npm run test:browser` runs Chrome regression checks against the running development
server. Set `TEST_BASE_URL` to its URL (default `http://127.0.0.1:4322`), or to a
built preview for production verification. Install Google Chrome, or adjust the
Playwright channel for your environment. These tests stub external services.

The meetup snapshot refreshes itself: `.github/workflows/refresh-event.yml` runs
every Sunday, commits `src/data/event.json` only when Discord returns something
different, and that commit deploys. Because the meetup is a recurring Discord
event, the next occurrence appears the morning after each one. A snapshot whose
meetup has already passed renders the standing meeting instead of a stale date,
so a missed or failed run cannot put a past date on the page.

An ordinary build never refreshes snapshots. Run `npm run data:refresh` explicitly,
or `npm run build:fresh` to refresh before building. Each updater validates its
response and atomically replaces its snapshot. A fetch, validation, or write failure
exits nonzero, preserves the prior file, and stops `build:fresh`. Review snapshot
diffs before committing. Successful earlier refreshes are not rolled back if a
later feed fails.

## Find a browser feature in the source

The six pages use an Astro MDX content collection. Start with the file below;
`src/pages/[...slug].astro` renders that collection using `BaseLayout.astro`.
Navigation order, titles, and descriptions are in the MDX frontmatter.

| URL or feature | Source |
| --- | --- |
| Home | `src/content/pages/index.mdx` |
| Mesh / managed nodes | `src/content/pages/mesh.mdx`, `src/components/MeshNodeTable.astro` |
| Voice / repeaters | `src/content/pages/voice.mdx`, `src/components/brandmeister/RepeaterDirectory.astro` |
| Repeater map | `src/components/brandmeister/repeater-map.ts` and adjacent CSS |
| AREDN directory | `src/content/pages/aredn.mdx`, `src/components/ArednDirectory.astro` |
| Getting started | `src/content/pages/get-started.mdx` |
| About | `src/content/pages/about.mdx` |
| Navigation / hero / footer | `src/layouts/BaseLayout.astro` |
| Meetup dialog | `src/components/EventDialog.astro` |
| Temperature history | `src/components/NodeMetrics.tsx` and adjacent CSS |
| Radio settings / FAQ | `src/components/SettingsTabs.tsx`, `Faq.tsx` |
| Theme tokens / shared utilities | `src/styles/global.css` |
| Live request handlers | `src/pages/api/` |

Authored group identity, links, meeting details, modes, managed nodes, talkgroups,
radio settings, hardware suggestions, steps, and FAQ records live in named exports
in `src/data/site.ts`. Edit prose in the MDX pages. Generated fallback files are
`src/data/event.json`, `aredn.json`, and `brandmeister.json`; update them through
`scripts/update-*.ts`, not by hand.

The group does not operate the repeaters or AREDN nodes in the public directories.
Meshtastic frequency slot 20 and the MeshCore parameters remain unverified content;
do not treat them as established facts or change them during structural refactoring.

## API and runtime boundary

`src/pages/api/*.ts` owns routing and service selection. `src/server/api.ts`
uses standard Request/Response objects for method handling, JSON responses, cache
keys, and failure behavior. `src/lib/` owns upstream fetching, projections,
geography, and metrics SQL. None of those modules imports Cloudflare APIs.

`src/server/cloudflare.ts` is the runtime boundary. Middleware obtains plain
configuration and a narrow cache interface there. Only that boundary accesses
Cloudflare environment bindings, `caches.default`, and `waitUntil`. Asset serving
belongs to the official Astro adapter and Wrangler configuration. Replacing the
host would require a replacement adapter/boundary, not changes to feed processing.
No second hosting implementation is maintained.

We retain the Cloudflare Cache API rather than adopting Astro's experimental CDN
cache provider. Cache read/write failures allow fresh responses. Keys include only
relevant query parameters, and GET/HEAD share a full cached response; HEAD sends no
body. Cache contents are disposable and local to a Cloudflare data center.

| Endpoint | Edge lifetime | Payload / behavior |
| --- | --- | --- |
| `/api/event` | 600 seconds | Discord scheduled event, or `{ hasEvent: false }` |
| `/api/aredn` | 900 seconds | `{ fetchedAt, count, nodes }` |
| `/api/brandmeister` | 3600 seconds | `{ fetchedAt, count, repeaters }` |
| `/api/metrics` | 300 seconds | Latest nodes, roster, or metric history |

Successful responses allow 60 seconds of browser caching and public CORS access.
Unsupported methods return 405 with `Allow: GET, HEAD`; an unknown metric returns
400; upstream failure returns 502; invalid service configuration returns 503.
Errors use `Cache-Control: no-store`. Upstream requests, including response-body
reads, have a ten-second timeout. Browsers retain saved directory/event data on
failed live requests.

Metrics query parameters are `node`, `series`, `hours` (clamped to 1–720, default
24), and `nodes` (roster mode). The roster lists all reporting nodes; other modes
can select one node. Counter rates are differenced separately per node, excluding
resets. The database schema and poller are outside this maintenance change.

## Configuration

`src/server/config.ts` defines defaults and validates overrides. Runtime values
come from Wrangler `[vars]` and secrets; local secrets belong in the gitignored
`.dev.vars`. Snapshot scripts read process environment overrides. No TOML or
secret-file parsing is implemented by application code.

| Name | Purpose |
| --- | --- |
| `DISCORD_INVITE_CODE`, `DISCORD_EVENT_ID` | Public invite and tracked scheduled event |
| `EVENT_TIMEZONE` | Event display timezone; default America/Chicago |
| `OKC_LAT_MIN/MAX`, `OKC_LON_MIN/MAX` | AREDN OKC metro box |
| `OK_LAT_MIN/MAX`, `OK_LNG_MIN/MAX` | Brandmeister box, additionally limited by Oklahoma geometry |
| `TURSO_URL` | Metrics database HTTP endpoint |
| `TURSO_TOKEN` | Secret read-only database token |

Copy `.dev.vars.example` to `.dev.vars` for local metrics access. Without a token,
Astro development serves clearly isolated fixture metrics from
`src/lib/metrics-dev.ts`. Production builds never substitute fixture data.
Set production secrets with `wrangler secret put TURSO_TOKEN`.

## Feeds and maps

Brandmeister uses its repeater-only query
`https://api.brandmeister.network/v2/device/?repeater=1`. There is no local
six-digit ID filter. Callsign and coordinates are checked against a bounding box
and the committed Census Oklahoma geometry. Geometry provenance is embedded in
`src/data/oklahoma-boundary.json`; it is never fetched during a build.
`/brandmeister.json` remains a static download of the saved repeater snapshot.

AREDN projects an explicit public field allowlist. Coordinates, MAC addresses,
private addresses, and peer records are excluded; published grid squares are
limited to six valid characters. Invalid feed envelopes cannot replace a saved list.

Both directories render snapshot rows in initial HTML and refresh when expanded.
The repeater directory and map consume the same filtered rows. Leaflet, map CSS,
and tiles load only after expansion. Standard light OpenStreetMap tiles retain
streets and POIs in both themes. Keep attribution visible and follow the
[OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).
Preserve the approved trackpad pinch divisor of 150 and per-frame clamp of 0.35;
a real Chrome/macOS trackpad check is still needed when gesture behavior changes.

The event dialog refreshes during browser idle time. Same-ID edits and event/no-event
transitions are supported; updates received while open apply after closing.
Temperature requests wait until the corresponding node row is expanded.

## Deployment

Cloudflare Workers Builds watches `main`. Dashboard settings:

| Setting | Value |
| --- | --- |
| Worker name | `ok-dmr-digital-site` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Production branch | `main` |
| Root directory | `/` |

`wrangler.toml` declares the name, custom domain, variables, and asset routing.
The adapter generates `dist/client/` assets and `dist/server/` Worker output,
plus `.wrangler/deploy/config.json` to point Wrangler at the built configuration.
Always build before deploying; do not manually deploy the old Worker entrypoint.
Only `/api/*` uses worker-first routing. No KV, D1, or image-service binding is
needed; Astro sessions are disabled.

Nonproduction builds upload preview versions. A version in Version History does
not imply it receives production traffic; check Active deployment. Keep Cloudflare
account access, registrar access, DNS records, and Turso credentials recoverable
outside the deployment. A static emergency copy of `dist/client/` retains page and
directory snapshots but does not provide live APIs or metrics history.
