import { env } from 'cloudflare:workers';
import { readConfig } from './config.ts';
import type { ApiRuntime } from './api.ts';

export function cloudflareRuntime(context: { waitUntil(promise: Promise<unknown>): void }): ApiRuntime {
  const cache = (caches as CacheStorage & { default: Cache }).default;
  return {
    config: readConfig(env),
    cache: {
      match: (key) => cache.match(key),
      put(key, response) {
        context.waitUntil(cache.put(key, response).catch((error: unknown) => {
          console.warn('API cache write failed:', error);
        }));
      },
    },
  };
}
