import assert from 'node:assert/strict';
import test from 'node:test';
import { customerApi } from './apiClient.js';
import {
  findNearestLiveArea,
  looksLikeCoordinates,
  reverseGeocodePlace,
  searchPlaces,
} from './locationService.mjs';

test('findNearestLiveArea finds the closest live area in any city', () => {
  const areas = [
    { name: 'Hazratganj', city: 'Lucknow', lat: 26.8467, lng: 80.9462 },
    { name: 'Seawoods', city: 'Navi Mumbai', lat: 19.0213, lng: 73.0169 },
    { name: 'Kothrud', city: 'Pune', lat: 18.5074, lng: 73.8077 },
  ];

  // Near Kharghar / Nerul in Navi Mumbai
  const nearNaviMumbai = findNearestLiveArea({ lat: 19.0330, lng: 73.0297 }, areas);
  assert.equal(nearNaviMumbai.name, 'Seawoods');
  assert.equal(nearNaviMumbai.city, 'Navi Mumbai');
  assert.equal(nearNaviMumbai.label, 'Seawoods, Navi Mumbai');

  // Near Deccan in Pune
  const nearPune = findNearestLiveArea({ lat: 18.5167, lng: 73.8415 }, areas);
  assert.equal(nearPune.name, 'Kothrud');
  assert.equal(nearPune.city, 'Pune');
});

test('searchPlaces queries Photon within India bbox, supports pin code, drops outside-India and duplicate results', async () => {
  let requestedUrl = '';
  const mockFetch = async (url) => {
    requestedUrl = String(url);
    return {
      ok: true,
      json: async () => ({
        features: [
          // Valid result in Navi Mumbai for 400706
          {
            geometry: { coordinates: [73.0169, 19.0213] },
            properties: { district: 'Seawoods', city: 'Navi Mumbai', postcode: '400706', countrycode: 'IN' },
          },
          // Duplicate of the same place
          {
            geometry: { coordinates: [73.0170, 19.0214] },
            properties: { district: 'Seawoods', city: 'Navi Mumbai', postcode: '400706', countrycode: 'IN' },
          },
          // Outside India lat/lng (dropped even if bbox header ignored)
          {
            geometry: { coordinates: [-0.1276, 51.5072] },
            properties: { name: 'London', city: 'London', postcode: '400706', countrycode: 'GB' },
          },
          // Outside India bbox (Karachi)
          {
            geometry: { coordinates: [67.0011, 24.8607] },
            properties: { name: 'Clifton', city: 'Karachi', countrycode: 'PK' },
          },
        ],
      }),
    };
  };

  const results = await searchPlaces('400706', { fetchImpl: mockFetch });
  assert.match(requestedUrl, /https:\/\/photon\.komoot\.io\/api\?/);
  assert.match(requestedUrl, /bbox=68%2C6%2C97\.5%2C37\.5|bbox=68,6,97\.5,37\.5/);
  assert.equal(results.length, 1);
  assert.equal(results[0].area, 'Seawoods');
  assert.equal(results[0].city, 'Navi Mumbai');
  assert.equal(results[0].pincode, '400706');
  assert.equal(looksLikeCoordinates(results[0].label), false);
});

test('reverseGeocodePlace returns a place name and never returns coordinates', async () => {
  const areas = [
    { name: 'Seawoods', city: 'Navi Mumbai', lat: 19.0213, lng: 73.0169 },
  ];

  // Photon succeeds
  const okPlace = await reverseGeocodePlace(
    { lat: 19.0213, lng: 73.0169 },
    {
      areas,
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          features: [
            { properties: { suburb: 'Seawoods', city: 'Navi Mumbai', postcode: '400706' } },
          ],
        }),
      }),
    },
  );
  assert.equal(okPlace.label, 'Seawoods, Navi Mumbai');
  assert.equal(looksLikeCoordinates(okPlace.label), false);
  assert.doesNotMatch(okPlace.label, /19\.021|73\.016/);

  // Photon fails -> falls back to "Near <nearest live area>"
  const nearArea = await reverseGeocodePlace(
    { lat: 19.03, lng: 73.02 },
    { areas, fetchImpl: async () => ({ ok: false, status: 503 }) },
  );
  assert.equal(nearArea.label, 'Near Seawoods, Navi Mumbai');
  assert.equal(looksLikeCoordinates(nearArea.label), false);

  // Photon fails & no live areas -> "Your current location"
  const generic = await reverseGeocodePlace(
    { lat: 19.03, lng: 73.02 },
    { areas: [], fetchImpl: async () => { throw new Error('network'); } },
  );
  assert.equal(generic.label, 'Your current location');
  assert.equal(looksLikeCoordinates(generic.label), false);
});

test('customerApi uses /v2/areas and finds nearby stores from a live area', async () => {
  const origFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith('/v2/areas')) {
      return new Response(
        JSON.stringify({
          areas: [{ name: 'Seawoods', city: 'Navi Mumbai', lat: 19.0213, lng: 73.0169 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (String(url).includes('/v2/stores/nearby')) {
      return new Response(
        JSON.stringify({
          stores: [{ id: 'SW01', pharmacyName: 'SECONDMEDIC SEAWOODS', locality: 'Seawoods', distanceKm: 0.2 }],
          retailers: [{ id: 'SW01', pharmacyName: 'SECONDMEDIC SEAWOODS', locality: 'Seawoods', distanceKm: 0.2 }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(JSON.stringify({}), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    const { areas } = await customerApi.getAreas();
    assert.equal(areas.length, 1);
    assert.equal(areas[0].name, 'Seawoods');

    const nearby = await customerApi.getNearbyRetailers({ lat: areas[0].lat, lng: areas[0].lng });
    assert.equal(nearby.stores.length, 1);
    assert.equal(nearby.stores[0].id, 'SW01');
    assert.match(calls[0], /\/v2\/areas$/);
    assert.match(calls[1], /\/v2\/stores\/nearby\?lat=19\.0213&lng=73\.0169$/);
  } finally {
    globalThis.fetch = origFetch;
  }
});
