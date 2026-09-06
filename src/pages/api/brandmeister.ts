import type { APIRoute } from 'astro';
import { fetchRepeaters } from '../../lib/brandmeister.ts';
import { serve } from '../../server/api.ts';

export const prerender = false;
export const ALL: APIRoute = ({ request, locals }) => serve(request, locals.api, {
  ttl: 3600,
  version: 'ok-repeaters-map-v3',
  load: (config) => fetchRepeaters(config.brandmeister),
});
