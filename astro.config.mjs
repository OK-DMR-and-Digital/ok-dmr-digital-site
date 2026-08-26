import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://okdmr.chrisgibson.dev',
  integrations: [mdx(), react()],
});
