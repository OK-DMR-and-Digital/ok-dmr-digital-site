import { defineMiddleware } from 'astro:middleware';
import { cloudflareRuntime } from './server/cloudflare.ts';
import { json } from './server/api.ts';

export const onRequest = defineMiddleware((context, next) => {
  if (context.url.pathname.startsWith('/api/')) {
    try {
      context.locals.api = cloudflareRuntime(context.locals.cfContext);
    } catch (error) {
      console.error('API configuration failed:', error);
      return json({ error: 'service configuration unavailable' }, 0, 503);
    }
  }
  return next();
});
