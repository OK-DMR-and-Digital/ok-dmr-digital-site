// Serves the static site, plus the two live endpoints the pages fetch.
// wrangler.toml sets run_worker_first = ["/api/*"], so page requests are served
// straight from the asset store and never invoke this Worker.

import { fetchEvent, NO_EVENT } from '../src/lib/discord-event.mjs';
import { fetchNodes, OKC_BOX } from '../src/lib/aredn.mjs';

const EVENT_TTL = 600;
const AREDN_TTL = 900;

const json = (body, ttl) =>
  Response.json(body, {
    headers: {
      'Cache-Control': ttl ? `public, max-age=60, s-maxage=${ttl}` : 'no-store',
      'Access-Control-Allow-Origin': '*',
    },
  });

// Wraps a handler in the edge cache so upstream is hit once per TTL per colo,
// not once per visitor.
async function cached(request, ctx, ttl, build) {
  const cache = caches.default;
  const key = new Request(new URL(request.url).toString(), { method: 'GET' });

  const hit = await cache.match(key);
  if (hit) return hit;

  const res = await build();
  if (res.ok) ctx.waitUntil(cache.put(key, res.clone()));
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

const ROUTES = {
  '/api/event': handleEvent,
  '/api/aredn': handleAredn,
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
