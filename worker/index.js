// Serves the static site, plus the three live endpoints the pages fetch.
// wrangler.toml sets run_worker_first = ["/api/*"], so page requests are served
// straight from the asset store and never invoke this Worker.

import { fetchEvent, NO_EVENT } from '../src/lib/discord-event.mjs';
import { fetchNodes, OKC_BOX } from '../src/lib/aredn.mjs';
import { fetchRepeaters, OK_BOX } from '../src/lib/brandmeister.mjs';
import { isMetric, metricsResponse } from '../src/lib/metrics.mjs';

const EVENT_TTL = 600;
const AREDN_TTL = 900;
const BM_TTL = 3600;
const METRICS_TTL = 300;

const json = (body, ttl) =>
  Response.json(body, {
    headers: {
      'Cache-Control': ttl ? `public, max-age=60, s-maxage=${ttl}` : 'no-store',
      'Access-Control-Allow-Origin': '*',
    },
  });

// Wraps a handler in the edge cache so upstream is hit once per TTL per colo,
// not once per visitor.
async function cached(request, ctx, ttl, build, version) {
  const cache = caches.default;
  const url = new URL(request.url);
  if (version) url.searchParams.set('__cache_version', version);
  const key = new Request(url.toString(), { method: 'GET' });

  const hit = await cache.match(key);
  if (hit) return hit;

  const res = await build();
  if (res.ok && !res.headers.get('Cache-Control')?.includes('no-store')) {
    ctx.waitUntil(cache.put(key, res.clone()));
  }
  return res;
}

async function handleEvent(request, env, ctx) {
  return cached(request, ctx, EVENT_TTL, async () => {
    try {
      const { data } = await fetchEvent({
        inviteCode: env.DISCORD_INVITE_CODE,
        eventId: env.DISCORD_EVENT_ID,
        timeZone: env.EVENT_TIMEZONE,
      });
      return json(data, EVENT_TTL);
    } catch (err) {
      console.error('Discord fetch failed:', err);
      return json(NO_EVENT, 0);
    }
  });
}

// Fetches the worldmap feed and returns only the redacted OKC subset. The raw
// feed is never proxied through — src/lib/aredn.mjs drops everything outside its
// allowlist, so MAC addresses and LAN IPs stop here.
async function handleAredn(request, env, ctx) {
  return cached(request, ctx, AREDN_TTL, async () => {
    const box = {
      latMin: Number(env.OKC_LAT_MIN ?? OKC_BOX.latMin),
      latMax: Number(env.OKC_LAT_MAX ?? OKC_BOX.latMax),
      lonMin: Number(env.OKC_LON_MIN ?? OKC_BOX.lonMin),
      lonMax: Number(env.OKC_LON_MAX ?? OKC_BOX.lonMax),
    };
    try {
      return json(await fetchNodes(box), AREDN_TTL);
    } catch (err) {
      console.error('AREDN fetch failed:', err);
      return json({ error: 'upstream unavailable' }, 0);
    }
  });
}

// Requests Brandmeister's repeater-only feed, then filters coordinates to Oklahoma.
// The browser receives only Oklahoma repeaters, including their map coordinates.
// Cached for an hour: the register changes on the order of days, not minutes.
async function handleBrandmeister(request, env, ctx) {
  return cached(request, ctx, BM_TTL, async () => {
    const box = {
      latMin: Number(env.OK_LAT_MIN ?? OK_BOX.latMin),
      latMax: Number(env.OK_LAT_MAX ?? OK_BOX.latMax),
      lngMin: Number(env.OK_LNG_MIN ?? OK_BOX.lngMin),
      lngMax: Number(env.OK_LNG_MAX ?? OK_BOX.lngMax),
    };
    try {
      return json(await fetchRepeaters(box), BM_TTL);
    } catch (err) {
      console.error('Brandmeister fetch failed:', err);
      return json({ error: 'upstream unavailable' }, 0);
    }
  }, 'ok-repeaters-map-v3');
}

// Node health timeseries out of Turso. Cached for the full poll interval: the
// pollers only write every 5 minutes, so a shorter TTL just buys repeat reads
// of identical rows.
//
// Every shape is multi-node. `node` is optional and narrows to one; omitting it
// returns all of them. `series` is checked against the METRICS allowlist before
// any query runs, so the public endpoint cannot be pointed at arbitrary keys.
//
//   /api/metrics                     snapshot of every node
//   /api/metrics?node=X              snapshot of one
//   /api/metrics?series=soc_temp     history, one series per node
//   /api/metrics?nodes=1             just the roster
async function handleMetrics(request, env, ctx) {
  const params = new URL(request.url).searchParams;
  const series = params.get('series');

  // Checked before the cache so a bad key is never stored.
  if (series && !isMetric(series)) return json({ error: 'unknown metric' }, 0);

  return cached(request, ctx, METRICS_TTL, async () => {
    try {
      return json(await metricsResponse(env, params), METRICS_TTL);
    } catch (err) {
      console.error('Turso query failed:', err);
      return json({ error: 'upstream unavailable' }, 0);
    }
  });
}

const ROUTES = {
  '/api/event': handleEvent,
  '/api/aredn': handleAredn,
  '/api/brandmeister': handleBrandmeister,
  '/api/metrics': handleMetrics,
};

export default {
  async fetch(request, env, ctx) {
    const handler = ROUTES[new URL(request.url).pathname];
    if (!handler) return env.ASSETS.fetch(request);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    return handler(request, env, ctx);
  },
};
