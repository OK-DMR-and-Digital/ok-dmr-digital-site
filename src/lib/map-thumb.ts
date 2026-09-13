// A static map thumbnail built from OpenStreetMap tiles at build time: no map library,
// no client JS. Returns the tiles that cover a width × height box centred on the point,
// each with its offset inside that box.
const TILE = 256;
export const TILE_URL = 'https://tile.openstreetmap.org';

export type ThumbTile = { src: string; left: number; top: number };

export function mapThumb(lat: number, lon: number, width: number, height: number, zoom = 14) {
  const n = 2 ** zoom;
  const rad = (lat * Math.PI) / 180;
  // Web Mercator, in global pixels at this zoom.
  const px = ((lon + 180) / 360) * n * TILE;
  const py = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n * TILE;
  const x0 = px - width / 2;
  const y0 = py - height / 2;

  const tiles: ThumbTile[] = [];
  for (let ty = Math.floor(y0 / TILE); ty <= Math.floor((y0 + height - 1) / TILE); ty++) {
    for (let tx = Math.floor(x0 / TILE); tx <= Math.floor((x0 + width - 1) / TILE); tx++) {
      tiles.push({
        src: `${TILE_URL}/${zoom}/${((tx % n) + n) % n}/${ty}.png`,
        left: Math.round(tx * TILE - x0),
        top: Math.round(ty * TILE - y0),
      });
    }
  }
  return tiles;
}

export function osmLink(lat: number, lon: number, zoom = 16) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=${zoom}/${lat}/${lon}`;
}
