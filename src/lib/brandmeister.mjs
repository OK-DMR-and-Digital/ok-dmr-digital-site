// Fetches the Brandmeister device list and reduces it to Oklahoma.
// Used by the Worker (/api/brandmeister) and scripts/update-brandmeister.mjs, so
// repeater ID check, state boundary and projection are defined once. The upstream
// device feed includes hotspots; only six-digit IDs qualify for this list.

import oklahoma from '../data/oklahoma-boundary.json' with { type: 'json' };
import { pointInGeometry } from './geography.mjs';

export const SOURCE = 'https://api.brandmeister.network/v2/device/';

// Enclose the entire Census geometry, including small deviations along the
// northern and western borders. The polygon supplies the actual state boundary.
export const OK_BOX = { latMin: 33.6, latMax: 37.01, lngMin: -103.01, lngMax: -94.4 };

const coordinate = (value) =>
  (typeof value === 'number' || (typeof value === 'string' && value.trim() !== ''))
    && Number.isFinite(Number(value)) ? Number(value) : NaN;

function inOklahoma(r, box) {
  const lat = coordinate(r.lat);
  const lng = coordinate(r.lng);
  return lat >= box.latMin && lat <= box.latMax &&
    lng >= box.lngMin && lng <= box.lngMax &&
    pointInGeometry([lng, lat], oklahoma.geometry);
}

// An allowlist, and deliberately only what the table renders. Coordinates are used
// for filtering and then dropped — the client no longer filters, so it has no use
// for them. `status` (3 or 4) is not carried either: the mapping to on-air/offline
// is unconfirmed, and guessing would put a wrong badge on most of the list.
export function project(r) {
  return {
    id: String(r.id ?? ''),
    callsign: r.callsign ?? '',
    tx: r.tx ?? '',
    rx: r.rx ?? '',
    colorcode: r.colorcode == null ? '' : String(r.colorcode),
    city: r.city ?? '',
  };
}

export function reduceFeed(body, box = OK_BOX) {
  if (!Array.isArray(body)) throw new Error('Invalid Brandmeister device list: expected an array');
  const repeaters = body
    .filter((r) => r && /^[0-9]{6}$/.test(String(r.id ?? '')) &&
      typeof r.callsign === 'string' && r.callsign.trim() && inOklahoma(r, box))
    .map(project)
    .sort((a, b) => a.callsign.localeCompare(b.callsign, 'en', { sensitivity: 'base' }));

  return { fetchedAt: new Date().toISOString(), count: repeaters.length, repeaters };
}

export async function fetchRepeaters(box = OK_BOX) {
  const res = await fetch(SOURCE, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Brandmeister HTTP ${res.status}`);
  return reduceFeed(await res.json(), box);
}
