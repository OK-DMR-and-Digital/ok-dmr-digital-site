// Reads node health timeseries out of Turso.
//
// Every query is multi-node: `node` is optional everywhere and omitting it
// returns all nodes rather than a default one. The club runs more than one
// radio, so a single-node shape would have to be unpicked later.
//
// METRICS is the single source of truth for what the pollers write and what
// the site is allowed to graph -- a metric absent from here cannot be queried,
// which keeps the public endpoint bounded without a WAF rule.

import { query } from './turso.ts';
import type { DatabaseConfig } from './turso.ts';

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
} as const;

export type MetricName = keyof typeof METRICS;
export type MetricPoint = { t: number; v: number; lo?: number; hi?: number };
type SeriesRow = MetricPoint & { node: string };
type LatestRow = { node: string; metric: string; ts: number; value: number };
type LatestValue = { value: number; ts: number } & (typeof METRICS)[MetricName];
type LatestNode = { node: string; ts: number; metrics: Partial<Record<MetricName, LatestValue>> };
type SeriesOptions = { hours?: number; bucket?: number; node?: string | null };
export type MetricsPayload =
  | { error: string }
  | { nodes: { node: string; ts: number }[] }
  | { nodes: (LatestNode & { staleSeconds: number | null; uptimeSeconds: number | null })[] }
  | ({ metric: MetricName; hours: number; series: { node: string; points: MetricPoint[] }[] } & (typeof METRICS)[MetricName]);

export const isMetric = (name: string): name is MetricName => Object.hasOwn(METRICS, name);

// Nodes are renamed through node_alias (see db/schema.sql). Filtering stays on
// the raw id so the primary-key seek survives; the alias only replaces it on
// the way out. RESOLVE accepts either name, so links using a hostname keep
// working after an alias is added -- bind the requested node to both `?`.
const displayName = (t: string) => `COALESCE((SELECT alias FROM node_alias WHERE node = ${t}.node), ${t}.node)`;
const RESOLVE = `COALESCE((SELECT node FROM node_alias WHERE alias = ?), ?)`;

// Every node that has ever reported, newest activity first. Read from latest
// rather than samples so the rows read stay at node x metric, not history.
export async function fetchNodes(env: DatabaseConfig) {
  return query<{ node: string; ts: number }>(
    env,
    `SELECT ${displayName('l')} AS node, MAX(l.ts) AS ts
       FROM latest l
      GROUP BY l.node
      ORDER BY ts DESC`,
  );
}

// Current value of every metric, per node. staleSeconds lets the page tell a
// healthy quiet node from one whose poller has died -- without it the two look
// identical.
export async function fetchLatest(env: DatabaseConfig, node: string | null = null) {
  const rows = await query<LatestRow>(
    env,
    `SELECT ${displayName('l')} AS node, l.metric, l.ts, l.value
       FROM latest l${node ? ` WHERE l.node = ${RESOLVE}` : ''}
      ORDER BY node, l.metric`,
    node ? [node, node] : [],
  );

  const now = Math.floor(Date.now() / 1000);
  const byNode = new Map<string, LatestNode>();

  for (const r of rows) {
    if (!isMetric(r.metric)) continue; // ignore keys the site does not know
    if (!byNode.has(r.node)) byNode.set(r.node, { node: r.node, ts: 0, metrics: {} });

    const entry = byNode.get(r.node)!;
    entry.metrics[r.metric] = { value: r.value, ts: r.ts, ...METRICS[r.metric] };
    if (r.ts > entry.ts) entry.ts = r.ts;
  }

  return [...byNode.values()].map((e) => ({
    ...e,
    staleSeconds: e.ts ? now - e.ts : null,
    uptimeSeconds: e.metrics.boot_time ? e.ts - e.metrics.boot_time.value : null,
  }));
}

const since = (hours: number) => Math.floor(Date.now() / 1000) - hours * 3600;

// Group flat {node, t, v, ...} rows into one series per node, so the chart can
// overlay nodes without a round trip each.
function groupByNode(rows: SeriesRow[]) {
  const out = new Map<string, { node: string; points: MetricPoint[] }>();
  for (const { node, ...point } of rows) {
    if (!out.has(node)) out.set(node, { node, points: [] });
    out.get(node)!.points.push(point);
  }
  return [...out.values()];
}

// A gauge over time, averaged into buckets. min/max come along so the chart can
// draw a band -- at a 5-minute sample rate a bucketed average alone hides the
// thermal spikes that are the whole point of watching soc_temp.
export async function fetchSeries(env: DatabaseConfig, metric: MetricName, { hours = 24, bucket = 900, node = null }: SeriesOptions = {}) {
  if (!isMetric(metric)) throw new Error(`unknown metric: ${metric}`);
  if (METRICS[metric].kind === 'counter') return fetchRate(env, metric, { hours, node });

  const rows = await query<SeriesRow>(
    env,
    `SELECT ${displayName('s')} AS node,
            (s.ts / ?) * ? AS t,
            AVG(s.value) AS v,
            MIN(s.value) AS lo,
            MAX(s.value) AS hi
       FROM samples s
      WHERE s.metric = ? AND s.ts >= ?${node ? ` AND s.node = ${RESOLVE}` : ''}
      GROUP BY s.node, t
      ORDER BY node, t`,
    node ? [bucket, bucket, metric, since(hours), node, node] : [bucket, bucket, metric, since(hours)],
  );

  return groupByNode(rows);
}

// A counter as a per-second rate. PARTITION BY node is load-bearing: without it
// LAG would difference the last sample of one node against the first of the
// next and invent traffic that never happened.
//
// Rows where the counter went backwards are dropped -- that is a reboot zeroing
// it, not negative traffic. Cross-reference boot_time to see which reboot.
export async function fetchRate(env: DatabaseConfig, metric: MetricName, { hours = 24, node = null }: SeriesOptions = {}) {
  if (!isMetric(metric)) throw new Error(`unknown metric: ${metric}`);

  const rows = await query<SeriesRow>(
    env,
    `WITH c AS (
       SELECT node,
              ts,
              value,
              LAG(value) OVER (PARTITION BY node ORDER BY ts) AS pv,
              LAG(ts)    OVER (PARTITION BY node ORDER BY ts) AS pt
         FROM samples
        WHERE metric = ? AND ts >= ?${node ? ` AND node = ${RESOLVE}` : ''}
     )
     SELECT ${displayName('c')} AS node, c.ts AS t, (c.value - c.pv) / (c.ts - c.pt) AS v
       FROM c
      WHERE c.pv IS NOT NULL AND c.ts > c.pt AND c.value >= c.pv
      ORDER BY node, t`,
    node ? [metric, since(hours), node, node] : [metric, since(hours)],
  );

  return groupByNode(rows);
}

// Response shaping shared by the Astro endpoint and development fixtures.
export async function metricsResponse(env: DatabaseConfig, params: URLSearchParams): Promise<MetricsPayload> {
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
