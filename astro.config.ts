import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://www.okdmranddigital.org',
  adapter: cloudflare({ imageService: 'compile' }),
  session: false,
  integrations: [mdx(), react()],
  vite: { optimizeDeps: { include: ['leaflet'] } },
});
