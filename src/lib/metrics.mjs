// Reads node health timeseries out of Turso.
//
// Every query is multi-node: `node` is optional everywhere and omitting it
// returns all nodes rather than a default one. The club runs more than one
// radio, so a single-node shape would have to be unpicked later.
//
// METRICS is the single source of truth for what the pollers write and what
// the site is allowed to graph -- a metric absent from here cannot be queried,
// which keeps the public endpoint bounded without a WAF rule.

import { query } from './turso.mjs';

// kind: 'gauge' reads directly; 'counter' is monotonic and resets on reboot,
// so it is stored raw and differenced at query time.
export const METRICS = {
  soc_temp:             { kind: 'gauge',   unit: 'C',     label: 'SoC temperature' },
  undervolt:            { kind: 'gauge',   unit: 'bool',  label: 'Undervoltage alarm' },
  boot_time:            { kind: 'gauge',   unit: 'epoch', label: 'Boot time' },
  wd_bootstatus:        { kind: 'gauge',   unit: 'bool',  label: 'Watchdog reset on last boot' },
  meshtasticd_up:       { kind: 'gauge',   unit: 'bool',  label: 'meshtasticd running' },
  units_failed:         { kind: 'gauge',   unit: 'count', label: 'Failed systemd units' },
  cpu_freq:             { kind: 'gauge',   unit: 'Hz',    label: 'CPU frequency' },
  load5:                { kind: 'gauge',   unit: '',      label: 'Load average (5m)' },
  mem_avail:            { kind: 'gauge',   unit: 'bytes', label: 'Memory available' },
  fs_avail_root:        { kind: 'gauge',   unit: 'bytes', label: 'Root filesystem free' },
  clock_sync:           { kind: 'gauge',   unit: 'bool',  label: 'NTP synchronised' },
  apt_security:         { kind: 'gauge',   unit: 'count', label: 'Pending security updates' },
  net_rx_eth0:          { kind: 'counter', unit: 'B/s',   label: 'Network received' },
  net_tx_eth0:          { kind: 'counter', unit: 'B/s',   label: 'Network transmitted' },
  disk_written_mmcblk0: { kind: 'counter', unit: 'B/s',   label: 'SD card writes' },
};

export const isMetric = (name) => Object.hasOwn(METRICS, name);

// Every node that has ever reported, newest activity first.
export async function fetchNodes(env) {
  return query(
    env,
    `SELECT node, MAX(ts) AS ts FROM samples GROUP BY node ORDER BY ts DESC`,
  );
}

// Current value of every metric, per node. staleSeconds lets the page tell a
// healthy quiet node from one whose poller has died -- without it the two look
// identical.
export async function fetchLatest(env, node = null) {
  const rows = await query(
    env,
    node
      ? `SELECT node, metric, ts, value FROM latest WHERE node = ? ORDER BY metric`
      : `SELECT node, metric, ts, value FROM latest ORDER BY node, metric`,
    node ? [node] : [],
  );

  const now = Math.floor(Date.now() / 1000);
  const byNode = new Map();

  for (const r of rows) {
    if (!isMetric(r.metric)) continue; // ignore keys the site does not know
    if (!byNode.has(r.node)) byNode.set(r.node, { node: r.node, ts: 0, metrics: {} });

    const entry = byNode.get(r.node);
    entry.metrics[r.metric] = { value: r.value, ts: r.ts, ...METRICS[r.metric] };
    if (r.ts > entry.ts) entry.ts = r.ts;
  }

  return [...byNode.values()].map((e) => ({
    ...e,
    staleSeconds: e.ts ? now - e.ts : null,
    uptimeSeconds: e.metrics.boot_time ? e.ts - e.metrics.boot_time.value : null,
  }));
}

const since = (hours) => Math.floor(Date.now() / 1000) - hours * 3600;

// Group flat {node, t, v, ...} rows into one series per node, so the chart can
// overlay nodes without a round trip each.
function groupByNode(rows) {
  const out = new Map();
  for (const { node, ...point } of rows) {
    if (!out.has(node)) out.set(node, { node, points: [] });
    out.get(node).points.push(point);
  }
  return [...out.values()];
}

// A gauge over time, averaged into buckets. min/max come along so the chart can
// draw a band -- at a 5-minute sample rate a bucketed average alone hides the
// thermal spikes that are the whole point of watching soc_temp.
export async function fetchSeries(env, metric, { hours = 24, bucket = 900, node = null } = {}) {
  if (!isMetric(metric)) throw new Error(`unknown metric: ${metric}`);
  if (METRICS[metric].kind === 'counter') return fetchRate(env, metric, { hours, node });

  const rows = await query(
    env,
    `SELECT node,
            (ts / ?) * ? AS t,
            AVG(value) AS v,
            MIN(value) AS lo,
            MAX(value) AS hi
       FROM samples
      WHERE metric = ? AND ts >= ?${node ? ' AND node = ?' : ''}
      GROUP BY node, t
      ORDER BY node, t`,
    node ? [bucket, bucket, metric, since(hours), node] : [bucket, bucket, metric, since(hours)],
  );

  return groupByNode(rows);
}

// A counter as a per-second rate. PARTITION BY node is load-bearing: without it
// LAG would difference the last sample of one node against the first of the
// next and invent traffic that never happened.
//
// Rows where the counter went backwards are dropped -- that is a reboot zeroing
// it, not negative traffic. Cross-reference boot_time to see which reboot.
export async function fetchRate(env, metric, { hours = 24, node = null } = {}) {
  if (!isMetric(metric)) throw new Error(`unknown metric: ${metric}`);

  const rows = await query(
    env,
    `WITH c AS (
       SELECT node,
              ts,
              value,
              LAG(value) OVER (PARTITION BY node ORDER BY ts) AS pv,
              LAG(ts)    OVER (PARTITION BY node ORDER BY ts) AS pt
         FROM samples
        WHERE metric = ? AND ts >= ?${node ? ' AND node = ?' : ''}
     )
     SELECT node, ts AS t, (value - pv) / (ts - pt) AS v
       FROM c
      WHERE pv IS NOT NULL AND ts > pt AND value >= pv
      ORDER BY node, t`,
    node ? [metric, since(hours), node] : [metric, since(hours)],
  );

  return groupByNode(rows);
}

// The response shaping for /api/metrics, shared by the Worker and the dev
// server (astro.config.mjs) so local development cannot drift from production.
export async function metricsResponse(env, params) {
  const series = params.get('series');
  const node = params.get('node');
  const hours = Math.min(Math.max(Number(params.get('hours')) || 24, 1), 720);

  if (params.has('nodes')) return { nodes: await fetchNodes(env) };
  if (!series) return { nodes: await fetchLatest(env, node) };
  if (!isMetric(series)) return { error: 'unknown metric' };

  return {
    metric: series,
    hours,
    ...METRICS[series],
    series: await fetchSeries(env, series, { hours, node }),
  };
}
