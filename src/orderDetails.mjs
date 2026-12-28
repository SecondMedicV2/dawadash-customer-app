// What an order's status means for the customer: its stage, headline, step times and which actions are open.
import { normalizeOrderStatus } from './utils/trustHelpers.mjs';

export const when = (iso) => (iso ? new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

export function stageOf(order) {
  const status = normalizeOrderStatus(order.status);
  if (['rejected', 'cancelled', 'payment_failed', 'delivery_failed', 'refund_pending', 'refunded', 'returned', 'returning_to_store'].includes(status)) return -1;
  if (['order_placed', 'submitted', 'review_pending', 'store_assignment_pending', 'payment_confirmed', 'payment_pending'].includes(status)) return 1;
  if (['accepted', 'store_assigned', 'store_accepted', 'hold_manual_dispatch', 'preparing', 'ready_for_handoff', 'rider_assignment_pending', 'rider_assigned'].includes(status)) return 2;
  if (['picked_up', 'out_for_delivery'].includes(status)) return 3;
  if (['delivered', 'completed'].includes(status)) return 5;
  return 1;
}

export const statusTone = (status) => {
  const st = normalizeOrderStatus(status);
  if (['delivered', 'completed'].includes(st)) return 'ok';
  if (['rejected', 'cancelled', 'payment_failed', 'delivery_failed', 'returned', 'returning_to_store'].includes(st)) return 'err';
  if (['accepted', 'store_accepted', 'preparing', 'ready_for_handoff', 'rider_assigned', 'picked_up', 'out_for_delivery'].includes(st)) return 'mint';
  return 'warn';
};

const HEADLINES = {
  submitted: 'Waiting for your payment',
  payment_pending: 'Waiting for your payment',
  store_accepted: 'The pharmacy accepted your order',
  accepted: 'The pharmacy accepted your order',
  preparing: 'The pharmacy is packing your order',
  hold_manual_dispatch: 'Packed. Finding a rider',
  ready_for_handoff: 'Packed. Finding a rider',
  rider_assignment_pending: 'Packed. Finding a rider',
  rider_assigned: 'Packed. The rider will pick it up soon',
  picked_up: 'Your order is on the way',
  out_for_delivery: 'Your order is on the way',
  delivered: 'Delivered',
  completed: 'Delivered',
  partially_delivered: 'Partly delivered',
  cancelled: 'This order was cancelled',
  rejected: 'The pharmacy could not accept this order',
  delivery_failed: 'The delivery did not go through',
  returning_to_store: 'Going back to the pharmacy',
  returned: 'Returned to the pharmacy',
  refund_pending: 'Your refund is being processed',
  refunded: 'Refunded',
  payment_failed: 'The payment did not go through',
};

export function headlineOf(order) {
  const status = normalizeOrderStatus(order.status);
  if (order.fulfillmentMode === 'counter_pickup' && ['ready_for_handoff', 'rider_assignment_pending', 'hold_manual_dispatch'].includes(status)) return 'Ready to collect';
  // Cancelled after pickup: the order is over for the customer, only the medicines are still on their way back.
  if (['returning_to_store', 'returned'].includes(status) && (order.events || []).some((e) => e.metadata?.cancelledBy)) return HEADLINES.cancelled;
  return HEADLINES[status] || 'Sent to the pharmacy';
}

const riderHasIt = (status) => ['picked_up', 'out_for_delivery'].includes(status);

/** An order can be cancelled until it is delivered; after pickup the rider takes the medicines back to the pharmacy. */
export function canCancelOrder(order) {
  const status = normalizeOrderStatus(order.status);
  return riderHasIt(status) || ['payment_pending', 'payment_failed', 'submitted', 'order_placed', 'review_pending', 'store_assignment_pending', 'store_assigned', 'accepted', 'store_accepted', 'preparing',
    'hold_manual_dispatch', 'ready_for_handoff', 'rider_assignment_pending', 'rider_assigned'].includes(status);
}

export const cancelNote = (order) => (riderHasIt(normalizeOrderStatus(order.status))
  ? 'The rider will take the medicines back to the pharmacy. This cannot be undone.'
  : 'This cannot be undone. You can place a new order any time.');

// The handover OTP is needed until the medicines are handed over; once the order is finished it is hidden.
export function showsOtp(order) {
  return Boolean(order.deliveryOtp) && stageOf(order) > 0
    && !['delivered', 'completed', 'partially_delivered', 'returning_to_store'].includes(normalizeOrderStatus(order.status));
}

/** When each of the four steps was finished; undefined when it was not, or not known. */
export function milestoneTimes(order) {
  const first = (...statuses) => (order.events || []).find((e) => e.fromStatus !== e.toStatus && statuses.includes(normalizeOrderStatus(e.toStatus)))?.createdAt;
  return [order.createdAt, first('ready_for_handoff'), first('picked_up', 'out_for_delivery'), first('delivered', 'completed')];
}
