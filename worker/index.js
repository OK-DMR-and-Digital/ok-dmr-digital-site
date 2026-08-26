// Serves the static site, plus /api/event for the live Discord event.
// wrangler.toml sets run_worker_first = ["/api/*"], so page requests are served
// straight from the asset store and never invoke this Worker.

import { fetchEvent, NO_EVENT } from '../src/lib/discord-event.mjs';

const CACHE_SECONDS = 600;

async function handleEvent(request, env, ctx) {
  const cache = caches.default;
  const cacheKey = new Request(new URL('/api/event', request.url), { method: 'GET' });

  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  let payload = NO_EVENT;
  try {
    const { data } = await fetchEvent({
      inviteCode: env.DISCORD_INVITE_CODE,
      eventId: env.DISCORD_EVENT_ID,
      timeZone: env.EVENT_TIMEZONE,
    });
    payload = data;
  } catch (err) {
    // Discord is unreachable. Return NO_EVENT rather than an error status: the
    // page already has the committed snapshot rendered and simply keeps it.
    console.error('Discord fetch failed:', err);
    return Response.json(NO_EVENT, {
      headers: { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' },
    });
  }

  const res = Response.json(payload, {
    headers: {
      'Cache-Control': `public, max-age=60, s-maxage=${CACHE_SECONDS}`,
      'Access-Control-Allow-Origin': '*',
    },
  });
  ctx.waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/event') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      return handleEvent(request, env, ctx);
    }

    return env.ASSETS.fetch(request);
  },
};
