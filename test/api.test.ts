import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serve, json } from '../src/server/api.ts';
import type { ApiRuntime } from '../src/server/api.ts';
import { readConfig } from '../src/server/config.ts';

test('GET and HEAD share full cached responses and ignore irrelevant query parameters', async () => {
  const entries = new Map<string, Response>();
  const runtime: ApiRuntime = { config: readConfig(), cache: {
    async match(key) { return entries.get(key.url)?.clone(); },
    async put(key, response) { entries.set(key.url, response); },
  } };
  let loads = 0;
  const route: Parameters<typeof serve>[2] = { ttl: 300, queryKeys: ['node'], load: (_config, params) => {
    loads++;
    return { node: params.get('node') };
  } };
  const head = await serve(new Request('https://test/api/metrics?node=a&noise=1', { method: 'HEAD' }), runtime, route);
  assert.equal(await head.text(), '');
  assert.equal(head.headers.get('Cache-Control'), 'public, max-age=60, s-maxage=300');
  assert.match(head.headers.get('Server-Timing') ?? '', /^cache;desc=miss, upstream;dur=\d+\.\d$/);
  assert.equal([...entries.values()][0].headers.get('Server-Timing'), null);
  const get = await serve(new Request('https://test/api/metrics?noise=2&node=a'), runtime, route);
  assert.deepEqual(await get.json(), { node: 'a' });
  assert.equal(get.headers.get('Server-Timing'), 'cache;desc=hit');
  assert.equal(loads, 1);
  await serve(new Request('https://test/api/metrics?node=b'), runtime, route);
  assert.equal(loads, 2);
});

test('upstream timings are summed into Server-Timing on a miss only', async () => {
  const entries = new Map<string, Response>();
  const runtime: ApiRuntime = { config: readConfig(), cache: {
    async match(key) { return entries.get(key.url)?.clone(); },
    async put(key, response) { entries.set(key.url, response); },
  } };
  const route: Parameters<typeof serve>[2] = { ttl: 300, load: (_config, _params, timing) => {
    timing('db-wait', 10.04);
    timing('db-wait', 5.02);
    timing('db-query', 0.2, 'rows read 28');
    return { ok: true };
  } };
  const miss = await serve(new Request('https://test/api/metrics'), runtime, route);
  assert.match(miss.headers.get('Server-Timing') ?? '',
    /^cache;desc=miss, upstream;dur=\d+\.\d, db-wait;dur=15\.1, db-query;dur=0\.2;desc="rows read 28"$/);
  const hit = await serve(new Request('https://test/api/metrics'), runtime, route);
  assert.equal(hit.headers.get('Server-Timing'), 'cache;desc=hit');
});

test('method rejection, invalid queries and upstream failures are uncached', async (t) => {
  t.mock.method(console, 'error', () => {});
  let writes = 0;
  const runtime: ApiRuntime = { config: readConfig(), cache: { async match() { return undefined; }, async put() { writes++; } } };
  const route = { ttl: 600, load() { throw new Error('offline'); } };
  const post = await serve(new Request('https://test/api/event', { method: 'POST' }), runtime, route);
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('Allow'), 'GET, HEAD');
  const failed = await serve(new Request('https://test/api/event'), runtime, route);
  assert.equal(failed.status, 502);
  assert.equal(failed.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await failed.json(), { error: 'upstream unavailable' });
  const invalid = await serve(new Request('https://test/api/metrics'), runtime, {
    ttl: 300, load: () => json({ error: 'unknown metric' }, 0, 400),
  });
  assert.equal(invalid.status, 400);
  assert.equal(writes, 0);
});

test('cache failures do not prevent fresh responses', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const unavailable = async () => { throw new Error('cache unavailable'); };
  const response = await serve(new Request('https://test/api/aredn'), {
    config: readConfig(), cache: { match: unavailable, put: unavailable },
  }, { ttl: 900, load: () => ({ nodes: [], count: 0 }) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { nodes: [], count: 0 });
});

test('configuration shares defaults and validates geographic overrides and timezone', () => {
  assert.equal(readConfig().event.timeZone, 'America/Chicago');
  assert.equal(readConfig({ OKC_LAT_MIN: '35.2' }).aredn.latMin, 35.2);
  assert.equal(readConfig({ OK_LNG_MAX: '-95' }).brandmeister.lngMax, -95);
  for (const values of [{ OKC_LAT_MIN: '' }, { OK_LAT_MIN: 'NaN' }, { OKC_LAT_MAX: '34' }, { EVENT_TIMEZONE: 'invalid' }]) {
    assert.throws(() => readConfig(values));
  }
});
