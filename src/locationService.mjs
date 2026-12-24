// Location & Photon geocoding helpers for DawaDash Customer App.
// Enforces India bounding box (68,6,97.5,37.5), deduplicates search results,
// and ensures user-facing place labels never expose raw latitude/longitude.

export const INDIA_BBOX = '68,6,97.5,37.5';
export const PHOTON_API_BASE = 'https://photon.komoot.io';

export function isWithinIndia(lat, lng) {
  return (
    Number.isFinite(lat)
    && Number.isFinite(lng)
    && lat >= 6
    && lat <= 37.5
    && lng >= 68
    && lng <= 97.5
  );
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = (
    Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  );
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export function looksLikeCoordinates(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  return /^[+-]?\d{1,3}\.\d{2,}\s*,\s*[+-]?\d{1,3}\.\d{2,}$/.test(s);
}

export function formatAreaLabel(area) {
  if (!area) return '';
  const name = String(area.name || '').trim();
  const city = String(area.city || '').trim();
  if (name && city && name.toLowerCase() !== city.toLowerCase()) {
    return `${name}, ${city}`;
  }
  return name || city;
}

/** The phone is within 2 km of a saved address, so its spot can stand for that address. Saved points can be a little off. */
export function isAtAddress(address, at) {
  return address?.latitude != null && address?.longitude != null
    && haversineKm(Number(address.latitude), Number(address.longitude), at.lat, at.lng) <= 2;
}

export function findNearestLiveArea(coords, areas = []) {
  if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lng))) {
    return null;
  }
  const lat = Number(coords.lat);
  const lng = Number(coords.lng);

  let best = null;
  for (const area of areas || []) {
    const aLat = Number(area?.lat);
    const aLng = Number(area?.lng);
    if (!Number.isFinite(aLat) || !Number.isFinite(aLng)) continue;
    const distanceKm = haversineKm(lat, lng, aLat, aLng);
    if (!best || distanceKm < best.distanceKm) {
      best = {
        name: String(area.name || '').trim(),
        city: String(area.city || '').trim(),
        lat: aLat,
        lng: aLng,
        label: formatAreaLabel(area),
        distanceKm,
      };
    }
  }
  return best;
}

function extractPlaceParts(properties = {}) {
  const area = String(
    properties.district
    || properties.suburb
    || properties.locality
    || properties.neighbourhood
    || properties.name
    || properties.street
    || '',
  ).trim();

  const city = String(
    properties.city
    || properties.town
    || properties.village
    || properties.county
    || properties.state_district
    || '',
  ).trim();

  const state = String(properties.state || '').trim();
  const rawPin = String(properties.postcode || '').trim();
  const pincode = /^\d{6}$/.test(rawPin) ? rawPin : '';

  const parts = [];
  const pushUnique = (val) => {
    const clean = String(val || '').trim();
    if (!clean || looksLikeCoordinates(clean)) return;
    if (!parts.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
  };

  pushUnique(area);
  pushUnique(city);
  if (!area && !city) pushUnique(state);
  if (pincode) pushUnique(pincode);

  return {
    area: looksLikeCoordinates(area) ? '' : (area || city),
    city: looksLikeCoordinates(city) ? '' : city,
    pincode,
    label: parts.join(', '),
  };
}

export async function searchPlaces(query, { fetchImpl = globalThis.fetch, limit = 8 } = {}) {
  const cleanQuery = String(query || '').trim();
  if (cleanQuery.length < 2 || typeof fetchImpl !== 'function') {
    return [];
  }

  const url = `${PHOTON_API_BASE}/api?q=${encodeURIComponent(cleanQuery)}&bbox=${INDIA_BBOX}&limit=${limit}&lang=en`;
  const res = await fetchImpl(url);
  if (!res?.ok) return [];

  const data = await res.json().catch(() => ({}));
  const features = Array.isArray(data?.features) ? data.features : [];
  const seen = new Set();
  const out = [];

  for (const feat of features) {
    const coords = feat?.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!isWithinIndia(lat, lng)) continue;

    const cc = String(feat?.properties?.countrycode || '').trim().toUpperCase();
    if (cc && cc !== 'IN') continue;

    const parts = extractPlaceParts(feat.properties || {});
    if (!parts.label || looksLikeCoordinates(parts.label)) continue;

    const dedupeKey = `${parts.label.toLowerCase()}|${parts.area.toLowerCase()}|${parts.city.toLowerCase()}|${parts.pincode}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    out.push({
      id: `${dedupeKey}:${out.length}`,
      name: parts.area || parts.city || parts.label,
      area: parts.area,
      city: parts.city,
      pincode: parts.pincode,
      label: parts.label,
      lat,
      lng,
    });
  }

  return out;
}

export async function reverseGeocodePlace(coords, { areas = [], fetchImpl = globalThis.fetch } = {}) {
  const lat = Number(coords?.lat);
  const lng = Number(coords?.lng);

  if (Number.isFinite(lat) && Number.isFinite(lng) && typeof fetchImpl === 'function') {
    try {
      const url = `${PHOTON_API_BASE}/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&lang=en`;
      const res = await fetchImpl(url);
      if (res?.ok) {
        const data = await res.json().catch(() => ({}));
        const feat = Array.isArray(data?.features) ? data.features[0] : null;
        if (feat?.properties) {
          const parts = extractPlaceParts(feat.properties);
          const cleanLabel = [parts.area, parts.city]
            .filter((v, idx, arr) => v && !looksLikeCoordinates(v) && arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === idx)
            .join(', ');
          const resolved = cleanLabel || parts.label;
          if (resolved && !looksLikeCoordinates(resolved)) {
            return {
              label: resolved,
              area: parts.area,
              city: parts.city,
              pincode: parts.pincode,
              source: 'photon',
            };
          }
        }
      }
    } catch {
      // Fall back to nearest live area or generic label below.
    }
  }

  const nearest = findNearestLiveArea({ lat, lng }, areas);
  if (nearest && nearest.label && !looksLikeCoordinates(nearest.label)) {
    return {
      label: `Near ${nearest.label}`,
      area: nearest.name,
      city: nearest.city,
      pincode: '',
      source: 'nearest_area',
    };
  }

  return {
    label: 'Your current location',
    area: '',
    city: '',
    pincode: '',
    source: 'fallback',
  };
}
