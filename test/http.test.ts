import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchJson } from '../src/lib/http.ts';
import { fetchEvent } from '../src/lib/discord-event.ts';

test('timeout aborts an upstream request, including a stalled response body', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_url: string, { signal }: { signal: AbortSignal }) => {
    const body = new ReadableStream({ start(controller) {
      signal.addEventListener('abort', () => controller.error(signal.reason), { once: true });
    } });
    return new Response(body);
  });
  const keepAlive = setInterval(() => {}, 100);
  try {
    await assert.rejects(fetchJson('https://test', {}, 20), { name: 'TimeoutError' });
  } finally {
    clearInterval(keepAlive);
  }
});

test('Discord distinguishes an invalid response from a valid invite with no scheduled event', async (t) => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  await assert.rejects(fetchEvent(), /Invalid Discord invite/);
  upstream.mock.mockImplementation(async () => Response.json({ code: 'invite' }));
  assert.deepEqual((await fetchEvent()).data, { hasEvent: false });
});
