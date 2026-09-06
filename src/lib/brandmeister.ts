// Fetches Brandmeister's repeater-only list and reduces it to Oklahoma.
// Used by the Worker (/api/brandmeister) and scripts/update-brandmeister.ts, so
// state boundary and projection are defined once. Brandmeister excludes hotspots
// with repeater=1 and includes repeaters seen during the last seven days.

import oklahoma from '../data/oklahoma-boundary.json' with { type: 'json' };
import { pointInGeometry } from './geography.ts';
import { fetchJson } from './http.ts';
import { isRecord, text } from './validation.ts';
import type { Feature, Geometry } from 'geojson';

export const oklahomaBoundary = oklahoma as Feature<Geometry>;

export const SOURCE = 'https://api.brandmeister.network/v2/device/?repeater=1';

// Enclose the entire Census geometry, including small deviations along the
// northern and western borders. The polygon supplies the actual state boundary.
export const OK_BOX = { latMin: 33.6, latMax: 37.01, lngMin: -103.01, lngMax: -94.4 };

export type Repeater = ReturnType<typeof project>;
export type RepeaterBox = typeof OK_BOX;
export type RepeaterFeed = ReturnType<typeof reduceFeed>;

const coordinate = (value: unknown) =>
  (typeof value === 'number' || (typeof value === 'string' && value.trim() !== ''))
    && Number.isFinite(Number(value)) ? Number(value) : NaN;

function inOklahoma(r: Record<string, unknown>, box: RepeaterBox) {
  const lat = coordinate(r.lat);
  const lng = coordinate(r.lng);
  return lat >= box.latMin && lat <= box.latMax &&
    lng >= box.lngMin && lng <= box.lngMax &&
    pointInGeometry([lng, lat], oklahomaBoundary.geometry);
}

// Omit status: its on-air/offline meaning is unconfirmed.
export function project(r: Record<string, unknown>) {
  return {
    id: String(r.id ?? ''),
    callsign: text(r.callsign),
    tx: text(r.tx),
    rx: text(r.rx),
    colorcode: r.colorcode == null ? '' : String(r.colorcode),
    city: text(r.city),
    lat: coordinate(r.lat),
    lng: coordinate(r.lng),
  };
}

export function reduceFeed(body: unknown, box = OK_BOX) {
  if (!Array.isArray(body)) throw new Error('Invalid Brandmeister device list: expected an array');
  const repeaters = body
    .filter(isRecord)
    .filter((r) => r &&
      typeof r.callsign === 'string' && r.callsign.trim() && inOklahoma(r, box))
    .map(project)
    .sort((a, b) => a.callsign.localeCompare(b.callsign, 'en', { sensitivity: 'base' }));

  return { fetchedAt: new Date().toISOString(), count: repeaters.length, repeaters };
}

export async function fetchRepeaters(box = OK_BOX) {
  return reduceFeed(await fetchJson(SOURCE, { headers: { Accept: 'application/json' } }), box);
}
