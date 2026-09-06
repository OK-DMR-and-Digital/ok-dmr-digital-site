// Static download of the same snapshot rendered by RepeaterDirectory.
import type { APIRoute } from 'astro';
import data from '../data/brandmeister.json';

export const GET: APIRoute = () =>
  new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
