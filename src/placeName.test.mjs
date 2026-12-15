import test from 'node:test';
import assert from 'node:assert/strict';
import { coordsLabel, lookupPlaceName, nameFromReverse, nearestLocality } from './placeName.js';

const hazratganj = { lat: 26.8505, lng: 80.9465 };
const far = { lat: 19.07, lng: 72.87 };

test('nearest service locality within 3 km', () => {
  assert.equal(nearestLocality(hazratganj), 'Hazratganj');
  assert.equal(nearestLocality(far), null);
});

const photon = (props) => ({ type: 'FeatureCollection', features: props ? [{ properties: props }] : [] });

test('names the area and city from the reverse geocoder', () => {
  assert.equal(nameFromReverse(photon({ name: 'DRM Office', district: 'Hazratganj', city: 'Lucknow' })), 'Hazratganj, Lucknow');
  assert.equal(nameFromReverse(photon({ locality: 'Vinay Khand', county: 'Lucknow' })), 'Vinay Khand, Lucknow');
  assert.equal(nameFromReverse(photon({ city: 'Lucknow', district: 'Lucknow' })), 'Lucknow');
  assert.equal(nameFromReverse(photon({ state: 'Uttar Pradesh' })), 'Uttar Pradesh');
  assert.equal(nameFromReverse(photon(null)), null);
  assert.equal(nameFromReverse(null), null);
});

test('lookup uses the network answer, else a nearby locality, else the coordinates', async () => {
  let asked = '';
  const ok = async (url) => { asked = url; return { ok: true, json: async () => photon({ district: 'Mahanagar', city: 'Lucknow' }) }; };
  assert.equal(await lookupPlaceName(hazratganj, ok), 'Mahanagar, Lucknow');
  assert.match(asked, /lat=26\.8505&lon=80\.9465&lang=en/);

  const down = async () => { throw new Error('offline'); };
  assert.equal(await lookupPlaceName(hazratganj, down), 'Near Hazratganj, Lucknow');
  assert.equal(await lookupPlaceName(far, down), coordsLabel(far));
  assert.equal(await lookupPlaceName(far, async () => ({ ok: false })), coordsLabel(far));
});
