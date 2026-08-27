// Fetches the Brandmeister device list and reduces it to Oklahoma.
// Used by the Worker (/api/brandmeister) and scripts/update-brandmeister.mjs, so
// the bounding box and the projection are defined once.
//
// The upstream list is every repeater on the network worldwide — ~33,000 rows and
// about 9.8 MB. There is no server-side filter (`?state=` returns 400), so the whole
// thing has to be pulled and filtered. Doing that at the edge instead of in the
// browser is the entire point of this module: a visitor gets ~15 KB.
//
// Filtering is geographic rather than by the 3140 ID prefix, because plenty of
// repeaters sitting in Oklahoma carry an ID issued elsewhere — the prefix finds ~90,
// the bounding box finds ~177.

export const SOURCE = 'https://api.brandmeister.network/v2/device/';

export const OK_BOX = { latMin: 33.6, latMax: 37.0, lngMin: -103.0, lngMax: -94.4 };

const inBox = (r, box) =>
  Number.isFinite(+r.lat) &&
  Number.isFinite(+r.lng) &&
  +r.lat >= box.latMin &&
  +r.lat <= box.latMax &&
  +r.lng >= box.lngMin &&
  +r.lng <= box.lngMax;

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
  const repeaters = (Array.isArray(body) ? body : [])
    .filter((r) => r && r.callsign && inBox(r, box))
    .map(project)
    .sort((a, b) => a.callsign.localeCompare(b.callsign, 'en', { sensitivity: 'base' }));

  return { fetchedAt: new Date().toISOString(), count: repeaters.length, repeaters };
}

export async function fetchRepeaters(box = OK_BOX) {
  const res = await fetch(SOURCE, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Brandmeister HTTP ${res.status}`);
  return reduceFeed(await res.json(), box);
}
