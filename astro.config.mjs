import { readFileSync } from 'node:fs';

import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import { fetchEvent, NO_EVENT } from './src/lib/discord-event.mjs';
import { fetchNodes } from './src/lib/aredn.mjs';
import { fetchRepeaters } from './src/lib/brandmeister.mjs';
import { metricsResponse } from './src/lib/metrics.mjs';
import { devMetrics } from './src/lib/metrics-dev.mjs';

// Non-secret config, read from wrangler.toml's [vars] so it has exactly one
// home. The astro dev server does not read wrangler.toml on its own, and
// copying values into .dev.vars would mean a change here silently had no
// effect there — while also shadowing [vars] under `wrangler dev`.
function wranglerVars() {
  try {
    const raw = readFileSync('wrangler.toml', 'utf8');
    // Everything after the [vars] header up to the next table header.
    const body = (raw.split(/^\[vars\]\s*$/m)[1] ?? '').split(/^\[/m)[0];
    return Object.fromEntries(
      [...body.matchAll(/^\s*([A-Za-z0-9_]+)\s*=\s*["']([^"']*)["']/gm)].map((m) => [m[1], m[2]]),
    );
  } catch {
    return {};
  }
}

// Secrets only, from the same .dev.vars that `wrangler dev` reads — one
// gitignored file serves both and neither needs exporting by hand. Absent or
// unreadable, /api/metrics falls back to the fixture.
function devVars() {
  try {
    return Object.fromEntries(
      readFileSync('.dev.vars', 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
        .map((line) => {
          const eq = line.indexOf('=');
          return [line.slice(0, eq).trim(), line.slice(eq + 1).trim().replace(/^["']|["']$/g, '')];
        })
        .filter(([k]) => k),
    );
  } catch {
    return {};
  }
}

// Stands in for the Worker's /api/* routes during `astro dev`, which otherwise
// has no such routes. `apply: 'serve'` keeps this out of the build entirely —
// nothing is emitted to dist/ and production is served by worker/index.js.
function devApi() {
  const TTL_MS = 60_000;
  const cache = new Map();

  // Reads the real database when TURSO_URL and TURSO_TOKEN are exported,
  // otherwise serves the fixture -- so the page works offline and with no
  // credentials, and matches production exactly when you have them.
  const metrics = async (req) => {
    const search = req.url.split('?')[1] ?? '';
    // Same precedence wrangler uses: [vars], overridden by .dev.vars,
    // overridden by the real environment.
    const { TURSO_URL, TURSO_TOKEN } = { ...wranglerVars(), ...devVars(), ...process.env };
    if (!TURSO_URL || !TURSO_TOKEN) return devMetrics(search);
    return metricsResponse({ TURSO_URL, TURSO_TOKEN }, new URLSearchParams(search));
  };

  const routes = {
    '/api/event': async () => (await fetchEvent()).data,
    '/api/aredn': async () => await fetchNodes(),
    '/api/brandmeister': async () => await fetchRepeaters(),
    '/api/metrics': metrics,
  };

  // Query-dependent, so caching it by path alone would serve one shape for all.
  const NO_CACHE = new Set(['/api/metrics']);

  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      for (const [path, load] of Object.entries(routes)) {
        server.middlewares.use(path, async (req, res) => {
          res.setHeader('Content-Type', 'application/json');

          const cacheable = !NO_CACHE.has(path);
          const hit = cacheable && cache.get(path);
          if (hit && Date.now() - hit.at < TTL_MS) {
            res.end(JSON.stringify(hit.data));
            return;
          }

          try {
            const data = await load(req);
            if (cacheable) cache.set(path, { at: Date.now(), data });
            res.end(JSON.stringify(data));
          } catch (err) {
            server.config.logger.warn(`[dev-api] ${path}: ${err.message}`);
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify(path === '/api/event' ? NO_EVENT : { error: 'upstream unavailable' }));
          }
        });
      }
    },
  };
}

export default defineConfig({
  site: 'https://okdmr.chrisgibson.dev',
  integrations: [mdx(), react()],
  vite: { plugins: [devApi()] },
});
