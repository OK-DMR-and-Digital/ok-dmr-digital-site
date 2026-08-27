#!/usr/bin/env node
// Refreshes the committed Brandmeister fallback in src/data/brandmeister.json.
// Run: node scripts/update-brandmeister.mjs   (also runs as part of `prebuild`)
// The live list comes from the Worker's /api/brandmeister; this is what the
// collapsed summary counts and what shows if that endpoint is unreachable.
//
// Replaces the old update-brandmeister.sh, which reimplemented the bounding box
// and the projection in jq. Sharing src/lib/brandmeister.mjs with the Worker means
// the snapshot and the live response cannot drift apart in shape.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { fetchRepeaters, OK_BOX } from '../src/lib/brandmeister.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'brandmeister.json');

const box = {
  latMin: Number(process.env.OK_LAT_MIN ?? OK_BOX.latMin),
  latMax: Number(process.env.OK_LAT_MAX ?? OK_BOX.latMax),
  lngMin: Number(process.env.OK_LNG_MIN ?? OK_BOX.lngMin),
  lngMax: Number(process.env.OK_LNG_MAX ?? OK_BOX.lngMax),
};

try {
  const data = await fetchRepeaters(box);
  writeFileSync(OUT, JSON.stringify(data, null, 2) + '\n');
  console.log(`Wrote ${data.count} Oklahoma Brandmeister repeaters to ${OUT}`);
} catch (err) {
  console.warn(
    `Could not refresh Brandmeister repeaters (${err.message}). Keeping the committed list.`,
  );
}
