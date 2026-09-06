// GeoJSON positions are [longitude, latitude]. Return boundary membership separately
// so points on either an exterior or a hole's edge are included.
import type { Geometry, Position } from 'geojson';

type Membership = 'inside' | 'boundary' | 'outside';
function inRing([x, y]: Position, ring: Position[]): Membership {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j];
    const [bx, by] = ring[i];
    const cross = (x - ax) * (by - ay) - (y - ay) * (bx - ax);
    if (
      Math.abs(cross) <= 1e-12 &&
      x >= Math.min(ax, bx) && x <= Math.max(ax, bx) &&
      y >= Math.min(ay, by) && y <= Math.max(ay, by)
    ) return 'boundary';

    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) {
      inside = !inside;
    }
  }
  return inside ? 'inside' : 'outside';
}

export function pointInGeometry(point: Position, geometry: Geometry) {
  if (!point.every(Number.isFinite)) return false;
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates]
    : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
  return polygons.some(([outer, ...holes]) => {
    const exterior = inRing(point, outer);
    if (exterior === 'boundary') return true;
    if (exterior === 'outside') return false;
    const interiors = holes.map((ring) => inRing(point, ring));
    return interiors.includes('boundary') || !interiors.includes('inside');
  });
}
