// Fetches the AREDN worldmap feed and reduces it to the OKC metro.
// Used by the Worker (/api/aredn) and scripts/update-aredn.mjs, so the filter
// and the redaction are defined once.
//
// The upstream feed carries interface MAC addresses, private LAN IPs, precise
// coordinates, uptime and peer hostnames. project() below is an allowlist:
// anything not named in it is dropped, so a new upstream field cannot leak by
// default. Location is the 6-character grid square only — never lat/lon.

export const SOURCE = 'https://worldmap.arednmesh.org/data/out.json';

export const OKC_BOX = { latMin: 35.0, latMax: 35.95, lonMin: -98.2, lonMax: -96.9 };

const inBox = (d, box) =>
  Number.isFinite(+d.lat) &&
  Number.isFinite(+d.lon) &&
  +d.lat >= box.latMin &&
  +d.lat <= box.latMax &&
  +d.lon >= box.lonMin &&
  +d.lon <= box.lonMax;

export function project(d) {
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

export function reduceFeed(body, box = OKC_BOX) {
  const nodes = (body.nodeInfo ?? [])
    .map((entry) => entry.data)
    .filter((d) => d && d.node && inBox(d, box))
    .map(project)
    .sort((a, b) => a.node.localeCompare(b.node, 'en', { sensitivity: 'base' }));

  return { fetchedAt: new Date().toISOString(), count: nodes.length, nodes };
}

export async function fetchNodes(box = OKC_BOX) {
  const res = await fetch(SOURCE, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`AREDN worldmap HTTP ${res.status}`);
  return reduceFeed(await res.json(), box);
}
