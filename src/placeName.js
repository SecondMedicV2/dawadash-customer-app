// The place name shown for a GPS fix ("Hazratganj, Lucknow") instead of bare coordinates.
// Asks Photon (photon.komoot.io, OpenStreetMap data, no key, allows calls from a browser) once per GPS refresh.
// Without an answer it falls back to the nearest service locality, then to the coordinates.
const REVERSE_URL = 'https://photon.komoot.io/reverse';
const NEAR_KM = 3;
// Kept here (same points as erpApi.js LOCALITY_POINTS) so this file loads on its own in tests.
const POINTS = {
  'Gomti Nagar': { lat: 26.856, lng: 81.005 },
  Hazratganj: { lat: 26.851, lng: 80.946 },
  Aliganj: { lat: 26.893, lng: 80.942 },
  'Indira Nagar': { lat: 26.879, lng: 80.999 },
  Mahanagar: { lat: 26.873, lng: 80.96 },
};

export function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** The service locality within 3 km of the point, or null. */
export function nearestLocality(coords, points = POINTS) {
  let best = null;
  for (const [name, p] of Object.entries(points)) {
    const km = distanceKm(coords, p);
    if (km <= NEAR_KM && (!best || km < best.km)) best = { name, km };
  }
  return best?.name ?? null;
}

export const coordsLabel = (c) => `GPS (${c.lat.toFixed(3)}, ${c.lng.toFixed(3)})`;

/** "Area, City" from a Photon answer (GeoJSON), or null when it names nothing. */
export function nameFromReverse(r) {
  const p = r?.features?.[0]?.properties;
  if (!p) return null;
  const city = String(p.city || p.county || '').trim();
  const area = String(p.district || p.locality || p.suburb || p.neighbourhood || '').trim();
  const parts = [area, city].filter((x, i, all) => x && all.indexOf(x) === i);
  if (!parts.length && p.state) parts.push(String(p.state));
  return parts.length ? parts.join(', ') : null;
}

/** The place name for a GPS fix. Never throws. */
export async function lookupPlaceName(coords, fetchImpl = globalThis.fetch, timeoutMs = 6000) {
  const near = nearestLocality(coords);
  const fallback = near ? `Near ${near}, Lucknow` : coordsLabel(coords);
  if (typeof fetchImpl !== 'function') return fallback;
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const q = `lat=${coords.lat}&lon=${coords.lng}&lang=en`;
    const res = await fetchImpl(`${REVERSE_URL}?${q}`, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res.ok) return fallback;
    return nameFromReverse(await res.json()) || fallback;
  } catch {
    return fallback;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
