#!/usr/bin/env node
// Refreshes the committed AREDN fallback in src/data/aredn.json.
// Run: node scripts/update-aredn.mjs   (also runs as part of `prebuild`)
// The live list comes from the Worker's /api/aredn; this is what renders
// server-side and what shows if that endpoint is unreachable.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { fetchNodes, OKC_BOX } from '../src/lib/aredn.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'aredn.json');

const box = {
  latMin: Number(process.env.OKC_LAT_MIN ?? OKC_BOX.latMin),
  latMax: Number(process.env.OKC_LAT_MAX ?? OKC_BOX.latMax),
  lonMin: Number(process.env.OKC_LON_MIN ?? OKC_BOX.lonMin),
  lonMax: Number(process.env.OKC_LON_MAX ?? OKC_BOX.lonMax),
};

try {
  const data = await fetchNodes(box);
  writeFileSync(OUT, JSON.stringify(data, null, 2) + '\n');
  console.log(`Wrote ${data.count} OKC-metro AREDN nodes to ${OUT}`);
} catch (err) {
  console.warn(`Could not refresh AREDN nodes (${err.message}). Keeping the committed list.`);
}
