import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cancelNote, canCancelOrder, headlineOf, milestoneTimes, showsOtp, stageOf } from './orderDetails.mjs';

test('an order can be cancelled until it is delivered', () => {
  for (const status of ['store_assigned', 'preparing', 'ready_for_handoff', 'rider_assigned', 'picked_up', 'out_for_delivery']) assert.equal(canCancelOrder({ status }), true, status);
  for (const status of ['delivered', 'cancelled', 'returning_to_store', 'returned', 'rejected']) assert.equal(canCancelOrder({ status }), false, status);
  assert.match(cancelNote({ status: 'picked_up' }), /back to the pharmacy/);
  assert.doesNotMatch(cancelNote({ status: 'preparing' }), /back to the pharmacy/);
});

test('an order cancelled on the way reads as cancelled, one that could not be delivered does not', () => {
  const events = [{ metadata: { cancelledBy: 'CUSTOMER' } }];
  assert.equal(headlineOf({ status: 'returning_to_store', events }), 'This order was cancelled');
  assert.equal(headlineOf({ status: 'returning_to_store', events: [] }), 'Going back to the pharmacy');
  assert.equal(stageOf({ status: 'returning_to_store' }), -1);
});

test('the OTP shows only while the order is still to be handed over', () => {
  for (const status of ['store_assigned', 'out_for_delivery']) assert.equal(showsOtp({ status, deliveryOtp: '1234' }), true, status);
  for (const status of ['delivered', 'cancelled', 'returned']) assert.equal(showsOtp({ status, deliveryOtp: '1234' }), false, status);
  assert.equal(showsOtp({ status: 'out_for_delivery' }), false);
});

test('step times come from real status changes, not from edits to the order', () => {
  const events = [
    { fromStatus: null, toStatus: 'store_assigned', createdAt: 't0' },
    { fromStatus: 'preparing', toStatus: 'ready_for_handoff', createdAt: 't1' },
    { fromStatus: 'ready_for_handoff', toStatus: 'ready_for_handoff', createdAt: 't2' },
    { fromStatus: 'rider_assigned', toStatus: 'picked_up', createdAt: 't3' },
  ];
  assert.deepEqual(milestoneTimes({ createdAt: 't0', events }), ['t0', 't1', 't3', undefined]);
});

test('headline and stage agree for pickup and delivery', () => {
  assert.equal(headlineOf({ status: 'ready_for_handoff', fulfillmentMode: 'counter_pickup' }), 'Ready to collect');
  assert.equal(headlineOf({ status: 'ready_for_handoff', fulfillmentMode: 'store_delivery' }), 'Packed. Finding a rider');
  assert.equal(stageOf({ status: 'delivered' }), 5);
  assert.equal(stageOf({ status: 'cancelled' }), -1);
});
