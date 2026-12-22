import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildProductAboutText,
  buildProductDetailRows,
  buildReorderPlan,
  computeDeliveryFeePaise,
  formatBatchExpiry,
  formatCountdown,
  fuzzyMatchMedicine,
  humanizeErrorMessage,
  normalizeOrderStatus,
} from './utils/trustHelpers.mjs';
import { approveSubstitute } from './deliveryOperations.mjs';

describe('Customer trust & UX helpers', () => {
  it('computes unified delivery fee: Rs 20 under Rs 100, FREE at Rs 100+', () => {
    assert.equal(computeDeliveryFeePaise('store_delivery', 0), 2000);
    assert.equal(computeDeliveryFeePaise('store_delivery', 9999), 2000);
    assert.equal(computeDeliveryFeePaise('store_delivery', 10000), 0);
    assert.equal(computeDeliveryFeePaise('store_delivery', 50000), 0);
    assert.equal(computeDeliveryFeePaise('counter_pickup', 2000), 0);
  });

  it('formats batch and expiry cleanly', () => {
    assert.equal(formatBatchExpiry('ABC123', 'Mar 2028'), 'Batch ABC123 · Expires Mar 2028');
    assert.equal(formatBatchExpiry('ABC123', null), 'Batch ABC123');
    assert.equal(formatBatchExpiry(null, '12/2028'), 'Expires 12/2028');
    assert.equal(formatBatchExpiry(null, null), null);
  });

  it('normalizes canonical and legacy statuses consistently', () => {
    assert.equal(normalizeOrderStatus('OUT_FOR_DELIVERY'), 'out_for_delivery');
    assert.equal(normalizeOrderStatus('rider_assigned'), 'rider_assigned');
    assert.equal(normalizeOrderStatus(null), 'submitted');
  });

  it('humanizes technical HTTP and network errors', () => {
    assert.match(humanizeErrorMessage({ message: 'Request failed (503)', status: 503 }), /temporarily unavailable/i);
    assert.match(humanizeErrorMessage({ message: 'Request failed (401)', status: 401 }), /log in/i);
    assert.match(humanizeErrorMessage({ message: 'Failed to fetch' }), /offline/i);
    assert.equal(humanizeErrorMessage({ message: 'Insufficient stock for Dolo 650.' }), 'Insufficient stock for Dolo 650.');
  });

  it('tolerates minor misspellings and searches salt/brand names', () => {
    const med = { name: 'Dolo 650mg Tablet', salt: 'Paracetamol', brand: 'Micro Labs' };
    assert.equal(fuzzyMatchMedicine(med, 'paracetamol'), true);
    assert.equal(fuzzyMatchMedicine(med, 'paracetmol'), true);
    assert.equal(fuzzyMatchMedicine(med, 'micro'), true);
    assert.equal(fuzzyMatchMedicine(med, 'amoxicillin'), false);
  });

  it('buildReorderPlan rechecks live stock and flags Rx requirements', () => {
    const order = {
      prescriptionRequired: false,
      items: [
        { itemId: 'm1', medicineName: 'Med 1', quantity: 2, prescriptionRequired: true },
        { itemId: 'm2', medicineName: 'Med 2', quantity: 1, prescriptionRequired: false },
      ],
    };
    const live = new Map([
      ['m1', { stockQuantity: 5, isOutOfStock: false, prescriptionRequired: true }],
      ['m2', { stockQuantity: 0, isOutOfStock: true, prescriptionRequired: false }],
    ]);
    const plan = buildReorderPlan(order, live);
    assert.equal(plan.added.length, 1);
    assert.equal(plan.added[0].id, 'm1');
    assert.equal(plan.unavailable.length, 1);
    assert.equal(plan.unavailable[0].id, 'm2');
    assert.equal(plan.requiresRxCheck, true);
  });

  it('formatCountdown returns null once expired', () => {
    const now = Date.parse('2026-12-19T12:00:00Z');
    assert.equal(formatCountdown('2026-12-19T12:02:05Z', now), '2:05');
    assert.equal(formatCountdown('2026-12-19T11:59:59Z', now), null);
  });

  it('approveSubstitute calls real respondSubstitution adapter and validates decision', async () => {
    const calls = [];
    const fakeApi = {
      respondSubstitution: async (orderId, proposalId, decision) => {
        calls.push({ orderId, proposalId, decision });
        return { ok: true, decision };
      },
    };
    const res = await approveSubstitute(
      { orderId: 'ord-1', proposalId: 'prop-1', decision: 'PARTIAL_FULFILLMENT' },
      fakeApi,
    );
    assert.equal(res.ok, true);
    assert.deepEqual(calls[0], { orderId: 'ord-1', proposalId: 'prop-1', decision: 'PARTIAL_FULFILLMENT' });
    await assert.rejects(
      () => approveSubstitute({ orderId: 'ord-1', proposalId: 'prop-1', decision: 'AUTO_ACCEPT' }, fakeApi),
      /Decision must be/,
    );
  });

  it('buildProductDetailRows omits empty dash fields and falls back to selectedRetailer distance', () => {
    const rows = buildProductDetailRows(
      {
        name: '3D Flam 25mg Injection',
        retailerId: 'SEAWOODS',
        retailerName: 'SEAWOODS STORE',
        brand: '',
        saltComposition: '',
        strength: '',
        dosageForm: '',
        packSize: '',
        category: '',
        prescriptionRequired: true,
        mrpPaise: 542,
        sellingPricePaise: 542,
        gstRatePercent: 5,
        availableQuantity: 2,
        inStock: true,
      },
      {
        price: '₹5.42',
        mrp: '₹5.42',
        selectedRetailer: { id: 'SEAWOODS', distanceKm: 1.4 },
      },
    );

    assert.equal(rows.some((r) => r.value === '-'), false);
    assert.deepEqual(rows.map((r) => r.label), [
      'Type',
      'MRP',
      'Your price',
      'GST',
      'Retailer',
      'Distance',
      'Availability',
    ]);
    assert.equal(rows.find((r) => r.label === 'Distance')?.value, '1.4 km');

    const about = buildProductAboutText({
      name: '3D Flam 25mg Injection',
      brand: '',
      category: '',
      dosageForm: '',
      prescriptionRequired: true,
    });
    assert.equal(about.includes('()'), false);
    assert.equal(about.includes('  '), false);
    assert.match(about, /^3D Flam 25mg Injection is a medicine\. A valid prescription/);
  });
});
