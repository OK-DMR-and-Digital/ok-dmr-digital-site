#!/usr/bin/env node
// Refreshes the OKC-metro AREDN node list in src/data/aredn.json.
// Run: node scripts/update-aredn.mjs   (also runs as part of `prebuild`)
//
// The upstream worldmap feed carries interface MAC addresses, mesh and private
// LAN IPs, precise coordinates, uptime and peer hostnames for ~2500 nodes. Only
// the fields listed in project() below are ever written to disk, so none of the
// rest reaches the repo or a browser. Location is kept as the 6-character grid
// square only — never lat/lon.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const SOURCE = 'https://worldmap.arednmesh.org/data/out.json';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'aredn.json');

const BOX = {
  latMin: Number(process.env.OKC_LAT_MIN ?? 35.0),
  latMax: Number(process.env.OKC_LAT_MAX ?? 35.95),
  lonMin: Number(process.env.OKC_LON_MIN ?? -98.2),
  lonMax: Number(process.env.OKC_LON_MAX ?? -96.9),
};

const inBox = (d) =>
  Number.isFinite(+d.lat) &&
  Number.isFinite(+d.lon) &&
  +d.lat >= BOX.latMin &&
  +d.lat <= BOX.latMax &&
  +d.lon >= BOX.lonMin &&
  +d.lon <= BOX.lonMax;

// The allowlist. Anything not named here is dropped.
function project(d) {
  const rf = d.meshrf ?? {};
  const det = d.node_details ?? {};
  const on = rf.status === 'on';

  return {
    node: d.node,
    model: det.model ?? det.hardware ?? '',
    firmware: det.firmware_version ?? '',
    status: rf.status ?? 'unknown',
    ssid: on ? (rf.ssid ?? '') : '',
    freq: on && rf.freq ? String(rf.freq) : '',
    channel: on && rf.channel != null ? String(rf.channel) : '',
    chanbw: on && rf.chanbw != null ? String(rf.chanbw) : '',
    gridsquare: (d.gridsquare ?? '').toUpperCase(),
    gateway: Boolean(det.mesh_gateway),
    supernode: Boolean(det.mesh_supernode),
    links: Object.keys(d.link_info ?? {}).length,
    lastSeen: d.lastseen ? new Date(d.lastseen * 1000).toISOString().slice(0, 10) : '',
  };
}

try {
  const res = await fetch(SOURCE, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`AREDN worldmap HTTP ${res.status}`);
  const body = await res.json();

  const nodes = (body.nodeInfo ?? [])
    .map((entry) => entry.data)
    .filter((d) => d && d.node && inBox(d))
    .map(project)
    .sort((a, b) => a.node.localeCompare(b.node, 'en', { sensitivity: 'base' }));

  writeFileSync(
    OUT,
    JSON.stringify({ fetchedAt: new Date().toISOString(), count: nodes.length, nodes }, null, 2) +
      '\n'
  );
  console.log(`Wrote ${nodes.length} OKC-metro AREDN nodes to ${OUT}`);
} catch (err) {
  console.warn(`Could not refresh AREDN nodes (${err.message}). Keeping the committed list.`);
}
