import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import { fetchEvent, NO_EVENT } from './src/lib/discord-event.mjs';

// Stands in for the Worker's /api/event during `astro dev`, which otherwise has
// no such route. `apply: 'serve'` keeps it out of the build entirely — nothing
// is emitted to dist/ and production is served by worker/index.js.
function devEventApi() {
  const TTL_MS = 60_000;
  let cached = null;

  return {
    name: 'dev-event-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/event', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');

        if (cached && Date.now() - cached.at < TTL_MS) {
          res.end(JSON.stringify(cached.data));
          return;
        }

        try {
          const { data, warning } = await fetchEvent();
          if (warning) server.config.logger.warn(`[dev-event-api] ${warning}`);
          cached = { at: Date.now(), data };
          res.end(JSON.stringify(data));
        } catch (err) {
          server.config.logger.warn(`[dev-event-api] ${err.message}`);
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(NO_EVENT));
        }
      });
    },
  };
}

export default defineConfig({
  site: 'https://okdmr.chrisgibson.dev',
  integrations: [mdx(), react()],
  vite: { plugins: [devEventApi()] },
});
