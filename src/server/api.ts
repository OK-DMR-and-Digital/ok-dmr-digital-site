import type { ApiConfig } from './config.ts';
import type { Timing } from '../lib/http.ts';

export type ApiRuntime = {
  config: ApiConfig;
  cache?: {
    match(key: Request): Promise<Response | undefined>;
    put(key: Request, response: Response): Promise<void> | void;
  };
};
type Route = {
  ttl: number;
  load(config: ApiConfig, params: URLSearchParams, timing: Timing): unknown | Promise<unknown>;
  queryKeys?: string[];
  version?: string;
};

export const json = (body: unknown, ttl = 0, status = 200) => Response.json(body, {
  status,
  headers: {
    'Cache-Control': ttl ? `public, max-age=60, s-maxage=${ttl}` : 'no-store',
    'Access-Control-Allow-Origin': '*',
  },
});

export async function serve(request: Request, runtime: ApiRuntime, { ttl, load, queryKeys = [], version = '1' }: Route): Promise<Response> {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method not allowed', {
      status: 405, headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
    });
  }
  const url = new URL(request.url);
  const params = url.searchParams;
  const keyUrl = new URL(url.origin + url.pathname);
  for (const name of queryKeys) {
    const value = params.get(name);
    if (value !== null) keyUrl.searchParams.set(name, value);
  }
  keyUrl.searchParams.set('__cache_version', version);
  const key = new Request(keyUrl);
  let response;
  try {
    response = await runtime.cache?.match(key);
  } catch (error) {
    console.warn('API cache read failed:', error);
  }
  let loadMs: number | null = null;
  const marks = new Map<string, { dur: number; desc?: string }>();
  const timing: Timing = (name, ms, desc) => {
    const mark = marks.get(name) ?? { dur: 0 };
    mark.dur += ms;
    if (desc) mark.desc = desc;
    marks.set(name, mark);
  };
  if (!response) {
    // Workers only advance the clock across I/O, so this measures time spent
    // waiting on the upstream -- the part a slow cache miss needs to explain.
    const started = performance.now();
    try {
      const result = await load(runtime.config, params, timing);
      response = result instanceof Response ? result : json(result, ttl);
    } catch (error) {
      console.error(`${url.pathname} failed:`, error);
      response = json({ error: 'upstream unavailable' }, 0, 502);
    }
    loadMs = performance.now() - started;
    if (response.ok && !response.headers.get('Cache-Control')?.includes('no-store')) {
      try {
        await runtime.cache?.put(key, response.clone());
      } catch (error) {
        console.warn('API cache write failed:', error);
      }
    }
  }
  // Set on the outgoing copy only, so a cache hit never replays a stale duration.
  // Cached responses have immutable headers, hence the rebuild.
  const headers = new Headers(response.headers);
  headers.set('Server-Timing', loadMs === null ? 'cache;desc=hit' : [
    'cache;desc=miss',
    `upstream;dur=${loadMs.toFixed(1)}`,
    ...[...marks].map(([name, { dur, desc }]) => `${name};dur=${dur.toFixed(1)}${desc ? `;desc="${desc}"` : ''}`),
  ].join(', '));
  return new Response(request.method === 'HEAD' ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
