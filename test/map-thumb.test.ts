import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapThumb, osmLink } from '../src/lib/map-thumb.ts';

test('thumbnail tiles cover the whole box around the point', () => {
  const width = 144;
  const height = 96;
  const tiles = mapThumb(35.6228, -97.48951, width, height);
  assert.ok(tiles.length >= 1 && tiles.length <= 4);
  for (const t of tiles) assert.match(t.src, /^https:\/\/tile\.openstreetmap\.org\/14\/\d+\/\d+\.png$/);

  // Every pixel of the box falls inside some tile.
  for (const [x, y] of [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1], [72, 48]]) {
    assert.ok(tiles.some((t) => x >= t.left && x < t.left + 256 && y >= t.top && y < t.top + 256), `${x},${y}`);
  }
});

test('the point lands on the expected tile', () => {
  // Edmond at z14 is tile x=3755, y=6454.
  const [first] = mapThumb(35.6228, -97.48951, 1, 1);
  assert.equal(first.src, 'https://tile.openstreetmap.org/14/3755/6454.png');
});

test('osm link carries a marker at the position', () => {
  assert.equal(
    osmLink(35.20935, -97.44728),
    'https://www.openstreetmap.org/?mlat=35.20935&mlon=-97.44728#map=16/35.20935/-97.44728',
  );
});
