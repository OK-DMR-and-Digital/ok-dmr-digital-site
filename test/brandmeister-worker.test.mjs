import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../worker/index.js';

test('Brandmeister bypasses legacy cache entries, caches corrected data and reuses it', async (t) => {
  const url = 'https://example.test/api/brandmeister';
  const entries = new Map([
    [url, Response.json({ repeaters: [{ id: '3140090' }] })],
    [url + '?__cache_version=ok-repeaters-2025-v1', Response.json({ count: 0, repeaters: [] })],
  ]);
  const keys = [];
  const cache = {
    async match(request) {
      keys.push(request.url);
      return entries.get(request.url)?.clone();
    },
    async put(request, response) { entries.set(request.url, response); },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: cache } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'caches', previous);
    else delete globalThis.caches;
  });
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json([
    { id: 314007, callsign: 'AE5DN', lat: 36.10849, lng: -97.19637 },
    { id: 315075, callsign: 'ARKANSAS', lat: 35.9495, lng: -94.4235 },
  ]));
  const pending = [];
  const ctx = { waitUntil(promise) { pending.push(promise); } };
  const response = await worker.fetch(new Request(url), {}, ctx);
  await Promise.all(pending);
  assert.equal((await response.json()).count, 1);
  assert.match(response.headers.get('Cache-Control'), /s-maxage=3600/);
  assert.notEqual(keys[0], url);
  assert.equal(new URL(keys[0]).searchParams.get('__cache_version'), 'ok-repeaters-query-v2');
  assert.equal((await (await worker.fetch(new Request(url), {}, ctx)).json()).count, 1);
  assert.equal(upstream.mock.callCount(), 1);
  assert.equal(upstream.mock.calls[0].arguments[0],
    'https://api.brandmeister.network/v2/device/?repeater=1');

  entries.clear();
  upstream.mock.mockImplementation(async () => Response.json({ error: 'unavailable' }));
  t.mock.method(console, 'error', () => {});
  const failed = await worker.fetch(new Request(url), {}, ctx);
  assert.deepEqual(await failed.json(), { error: 'upstream unavailable' });
  assert.equal(failed.headers.get('Cache-Control'), 'no-store');
  await Promise.all(pending);
  assert.equal(entries.size, 0);
});
