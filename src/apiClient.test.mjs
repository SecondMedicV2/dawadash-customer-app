import assert from 'node:assert/strict';
import test from 'node:test';
import { apiRequest, inrPaise, mapOfferToMedicine, normalizeUser } from './apiClient.js';

test('inrPaise formats exact rupees and paise cleanly', () => {
  assert.equal(inrPaise(2900), '₹29');
  assert.equal(inrPaise(3350), '₹33.50');
  assert.equal(inrPaise(0), '₹0');
});

test('mapOfferToMedicine marks items the store cannot sell online yet', () => {
  const base = { medicineId: 'm', name: 'Thermometer', availableQuantity: 5 };
  assert.equal(mapOfferToMedicine({ ...base, orderable: false }).notOrderable, true);
  assert.equal(mapOfferToMedicine({ ...base, orderable: true }).notOrderable, false);
  assert.equal(mapOfferToMedicine(base).notOrderable, false, 'an older API that does not say keeps working');
});

test('mapOfferToMedicine maps backend inventory offer to catalog model', () => {
  const mapped = mapOfferToMedicine({
    inventoryId: 'inv-1',
    retailerId: 'ret-1',
    retailerName: 'Shree Ram Medical Store',
    distanceKm: 0.4,
    medicineId: 'med-dolo-650',
    name: 'Dolo 650mg Tablet',
    brand: 'Micro Labs Ltd',
    saltComposition: 'Paracetamol',
    strength: '650mg',
    dosageForm: 'Tablet',
    packSize: '15 Tablets',
    category: 'Fever & Pain',
    schedule: 'OTC',
    prescriptionRequired: false,
    stockQuantity: 14,
    inStock: true,
    mrpPaise: 3350,
    sellingPricePaise: 2900,
    discountPaise: 150,
    gstRatePercent: 12,
    finalUnitPricePaise: 3080,
    equivalents: [],
  });

  assert.equal(mapped.id, 'med-dolo-650');
  assert.equal(mapped.type, 'OTC');
  assert.equal(mapped.stockQuantity, 14);
  assert.equal(mapped.finalUnitPricePaise, 3080);
  assert.equal(mapped.isOutOfStock, false);
});

test('apiRequest attaches Authorization and throws structured ApiError on non-OK', async () => {
  let seenAuth = '';
  const okData = await apiRequest('/v1/health', { token: 'tok-123' }, async (_url, opts) => {
    seenAuth = opts.headers.Authorization;
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  });
  assert.equal(seenAuth, 'Bearer tok-123');
  assert.equal(okData.ok, true);

  await assert.rejects(
    () => apiRequest('/v1/orders', { method: 'POST', body: {}, token: null }, async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: 'Role mismatch', code: 'ROLE_MISMATCH' }),
    })),
    (err) => err.status === 403 && err.code === 'ROLE_MISMATCH',
  );
});

test('normalizeUser preserves backend snake_case full_name over email fallback', () => {
  const normalized = normalizeUser({
    id: 'usr-1',
    full_name: 'Pritesh Sharma',
    email: 'wearepjsm@gmail.com',
    phone: '+919076083806',
  });
  assert.equal(normalized.name, 'Pritesh Sharma');
  assert.equal(normalized.fullName, 'Pritesh Sharma');
  assert.equal(normalized.phone, '+91 9076083806');
  assert.equal(normalized.rawPhone, '9076083806');

  const fallback = normalizeUser({ id: 'usr-2', email: 'wearepjsm@gmail.com' });
  assert.equal(fallback.name, 'wearepjsm@gmail.com');
  assert.equal(fallback.fullName, 'wearepjsm@gmail.com');
});

test('an answer that breaks off halfway is an error, never an empty answer', async () => {
  let calls = 0;
  const cutOff = async () => {
    calls += 1;
    return new Response(new ReadableStream({
      pull(c) {
        c.enqueue(new TextEncoder().encode('{"items":['));
        c.error(new TypeError('network error'));
      },
    }), { status: 200 });
  };
  await assert.rejects(apiRequest('/v2/areas', { token: null }, cutOff));
  assert.equal(calls, 2, 'a failed read is tried once more');
});
