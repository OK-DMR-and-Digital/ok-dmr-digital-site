import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import { fetchEvent, NO_EVENT } from './src/lib/discord-event.mjs';
import { fetchNodes } from './src/lib/aredn.mjs';
import { fetchRepeaters } from './src/lib/brandmeister.mjs';

// Stands in for the Worker's /api/* routes during `astro dev`, which otherwise
// has no such routes. `apply: 'serve'` keeps this out of the build entirely —
// nothing is emitted to dist/ and production is served by worker/index.js.
function devApi() {
  const TTL_MS = 60_000;
  const cache = new Map();

  const routes = {
    '/api/event': async () => (await fetchEvent()).data,
    '/api/aredn': async () => await fetchNodes(),
    '/api/brandmeister': async () => await fetchRepeaters(),
  };

  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      for (const [path, load] of Object.entries(routes)) {
        server.middlewares.use(path, async (req, res) => {
          res.setHeader('Content-Type', 'application/json');

          const hit = cache.get(path);
          if (hit && Date.now() - hit.at < TTL_MS) {
            res.end(JSON.stringify(hit.data));
            return;
          }

          try {
            const data = await load();
            cache.set(path, { at: Date.now(), data });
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
