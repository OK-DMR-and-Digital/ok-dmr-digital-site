// Fetches the AREDN worldmap feed and reduces it to the OKC metro.
// Used by the Worker (/api/aredn) and scripts/update-aredn.ts, so the filter
// and the redaction are defined once.
//
// The upstream feed carries interface MAC addresses, private LAN IPs, precise
// coordinates, uptime and peer hostnames. project() below is an allowlist:
// anything not named in it is dropped, so a new upstream field cannot leak by
// default. Location is the 6-character grid square only — never lat/lon.

import { fetchJson } from './http.ts';
import { isRecord, text } from './validation.ts';

export const SOURCE = 'https://worldmap.arednmesh.org/data/out.json';

export const OKC_BOX = { latMin: 35.0, latMax: 35.95, lonMin: -98.2, lonMax: -96.9 };

export type ArednBox = typeof OKC_BOX;
export type ArednNode = ReturnType<typeof project>;

const gridSquare = (value: unknown) => {
  if (typeof value !== 'string') return '';
  const grid = value.trim().toUpperCase();
  return /^[A-R]{2}\d{2}[A-X]{2}/.test(grid) ? grid.slice(0, 6) : '';
};

const inBox = (d: Record<string, unknown>, box: ArednBox) =>
  Number.isFinite(Number(d.lat)) && Number.isFinite(Number(d.lon)) &&
  Number(d.lat) >= box.latMin && Number(d.lat) <= box.latMax &&
  Number(d.lon) >= box.lonMin && Number(d.lon) <= box.lonMax;

export function project(d: Record<string, unknown>) {
  const rf = isRecord(d.meshrf) ? d.meshrf : {};
  const det = isRecord(d.node_details) ? d.node_details : {};
  const on = rf.status === 'on';
  const seen = typeof d.lastseen === 'number' ? new Date(d.lastseen * 1000) : null;

  return {
    node: text(d.node),
    model: text(det.model ?? det.hardware),
    firmware: text(det.firmware_version),
    status: text(rf.status) || 'unknown',
    ssid: on ? text(rf.ssid) : '',
    freq: on && rf.freq ? String(rf.freq) : '',
    channel: on && rf.channel != null ? String(rf.channel) : '',
    chanbw: on && rf.chanbw != null ? String(rf.chanbw) : '',
    gridsquare: gridSquare(d.gridsquare),
    gateway: Boolean(det.mesh_gateway),
    supernode: Boolean(det.mesh_supernode),
    links: isRecord(d.link_info) ? Object.keys(d.link_info).length : 0,
    lastSeen: seen && Number.isFinite(seen.getTime()) ? seen.toISOString().slice(0, 10) : '',
  };
}

export function reduceFeed(body: unknown, box = OKC_BOX) {
  if (!isRecord(body) || !Array.isArray(body.nodeInfo)) {
    throw new TypeError('AREDN feed expected a nodeInfo array');
  }

  const nodes = body.nodeInfo
    .map((entry: unknown) => isRecord(entry) ? entry.data : null)
    .filter(isRecord)
    .filter((d) => typeof d.node === 'string' && d.node.trim() && inBox(d, box))
    .map(project)
    .sort((a, b) => a.node.localeCompare(b.node, 'en', { sensitivity: 'base' }));

  return { fetchedAt: new Date().toISOString(), count: nodes.length, nodes };
}

export async function fetchNodes(box = OKC_BOX) {
  return reduceFeed(await fetchJson(SOURCE, { headers: { Accept: 'application/json' } }), box);
}
