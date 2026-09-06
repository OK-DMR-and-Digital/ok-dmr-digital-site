import L from 'leaflet';
import leafletStyles from 'leaflet/dist/leaflet.css?url';
import mapStyles from './repeater-map.css?url';
import type { Feature } from 'geojson';
import type { Repeater } from '../../lib/brandmeister.ts';
import oklahoma from '../../data/oklahoma-boundary.json';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const validPosition = (r: Repeater) => Number.isFinite(r.lat) && Number.isFinite(r.lng) &&
  Math.abs(r.lat) <= 90 && Math.abs(r.lng) <= 180;

let styles: Promise<void[]> | null = null;
export function loadMapStyles() {
  return styles ??= Promise.all([leafletStyles, mapStyles].map((href) => new Promise<void>((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve();
    link.onerror = () => {
      link.remove();
      reject(new Error('Map styles could not load'));
    };
    document.head.append(link);
  }))).catch((err) => {
    styles = null;
    throw err;
  });
}

function popup(rows: Repeater[]) {
  const container = document.createElement('div');
  container.className = 'bm-map-popup';
  for (const r of rows) {
    const section = document.createElement('div');
    section.className = 'bm-map-entry';
    const title = document.createElement('strong');
    title.textContent = r.callsign;
    section.append(title);
    for (const text of [r.city, `DMR ID: ${r.id}`, `Repeater TX: ${r.tx || '—'} MHz`,
      `Repeater RX: ${r.rx || '—'} MHz`, `Color code: ${r.colorcode || '—'}`]) {
      const line = document.createElement('div');
      line.textContent = text;
      section.append(line);
    }
    container.append(section);
  }
  return container;
}

export function createRepeaterMap(container: HTMLElement, { onTileError }: { onTileError: () => void }) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = L.map(container, {
    scrollWheelZoom: false,
    zoomSnap: 0,
    zoomAnimation: !reducedMotion,
    fadeAnimation: !reducedMotion,
    markerZoomAnimation: !reducedMotion,
  });
  let pinchFrame = 0;
  let pinchZoom = 0;
  let pinchPoint: L.Point;
  const onPinch = (event: WheelEvent) => {
    if (!event.ctrlKey || event.deltaY === 0) return;
    event.preventDefault();
    pinchZoom = Math.max(-0.35, Math.min(0.35, pinchZoom - event.deltaY / 150));
    pinchPoint = map.mouseEventToContainerPoint(event);
    if (pinchFrame) return;
    pinchFrame = requestAnimationFrame(() => {
      const zoom = Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), map.getZoom() + pinchZoom));
      map.setZoomAround(pinchPoint, zoom, { animate: false });
      pinchZoom = 0;
      pinchFrame = 0;
    });
  };
  container.addEventListener('wheel', onPinch, { passive: false });
  const tiles = L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 });
  tiles.on('tileerror', onTileError);
  tiles.addTo(map);
  const outline = L.geoJSON(oklahoma as Feature, {
    interactive: false,
    style: { color: '#416b48', weight: 1.5, opacity: 0.7, fill: false },
  }).addTo(map);
  const markers = L.layerGroup().addTo(map);
  let positions: L.LatLngTuple[] = [];
  const reset = () => map.fitBounds(outline.getBounds(), { padding: [16, 16], animate: false });
  reset();

  return {
    setRows(rows: Repeater[]) {
      map.closePopup();
      markers.clearLayers();
      const groups = new Map<string, Repeater[]>();
      for (const r of rows.filter(validPosition)) {
        const key = `${r.lat},${r.lng}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(r);
      }
      positions = [];
      for (const group of groups.values()) {
        const { lat, lng } = group[0];
        positions.push([lat, lng]);
        const label = group.map((r) => `${r.callsign}, ${r.id}`).join('; ');
        const icon = L.divIcon({
          className: 'bm-map-marker',
          html: group.length > 1 ? String(group.length) : '',
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        L.marker([lat, lng], { icon, title: label, alt: label, keyboard: true })
          .bindPopup(() => popup(group), { maxWidth: 280, maxHeight: 240 })
          .addTo(markers);
      }
      return { mapped: rows.filter(validPosition).length, sites: groups.size };
    },
    fit() {
      if (positions.length) map.fitBounds(L.latLngBounds(positions), {
        padding: [32, 32], maxZoom: 13, animate: false,
      });
    },
    reset,
    resize() { map.invalidateSize({ pan: false }); },
    destroy() {
      container.removeEventListener('wheel', onPinch);
      cancelAnimationFrame(pinchFrame);
      map.remove();
    },
  };
}
