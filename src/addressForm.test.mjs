import test from 'node:test';
import assert from 'node:assert/strict';
import { addressPayload, addressProblem, fillFromPlace, namesAnotherPlace } from './addressForm.mjs';

const home = { id: 'a1', label: 'Home', addressLine: '12 Park Road', locality: 'Hazratganj', city: 'Lucknow', pincode: '226001', latitude: 26.85, longitude: 80.95 };

test('picking another place replaces the area and never keeps the old pin code', () => {
  const picked = { lat: 26.75, lng: 81.05, place: { area: 'Gomti Nagar', city: 'Lucknow', pincode: '' } };
  const next = fillFromPlace(home, picked, home);
  assert.equal(next.locality, 'Gomti Nagar');
  assert.equal(next.pincode, '');
  assert.equal(next.addressLine, '12 Park Road');
  assert.equal(fillFromPlace({ ...home, pincode: '226010' }, picked, home).pincode, '226010', 'a newly typed pin code stays');
});

test('picking the spot while at the saved address keeps its words', () => {
  const next = fillFromPlace(home, { lat: 26.851, lng: 80.951, place: { area: 'Ward 7', city: 'Lucknow', pincode: '226002' } }, home);
  assert.deepEqual(next, home);
});

test('only a GPS spot becomes the exact spot for the rider', () => {
  const gps = addressPayload(home, { address: home, picked: { lat: 1, lng: 2, exact: true } });
  assert.deepEqual([gps.latitude, gps.longitude, gps.pin], [1, 2, { lat: 1, lng: 2 }]);
  assert.equal(addressPayload(home, { address: home, picked: { lat: 1, lng: 2, exact: false } }).pin, null);
});

test('an edit forgets the old spot when the house changes and keeps it when only the label changes', () => {
  assert.equal(addressPayload({ ...home, addressLine: '99 Other Road' }, { address: home }).pin, null);
  const relabelled = addressPayload({ ...home, label: 'Mum' }, { address: home });
  assert.equal('pin' in relabelled, false);
  assert.equal('latitude' in relabelled, false);
  assert.equal('isDefault' in relabelled, false);
});

test('checks the fields and notices another place', () => {
  assert.equal(addressProblem(home), null);
  assert.match(addressProblem({ ...home, pincode: '2260' }), /6-digit/);
  assert.equal(namesAnotherPlace({ ...home, locality: ' hazratganj ' }, home), false);
  assert.equal(namesAnotherPlace({ ...home, pincode: '226010' }, home), true);
});
