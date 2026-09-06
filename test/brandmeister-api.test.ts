import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serve } from '../src/server/api.ts';
import { readConfig } from '../src/server/config.ts';
import { fetchRepeaters } from '../src/lib/brandmeister.ts';
import type { RepeaterFeed } from '../src/lib/brandmeister.ts';

test('Brandmeister bypasses legacy cache entries, caches corrected data and reuses it', async (t) => {
  const url = 'https://example.test/api/brandmeister';
  const entries = new Map([
    [url, Response.json({ repeaters: [{ id: '3140090' }] })],
    [url + '?__cache_version=ok-repeaters-query-v2', Response.json({ count: 0, repeaters: [] })],
  ]);
  const keys: string[] = [];
  const cache = {
    async match(request: Request) {
      keys.push(request.url);
      return entries.get(request.url)?.clone();
    },
    async put(request: Request, response: Response) { entries.set(request.url, response); },
  };
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json([
    { id: 314007, callsign: 'AE5DN', lat: 36.10849, lng: -97.19637 },
    { id: 315075, callsign: 'ARKANSAS', lat: 35.9495, lng: -94.4235 },
  ]));
  const request = () => serve(new Request(url), { config: readConfig(), cache }, {
    ttl: 3600, version: 'ok-repeaters-map-v3', load: (config) => fetchRepeaters(config.brandmeister),
  });
  const response = await request();
  assert.equal((await response.json() as RepeaterFeed).count, 1);
  assert.match(response.headers.get('Cache-Control') ?? '', /s-maxage=3600/);
  assert.notEqual(keys[0], url);
  assert.equal(new URL(keys[0]).searchParams.get('__cache_version'), 'ok-repeaters-map-v3');
  assert.equal((await (await request()).json() as RepeaterFeed).count, 1);
  assert.equal(upstream.mock.callCount(), 1);
  assert.equal(upstream.mock.calls[0].arguments[0],
    'https://api.brandmeister.network/v2/device/?repeater=1');

  entries.clear();
  upstream.mock.mockImplementation(async () => Response.json({ error: 'unavailable' }));
  t.mock.method(console, 'error', () => {});
  const failed = await request();
  assert.equal(failed.status, 502);
  assert.deepEqual(await failed.json(), { error: 'upstream unavailable' });
  assert.equal(failed.headers.get('Cache-Control'), 'no-store');
  assert.equal(entries.size, 0);
});
