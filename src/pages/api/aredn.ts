import type { APIRoute } from 'astro';
import { fetchNodes } from '../../lib/aredn.ts';
import { serve } from '../../server/api.ts';

export const prerender = false;
export const ALL: APIRoute = ({ request, locals }) => serve(request, locals.api, {
  ttl: 900,
  load: (config) => fetchNodes(config.aredn),
});
