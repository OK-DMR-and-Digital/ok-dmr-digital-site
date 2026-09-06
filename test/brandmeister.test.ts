import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reduceFeed, fetchRepeaters, OK_BOX } from '../src/lib/brandmeister.ts';
import { pointInGeometry } from '../src/lib/geography.ts';
import oklahoma from '../src/data/oklahoma-boundary.json' with { type: 'json' };
import snapshot from '../src/data/brandmeister.json' with { type: 'json' };
import type { Polygon, MultiPolygon } from 'geojson';

const device = (overrides = {}) => ({
  id: 314007, callsign: 'AE5DN-Stillwater', lat: 36.10849, lng: -97.19637,
  tx: '444.4750', rx: '449.4750', colorcode: 1, city: 'Stillwater', ...overrides,
});

test('delegates ID classification to Brandmeister without a local length or prefix filter', () => {
  const ids = [314007, '311500', '3140090', '314008605', '12345'];
  assert.deepEqual(reduceFeed(ids.map((id) => device({ id }))).repeaters.map((r) => r.id),
    ids.map(String));
});

test('includes Oklahoma cities and panhandle, excludes neighboring states within the box', () => {
  const points = [
    ['Oklahoma City', 35.4676, -97.5164], ['Tulsa', 36.154, -95.9928],
    ['Boise City', 36.7295, -102.5132], ['Idabel', 33.8957, -94.8263],
    ['Lincoln, Arkansas', 35.9495, -94.4235], ['Wichita Falls, Texas', 33.9137, -98.4934],
    ['Liberal, Kansas', 37.0431, -100.9209], ['Clayton, New Mexico', 36.4517, -103.1841],
  ];
  const result = reduceFeed(points.map(([city, lat, lng]) => device({ city, lat, lng })));
  assert.deepEqual(result.repeaters.map((r) => r.city),
    ['Oklahoma City', 'Tulsa', 'Boise City', 'Idabel']);
  const expanded = { latMin: 20, latMax: 50, lngMin: -120, lngMax: -80 };
  assert.equal(reduceFeed(points.map(([city, lat, lng]) => device({ city, lat, lng })), expanded).count, 4);
  assert.equal(reduceFeed([device()], { ...OK_BOX, latMax: 35 }).count, 0);
});

test('rejects absent, invalid, and out-of-range coordinates and missing callsigns', () => {
  const invalid = [null, undefined, '', ' ', 'bad', Infinity, NaN, true, [], {}];
  for (const value of invalid) {
    assert.equal(reduceFeed([device({ lat: value }), device({ lng: value })]).count, 0);
  }
  assert.equal(reduceFeed([device({ lat: 91 }), device({ lng: -181 }), null,
    device({ callsign: '' }), device({ callsign: ' ' }), device({ callsign: 123 })]).count, 0);
  assert.equal(reduceFeed([device({ lat: '36.10849', lng: '-97.19637' })]).count, 1);
});

test('includes every Census boundary vertex, including the western and northern extremes', () => {
  const vertices = oklahoma.geometry.coordinates.flatMap((p) => p[0]);
  assert.equal(reduceFeed(vertices.map(([lng, lat]) => device({ lng, lat }))).count, vertices.length);
});

test('polygon checks support holes, boundary points, and multipolygons', () => {
  const polygon: Polygon = { type: 'Polygon', coordinates: [
    [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
    [[3, 3], [7, 3], [7, 7], [3, 7], [3, 3]],
  ] };
  for (const point of [[1, 1], [0, 0], [5, 0], [3, 5], [7, 7]]) {
    assert.equal(pointInGeometry(point, polygon), true);
  }
  for (const point of [[5, 5], [-1, 5], [11, 5], [NaN, 5]]) {
    assert.equal(pointInGeometry(point, polygon), false);
  }
  const multi: MultiPolygon = { type: 'MultiPolygon', coordinates: [polygon.coordinates,
    [[[20, 20], [21, 20], [21, 21], [20, 21], [20, 20]]]] };
  assert.equal(pointInGeometry([20.5, 20.5], multi), true);
  assert.equal(pointInGeometry([15, 15], multi), false);
});

test('preserves the response contract, sorts callsigns and omits upstream-only fields', () => {
  const data = reduceFeed([device({ callsign: 'zTEST', status: 3 }), device({ callsign: 'Atest' })]);
  assert.deepEqual(Object.keys(data), ['fetchedAt', 'count', 'repeaters']);
  assert.ok(Number.isFinite(Date.parse(data.fetchedAt)));
  assert.equal(data.count, data.repeaters.length);
  assert.deepEqual(data.repeaters.map((r) => r.callsign), ['Atest', 'zTEST']);
  assert.deepEqual(Object.keys(data.repeaters[0]), ['id', 'callsign', 'tx', 'rx', 'colorcode', 'city', 'lat', 'lng']);
  assert.equal(data.repeaters[0].colorcode, '1');
  assert.equal(data.repeaters[0].lat, 36.10849);
  assert.equal(data.repeaters[0].lng, -97.19637);
  const [numeric] = reduceFeed([device({ lat: '36.10849', lng: '-97.19637' })]).repeaters;
  assert.equal(numeric.lat, 36.10849);
  assert.equal(numeric.lng, -97.19637);
  assert.equal(reduceFeed([]).count, 0);
  for (const body of [null, {}, { error: 'unavailable' }, 'bad']) {
    assert.throws(() => reduceFeed(body), /expected an array/);
  }
});

test('fetch failures and malformed upstream responses propagate for snapshot preservation', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch');
  fetch.mock.mockImplementation(async () => new Response('unavailable', { status: 503 }));
  await assert.rejects(fetchRepeaters(), /HTTP 503/);
  fetch.mock.mockImplementation(async () => Response.json({ error: 'unavailable' }));
  await assert.rejects(fetchRepeaters(), /expected an array/);
  fetch.mock.mockImplementation(async () => new Response('not JSON'));
  await assert.rejects(fetchRepeaters(), SyntaxError);
  fetch.mock.mockImplementation(async () => Response.json([device(), device({ lat: 35.9495, lng: -94.4235 })]));
  assert.equal((await fetchRepeaters()).count, 1);
  assert.equal(fetch.mock.calls.at(-1)?.arguments[0],
    'https://api.brandmeister.network/v2/device/?repeater=1');
});

test('committed snapshot has matching counts and string IDs', () => {
  const data = snapshot;
  assert.equal(data.count, data.repeaters.length);
  assert.ok(data.repeaters.every((r) => typeof r.id === 'string'));
  assert.ok(data.repeaters.every((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng)));
});
