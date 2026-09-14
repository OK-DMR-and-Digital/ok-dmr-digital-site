import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { metricsResponse } from '../src/lib/metrics.ts';
import { query, encodeArg } from '../src/lib/turso.ts';
import type { SqlArg } from '../src/lib/turso.ts';
import { devMetrics } from '../src/lib/metrics-dev.ts';

test('metrics SQL preserves gauge buckets, node selection, and counter resets', async (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  const now = Math.floor(Date.now() / 1000 / 900) * 900;
  const insert = db.prepare('INSERT INTO samples(node, ts, metric, value) VALUES (?, ?, ?, ?)');
  for (const [node, offset] of [['a', 0], ['b', 1000]] as const) {
    insert.run(node, now - 1800, 'soc_temp', 40 + offset);
    insert.run(node, now - 1700, 'soc_temp', 44 + offset);
    for (const [seconds, value] of [[-1800, 100], [-1500, 700], [-1200, 0], [-900, 300]]) {
      insert.run(node, now + seconds, 'net_rx_eth0', value + offset);
    }
  }
  db.prepare('INSERT INTO node_alias(node, alias) VALUES (?, ?)').run('b', 'bee');
  t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    const body = JSON.parse(String(options.body)) as {
      requests: { stmt: { sql: string; args: { type: string; value?: string | number }[] } }[];
    };
    const { sql, args } = body.requests[0].stmt;
    const statement = db.prepare(sql);
    const params = args.map((arg) => arg.type === 'null' ? null : arg.type === 'text' ? String(arg.value)
      : arg.type === 'integer' ? BigInt(String(arg.value)) : Number(arg.value));
    const rows = statement.all(...params);
    const names = statement.columns().map((column) => column.name);
    return Response.json({ results: [{ type: 'ok', response: { result: {
      cols: names.map((name) => ({ name })),
      rows: rows.map((row) => names.map((name) => encodeArg(row[name] as SqlArg))),
    } } }] });
  });
  const config = { TURSO_URL: 'https://database.test', TURSO_TOKEN: 'test' };
  const gauge = await metricsResponse(config, new URLSearchParams('series=soc_temp&node=a'));
  assert.ok('series' in gauge);
  assert.deepEqual(gauge.series, [{ node: 'a', points: [{ t: now - 1800, v: 42, lo: 40, hi: 44 }] }]);
  const rate = await metricsResponse(config, new URLSearchParams('series=net_rx_eth0'));
  assert.ok('series' in rate);
  assert.deepEqual(rate.series.map((series) => series.points.map((point) => point.v)), [[2, 1], [2, 1]]);
  for (const requested of ['b', 'bee']) {
    const latest = await metricsResponse(config, new URLSearchParams(`node=${requested}`));
    assert.ok('nodes' in latest);
    assert.deepEqual(latest.nodes.map((node) => node.node), ['bee']);
    const aliased = await metricsResponse(config, new URLSearchParams(`series=soc_temp&node=${requested}`));
    assert.ok('series' in aliased);
    assert.deepEqual(aliased.series, [{ node: 'bee', points: [{ t: now - 1800, v: 1042, lo: 1040, hi: 1044 }] }]);
    const aliasedRate = await metricsResponse(config, new URLSearchParams(`series=net_rx_eth0&node=${requested}`));
    assert.ok('series' in aliasedRate);
    assert.deepEqual(aliasedRate.series.map((series) => [series.node, series.points.map((point) => point.v)]), [['bee', [2, 1]]]);
  }
  const roster = await metricsResponse(config, new URLSearchParams('nodes=1&node=b'));
  assert.ok('nodes' in roster);
  assert.deepEqual(roster.nodes.map((node) => node.node).sort(), ['a', 'bee']);
  assert.deepEqual(devMetrics('series=soc_temp&node=absent'), {
    metric: 'soc_temp', hours: 24, kind: 'gauge', unit: 'C', label: 'SoC temperature', series: [],
  });
});

test('Turso rejects malformed successful results and in-band errors', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  const config = { TURSO_URL: 'https://database.test', TURSO_TOKEN: 'test' };
  await assert.rejects(query(config, 'SELECT 1'), /Invalid Turso result/);
  fetch.mock.mockImplementation(async () => Response.json({ results: [{ type: 'error' }] }));
  await assert.rejects(query(config, 'SELECT 1'), /statement failed/);
});

test('Turso reports wait, body and its own query time', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ results: [{ type: 'ok', response: { result: {
    cols: [{ name: 'x' }], rows: [[{ type: 'integer', value: '1' }]], rows_read: 28, query_duration_ms: 0.166,
  } } }] }));
  const marks: [string, number, string | undefined][] = [];
  const config = { TURSO_URL: 'https://database.test', TURSO_TOKEN: 'test',
    timing: (name: string, ms: number, desc?: string) => { marks.push([name, ms, desc]); } };
  assert.deepEqual(await query(config, 'SELECT 1 AS x'), [{ x: 1 }]);
  assert.deepEqual(marks.map(([name]) => name), ['db-wait', 'db-body', 'db-query']);
  assert.deepEqual(marks[2], ['db-query', 0.166, 'rows read 28']);
});
