import type { APIRoute } from 'astro';
import { isMetric, metricsResponse } from '../../lib/metrics.ts';
import { devMetrics } from '../../lib/metrics-dev.ts';
import { serve, json } from '../../server/api.ts';

export const prerender = false;
export const ALL: APIRoute = ({ request, locals }) => serve(request, locals.api, {
  ttl: 300,
  queryKeys: ['nodes', 'node', 'series', 'hours'],
  load: (config, params, timing) => {
    const series = params.get('series');
    if (series && !isMetric(series)) return json({ error: 'unknown metric' }, 0, 400);
    if (import.meta.env.DEV && !config.database.TURSO_TOKEN) {
      return json(devMetrics(params), 0);
    }
    return metricsResponse({ ...config.database, timing }, params);
  },
});
