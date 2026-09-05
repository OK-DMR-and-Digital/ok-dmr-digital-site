import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchNodes, project, reduceFeed } from '../src/lib/aredn.mjs';

const rawNode = (overrides = {}) => ({
  node: 'ka5j-01-tul',
  lat: 35.4676,
  lon: -97.5164,
  gridsquare: 'EM15FI72',
  meshrf: { status: 'on', freq: 2397000, channel: -1, chanbw: 10, ssid: 'AREDN' },
  node_details: { model: 'Rocket M2', firmware_version: '3.25.5.0' },
  link_info: {},
  ...overrides,
});

test('requires the upstream nodeInfo array while accepting a valid empty feed', () => {
  for (const body of [null, {}, { error: 'unavailable' }, { nodeInfo: null }, 'bad']) {
    assert.throws(() => reduceFeed(body), /expected a nodeInfo array/);
  }
  assert.deepEqual(reduceFeed({ nodeInfo: [] }).nodes, []);
  assert.equal(reduceFeed({ nodeInfo: [null, {}, { data: null }] }).count, 0);
});

test('publishes only a valid six-character grid square', () => {
  assert.equal(project(rawNode()).gridsquare, 'EM15FI');
  assert.equal(project(rawNode({ gridsquare: ' em15fi ' })).gridsquare, 'EM15FI');
  for (const gridsquare of ['', 'EM15', 'ZZ15FI', 123456, null]) {
    assert.equal(project(rawNode({ gridsquare })).gridsquare, '');
  }
});

test('fetchNodes rejects malformed successful responses so snapshots remain usable', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch');
  fetch.mock.mockImplementation(async () => Response.json({ error: 'unavailable' }));
  await assert.rejects(fetchNodes(), /expected a nodeInfo array/);

  fetch.mock.mockImplementation(async () => Response.json({ nodeInfo: [{ data: rawNode() }] }));
  const data = await fetchNodes();
  assert.equal(data.count, 1);
  assert.equal(data.nodes[0].gridsquare, 'EM15FI');
});
