// Fixture for /api/metrics during `astro dev`.
//
// The real endpoint reads Turso, which needs a token the dev server has no
// business holding. This synthesises the same response shapes so the UI can be
// built offline. Two nodes, because the endpoint is multi-node everywhere and a
// single-node fixture would hide bugs in that path.
//
// If TURSO_URL and TURSO_TOKEN are in the environment, astro.config.mjs uses
// the real database instead and this is never called.

import { METRICS } from './metrics.mjs';

const NODES = ['phy-sci-mt', 'tower-2'];
const BUCKET = 900;

// Deterministic per node+metric so a reload does not reshuffle the chart.
function noise(seed) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

// Diurnal curve: coolest around 05:00, warmest mid-afternoon.
function tempAt(ts, offset) {
  const hour = ((ts % 86400) / 3600 + 24) % 24;
  return 42 + offset + 5.5 * Math.sin(((hour - 5) / 24) * 2 * Math.PI) + noise(ts) * 1.2;
}

function gaugeAt(metric, ts, i) {
  switch (metric) {
    case 'soc_temp':      return tempAt(ts, i * 1.5);
    case 'load5':         return 0.02 + noise(ts + i) * 0.3;
    case 'mem_avail':     return 6.2e8 + noise(ts) * 4e7;
    case 'fs_avail_root': return 2.26e10 - (ts % 86400) * 40;
    case 'cpu_freq':      return noise(ts) > 0.7 ? 1.5e9 : 6e8;
    case 'boot_time':     return 1786727484;
    case 'apt_security':  return 13;
    case 'units_failed':  return 1;
    case 'undervolt':     return 0;
    case 'wd_bootstatus': return 0;
    case 'clock_sync':    return 1;
    case 'meshtasticd_up':return 1;
    default:              return 0;
  }
}

function points(metric, node, hours) {
  const now = Math.floor(Date.now() / 1000);
  const from = Math.floor((now - hours * 3600) / BUCKET) * BUCKET;
  const i = NODES.indexOf(node);
  const out = [];

  for (let t = from; t <= now; t += BUCKET) {
    if (METRICS[metric].kind === 'counter') {
      // Counters arrive as a per-second rate, already differenced server-side.
      out.push({ t, v: 400 + noise(t + i) * 900 });
      continue;
    }
    const v = gaugeAt(metric, t, i);
    const spread = metric === 'soc_temp' ? 0.5 + noise(t) * 0.9 : 0;
    out.push({ t, v, lo: v - spread, hi: v + spread });
  }
  return out;
}

export function devMetrics(search) {
  const q = new URLSearchParams(search);
  const node = q.get('node');
  const series = q.get('series');
  const hours = Math.min(Math.max(Number(q.get('hours')) || 24, 1), 720);
  const wanted = node ? NODES.filter((n) => n === node) : NODES;
  const now = Math.floor(Date.now() / 1000);

  if (q.has('nodes')) {
    return { nodes: wanted.map((n) => ({ node: n, ts: now - 60 })) };
  }

  if (series) {
    if (!Object.hasOwn(METRICS, series)) return { error: 'unknown metric' };
    return {
      metric: series,
      hours,
      ...METRICS[series],
      series: wanted.map((n) => ({ node: n, points: points(series, n, hours) })),
    };
  }

  return {
    nodes: wanted.map((n, i) => {
      const ts = now - 60 - i * 45;
      const metrics = {};
      for (const [key, meta] of Object.entries(METRICS)) {
        const last = points(key, n, 1).at(-1);
        metrics[key] = { value: last.v, ts, ...meta };
      }
      return {
        node: n,
        ts,
        staleSeconds: now - ts,
        uptimeSeconds: ts - 1786727484,
        metrics,
      };
    }),
  };
}
