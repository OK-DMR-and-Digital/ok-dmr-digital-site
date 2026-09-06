import type { APIRoute } from 'astro';
import { fetchEvent } from '../../lib/discord-event.ts';
import { serve } from '../../server/api.ts';

export const prerender = false;
export const ALL: APIRoute = ({ request, locals }) => serve(request, locals.api, {
  ttl: 600,
  load: async (config) => (await fetchEvent(config.event)).data,
});
