// The customer app on /v2 (erpApi.js): mapping, addresses kept on the phone, guest calls, errors, orders.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import test, { beforeEach } from 'node:test';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
process.env.EXPO_PUBLIC_API_URL = 'https://api.test';

const auth = await import('./erpAuth.js');
const erp = await import('./erpApi.js');
const { erpCustomerApi: api } = erp;
const { ApiError, customerApi, loadStoredSession } = await import('./apiClient.js');

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64url({ alg: 'HS256' })}.${b64url(claims)}.sig`;
const now = () => Math.floor(Date.now() / 1000);

let calls = [];
/** globalThis.fetch answering from `routes` ('GET /v2/...' → {status, body}). */
function serve(routes) {
  calls = [];
  globalThis.fetch = async (url, init = {}) => {
    const method = init.method || 'GET';
    calls.push({ url, method, headers: init.headers || {}, body: init.body ? JSON.parse(init.body) : undefined });
    const path = url.replace('https://api.test', '').split('?')[0];
    const r = routes[`${method} ${path}`];
    if (!r) throw new Error(`unexpected ${method} ${url}`);
    return { ok: r.status < 400, status: r.status, json: async () => (r.body === undefined ? Promise.reject(new Error('not json')) : r.body) };
  };
}

function signIn(sub = 'u-1') {
  auth.takeSessionFromUrl(`https://app/#access_token=${jwt({ sub, email: `${sub}@example.com`, exp: now() + 3600 })}&refresh_token=r&expires_in=3600`);
}

beforeEach(() => {
  auth.clearSession();
  store.clear();
  calls = [];
});

const STORE = { storeId: 'LKO01', name: 'Asha Medicals', locality: 'Gomti Nagar', address: '1 Main Rd, Lucknow, 226010', phone: '9999999999', distanceKm: 1.2, deliveryRadiusKm: 5, opensAt: '08:00', closesAt: '22:00', hasDeliveryStaff: true };
const ITEM = { itemId: 'ITM-1', name: 'Dolo 650', brand: 'Micro Labs', saltComposition: 'Paracetamol 650mg', strength: '650mg', dosageForm: 'Tablet', packSize: '15 tablets', category: 'Fever', schedule: 'OTC', rxRequired: false, availableQty: 7, mrpPaise: 3400, sellingPricePaise: 3100, gstRatePercent: 12 };
const DETAIL = {
  orderId: '7d1b0b1e-0000-4000-8000-000000000001', orderNumber: 'DD-1001', store: { storeId: 'LKO01', name: 'Asha Medicals', phone: '9999999999' },
  status: 'out_for_delivery', statusLabel: 'On the way to you', canCancel: false, acceptBy: null, paymentMode: 'cash_on_delivery', paymentStatus: 'pending',
  subtotalPaise: 6200, gstPaise: 0, discountPaise: 600, deliveryFeePaise: 0, totalPaise: 6200,
  address: { line: '12 Park Lane', locality: 'Gomti Nagar', pincode: '226010', city: 'Lucknow', label: 'Home', lat: 26.85, lng: 81 },
  prescriptionRequired: false, prescriptionApproved: false, deliveryOtp: '4821', cancelReason: null,
  items: [{ itemId: 'ITM-1', name: 'Dolo 650', brand: 'Micro Labs', packSize: '15 tablets', quantity: 2, mrpPaise: 3400, unitPricePaise: 3100, lineTotalPaise: 6200, rxRequired: false, available: true }],
  timeline: [{ status: 'store_assigned', label: 'Waiting for the store to accept', at: '2026-12-10T08:00:00.000Z', reason: null }],
  rider: { name: 'Ravi', phone: '9888888888', vehicleType: 'bike', vehicleNumber: null, location: { lat: 26.86, lng: 81.01, at: '2026-12-10T08:30:00.000Z' } },
  createdAt: '2026-12-10T08:00:00.000Z', updatedAt: '2026-12-10T08:30:00.000Z',
};

test('without EXPO_PUBLIC_DATA_SOURCE the app runs on SM-ERP (/v2), never the /v1 phone login', () => {
  assert.equal(erp.isErpBackend, true);
  assert.equal(api.isErp, true);
  assert.equal(customerApi.isErp, undefined);
});

test('a /v2 store reads like a /v1 retailer', () => {
  assert.deepEqual(erp.storeToRetailer(STORE), {
    id: 'LKO01', pharmacyName: 'Asha Medicals', name: 'Asha Medicals', address: '1 Main Rd, Lucknow, 226010', locality: 'Gomti Nagar',
    phone: '9999999999', distanceKm: 1.2, deliveryRadiusKm: 5, opensAt: '08:00', closesAt: '22:00', hasDeliveryStaff: true,
  });
});

test('a /v2 catalogue item reads like a /v1 medicine offer, priced in paise', () => {
  const m = erp.itemToMedicine(ITEM, { storeId: 'LKO01', name: 'Asha Medicals' });
  assert.equal(m.id, 'ITM-1');
  assert.equal(m.inventoryId, 'ITM-1');
  assert.equal(m.retailerId, 'LKO01');
  assert.equal(m.retailerName, 'Asha Medicals');
  assert.equal(m.type, 'OTC');
  assert.equal(m.prescriptionRequired, false);
  assert.equal(m.stockQuantity, 7);
  assert.equal(m.inStock, true);
  assert.equal(m.mrpPaise, 3400);
  assert.equal(m.finalUnitPricePaise, 3100);
  assert.equal(m.discountPaise, 300);
  assert.equal(m.price, 31);
  assert.equal(m.unit, '15 tablets · Incl. 12% GST');
  const rx = erp.itemToMedicine({ ...ITEM, rxRequired: true, availableQty: 0, mrpPaise: 100, sellingPricePaise: 120 }, { storeId: 'LKO01', name: 'X' });
  assert.equal(rx.type, 'Rx');
  assert.equal(rx.inStock, false);
  assert.equal(rx.isOutOfStock, true);
  assert.equal(rx.discountPaise, 0);
});

test('a /v2 order reads like a /v1 order: upper-case status, rider, address, lines, delivery code', () => {
  const o = erp.orderFromV2(DETAIL);
  assert.equal(o.id, DETAIL.orderId);
  assert.equal(o.status, 'OUT_FOR_DELIVERY');
  assert.equal(o.paymentStatus, 'PENDING');
  assert.equal(o.fulfillmentMode, 'store_delivery');
  assert.equal(o.canCancel, false);
  assert.equal(o.totalPaise, 6200);
  assert.deepEqual(o.retailer, { id: 'LKO01', pharmacyName: 'Asha Medicals', phone: '9999999999' });
  assert.deepEqual(o.rider, { fullName: 'Ravi', phone: '9888888888', vehicleType: 'bike', vehicleNumber: '' });
  assert.deepEqual(o.deliveryAddress, { addressLine: '12 Park Lane', locality: 'Gomti Nagar', pincode: '226010', city: 'Lucknow', label: 'Home' });
  assert.equal(o.deliveryOtp, '4821');
  assert.deepEqual(o.items, [{ id: 'ITM-1', medicineId: 'ITM-1', medicineName: 'Dolo 650', packSize: '15 tablets', quantity: 2, unitPricePaise: 3100, lineTotalPaise: 6200 }]);
  assert.deepEqual(o.complaints, []);
  const cancelled = erp.orderFromV2({ ...DETAIL, status: 'cancelled', rider: null, deliveryOtp: null, cancelReason: 'Store did not accept in time', canCancel: false });
  assert.equal(cancelled.rider, null);
  assert.equal(cancelled.rejectionReason, 'Store did not accept in time');
});

test('tracking: the rider and the live position, stale after two minutes; no rider before pickup', () => {
  const t = erp.trackingFromV2(DETAIL, new Date('2026-12-10T08:31:00.000Z').getTime());
  assert.equal(t.status, 'OUT_FOR_DELIVERY');
  assert.deepEqual(t.rider, { fullName: 'Ravi', phone: '9888888888', vehicleType: 'bike', vehicleNumber: '' });
  assert.deepEqual(t.latestLocation, { latitude: 26.86, longitude: 81.01, capturedAt: '2026-12-10T08:30:00.000Z', ageSeconds: 60, isStale: false, accuracyMeters: null });
  assert.deepEqual(t.riderLocation, { lat: 26.86, lng: 81.01 });
  assert.equal(erp.trackingFromV2(DETAIL, new Date('2026-12-10T08:33:00.000Z').getTime()).latestLocation.isStale, true);
  const before = erp.trackingFromV2({ ...DETAIL, status: 'store_accepted', rider: null });
  assert.equal(before.rider, null);
  assert.equal(before.latestLocation, null);
});

test('stores and medicines are guest calls: no token is sent, even when signed in', async () => {
  signIn();
  serve({
    'GET /v2/stores/nearby': { status: 200, body: { radiusKm: 5, stores: [STORE] } },
    'GET /v2/stores/LKO01/catalog': { status: 200, body: { store: { storeId: 'LKO01', name: 'Asha Medicals', openNow: true }, items: [ITEM] } },
  });
  const { retailers } = await api.getNearbyRetailers({ lat: 26.85, lng: 81 });
  assert.equal(retailers[0].id, 'LKO01');
  const meds = await api.getCatalogMedicines({ retailerId: 'LKO01', q: 'dolo' });
  assert.equal(meds[0].name, 'Dolo 650');
  assert.equal(calls[0].url, 'https://api.test/v2/stores/nearby?lat=26.85&lng=81');
  assert.equal(calls[1].url, 'https://api.test/v2/stores/LKO01/catalog?limit=100&q=dolo');
  for (const c of calls) assert.equal(c.headers.Authorization, undefined);
});

test('without GPS the locality centre finds stores; an unknown place or no store asks nothing', async () => {
  serve({ 'GET /v2/stores/nearby': { status: 200, body: { stores: [] } } });
  await api.getNearbyRetailers({ locality: 'Hazratganj' });
  assert.equal(calls[0].url, 'https://api.test/v2/stores/nearby?lat=26.851&lng=80.946');
  calls = [];
  assert.deepEqual(await api.getNearbyRetailers({ locality: 'Atlantis' }), { retailers: [] });
  assert.deepEqual(await api.getCatalogMedicines({}), []);
  assert.equal(calls.length, 0);
});

test('signed-in calls send the Supabase token; signed out they stop before the network', async () => {
  await assert.rejects(api.listOrders(), (e) => e instanceof ApiError && e.status === 401 && e.message === 'Please sign in again.');
  serve({});
  assert.equal(calls.length, 0);
  signIn('u-7');
  serve({ 'GET /v2/me': { status: 200, body: { userId: 'u-7', email: 'u-7@example.com', stores: [], rider: null } } });
  const { user } = await api.me();
  assert.equal(user.id, 'u-7');
  assert.equal(user.email, 'u-7@example.com');
  assert.match(calls[0].headers.Authorization, /^Bearer ey/);
});

test('errors: the API message, field errors for "Validation failed", a fallback, and a rejected sign-in is forgotten', async () => {
  signIn();
  serve({
    'POST /v2/orders/x/cancel': { status: 409, body: { status: 409, error: 'Conflict', message: 'This order can no longer be cancelled.', code: 'ILLEGAL_TRANSITION' } },
    'POST /v2/devices': { status: 400, body: { status: 400, error: 'Bad Request', message: 'Validation failed', fieldErrors: { token: 'must be a Firebase push token' } } },
    'GET /v2/orders': { status: 502, body: undefined },
    'GET /v2/me': { status: 401, body: { status: 401, error: 'Unauthorized', message: 'Your sign-in has expired.' } },
  });
  await assert.rejects(api.cancelOrder('x', 'changed my mind'), (e) => e.message === 'This order can no longer be cancelled.' && e.code === 'ILLEGAL_TRANSITION' && e.status === 409);
  await assert.rejects(api.registerDevice('bad'), (e) => e.message === 'token must be a Firebase push token' && e.status === 400);
  await assert.rejects(api.listOrders(), (e) => e.message === 'Request failed (502)');
  assert.ok(auth.loadSession());
  await assert.rejects(api.me(), (e) => e.status === 401 && e.message === 'Your sign-in has expired.');
  assert.equal(auth.loadSession(), null);
  assert.equal(loadStoredSession().token, null);
});

test('guest call errors do not touch the sign-in', async () => {
  signIn();
  serve({ 'GET /v2/stores/ZZ/catalog': { status: 404, body: { message: 'Store not found: ZZ' } } });
  await assert.rejects(api.getCatalogMedicines({ retailerId: 'ZZ' }), /Store not found: ZZ/);
  assert.ok(auth.loadSession());
});

test('addresses stay on this phone, one list per customer, with one default', async () => {
  signIn('u-1');
  await assert.rejects(api.createAddress({ addressLine: '12 Park Lane', locality: 'Gomti Nagar', pincode: '226010' }),
    (e) => e.code === 'LOCATION_REQUIRED');
  await assert.rejects(api.createAddress({ addressLine: 'x', latitude: 51.5, longitude: -0.1 }), (e) => e.code === 'LOCATION_INVALID');
  const home = await api.createAddress({ label: 'Home', addressLine: '12 Park Lane', locality: 'Gomti Nagar', city: 'Lucknow', pincode: '226010', latitude: '26.85', longitude: 81, isDefault: false });
  assert.equal(home.isDefault, true); // the first address is the default
  assert.equal(home.latitude, 26.85);
  const work = await api.createAddress({ label: 'Work', addressLine: '3 Mall Rd', locality: 'Hazratganj', pincode: '226001', latitude: 26.851, longitude: 80.946, isDefault: true });
  let { addresses } = await api.listAddresses();
  assert.deepEqual(addresses.map((a) => [a.label, a.isDefault]), [['Home', false], ['Work', true]]);
  assert.ok(store.has('dawadash_customer_addresses_u-1'));

  const updated = await api.updateAddress(home.id, { addressLine: '14 Park Lane', isDefault: true });
  assert.equal(updated.addressLine, '14 Park Lane');
  ({ addresses } = await api.listAddresses());
  assert.deepEqual(addresses.map((a) => [a.label, a.isDefault]), [['Home', true], ['Work', false]]);
  await assert.rejects(api.updateAddress('nope', {}), (e) => e.status === 404);

  await api.deleteAddress(home.id);
  ({ addresses } = await api.listAddresses());
  assert.deepEqual(addresses.map((a) => [a.id, a.isDefault]), [[work.id, true]]);

  auth.clearSession();
  signIn('u-2');
  assert.deepEqual((await api.listAddresses()).addresses, []);
});

test('placing an order: cash on delivery at one store, the saved address with its point, the idempotency key', async () => {
  signIn();
  const a = await api.createAddress({ label: 'Home', addressLine: '12 Park Lane', locality: 'Gomti Nagar', city: 'Lucknow', pincode: '226010', latitude: 26.85, longitude: 81 });
  serve({ 'POST /v2/orders': { status: 201, body: { ...DETAIL, status: 'store_assigned', canCancel: true, acceptBy: '2026-12-10T08:30:00.000Z', rider: null } } });
  const { order } = await api.createOrder({
    retailerId: 'LKO01', fulfillmentMode: 'store_delivery', paymentMode: 'cash_on_delivery', addressId: a.id, prescriptionId: null,
    items: [{ medicineId: 'ITM-1', inventoryId: 'ITM-1', quantity: 2 }],
  }, 'ord-LKO01-abc12345');
  assert.equal(calls[0].headers['Idempotency-Key'], 'ord-LKO01-abc12345');
  assert.deepEqual(calls[0].body, {
    storeId: 'LKO01',
    items: [{ itemId: 'ITM-1', quantity: 2 }],
    address: { label: 'Home', line: '12 Park Lane', locality: 'Gomti Nagar', city: 'Lucknow', pincode: '226010', lat: 26.85, lng: 81 },
    paymentMode: 'cash_on_delivery',
  });
  assert.equal(order.status, 'STORE_ASSIGNED');
  assert.equal(order.canCancel, true);
  assert.equal(order.acceptBy, '2026-12-10T08:30:00.000Z');
});

test('what /v2 does not offer yet is refused plainly, before any request', async () => {
  signIn();
  serve({});
  const base = { retailerId: 'LKO01', items: [{ medicineId: 'ITM-1', quantity: 1 }] };
  await assert.rejects(api.createOrder({ ...base, fulfillmentMode: 'counter_pickup' }, 'k-12345678'), /Pickup at the counter is not available yet/);
  await assert.rejects(api.createOrder({ ...base, fulfillmentMode: 'store_delivery', paymentMode: 'online_prepaid', addressId: 'x' }, 'k-12345678'), /Online payment is not available yet/);
  await assert.rejects(api.createOrder({ ...base, fulfillmentMode: 'store_delivery', addressId: 'missing' }, 'k-12345678'), /Select a delivery address/);
  await assert.rejects(api.uploadPrescription({}), (e) => e.status === 501 && /prescription/.test(e.message));
  await assert.rejects(api.login({}), /Google or with a code sent to your email/);
  await assert.rejects(api.createRazorpayOrder('x'), /cash on delivery/);
  assert.equal(await api.quoteOrder({}), null);
  assert.deepEqual(await api.listNotifications(), { notifications: [] });
  assert.deepEqual(await api.health(), { ok: true, paymentProviderConfigured: false });
  assert.equal(calls.length, 0);
});

test('the order list reads each order in full (lines and delivery code are only in the detail)', async () => {
  signIn();
  const id2 = '7d1b0b1e-0000-4000-8000-000000000002';
  serve({
    'GET /v2/orders': { status: 200, body: { orders: [{ orderId: DETAIL.orderId }, { orderId: id2 }] } },
    [`GET /v2/orders/${DETAIL.orderId}`]: { status: 200, body: DETAIL },
    [`GET /v2/orders/${id2}`]: { status: 404, body: { message: 'Order not found.' } },
  });
  const { orders } = await api.listOrders();
  assert.equal(calls[0].url, 'https://api.test/v2/orders?limit=10');
  assert.deepEqual(orders.map((o) => o.orderNumber), ['DD-1001']); // a detail that fails is left out
  assert.equal(orders[0].deliveryOtp, '4821');
});

test('cancel sends a reason the API accepts; push devices are registered as the customer app', async () => {
  signIn();
  serve({
    [`POST /v2/orders/${DETAIL.orderId}/cancel`]: { status: 200, body: { ...DETAIL, status: 'cancelled', rider: null } },
    'POST /v2/devices': { status: 200, body: { registered: true } },
    'POST /v2/devices/remove': { status: 200, body: { removed: true } },
  });
  const { order } = await api.cancelOrder(DETAIL.orderId, 'no');
  assert.equal(order.status, 'CANCELLED');
  assert.deepEqual(calls[0].body, { reason: 'Cancelled by customer' });
  await api.registerDevice('fcm-token-abcdefghijklmnop');
  assert.deepEqual(calls[1].body, { token: 'fcm-token-abcdefghijklmnop', app: 'customer', platform: 'android' });
  await api.removeDevice('fcm-token-abcdefghijklmnop');
  assert.deepEqual(calls[2].body, { token: 'fcm-token-abcdefghijklmnop' });
});

test('EXPO_PUBLIC_DATA_SOURCE=erp switches the app to /v2', async () => {
  process.env.EXPO_PUBLIC_DATA_SOURCE = 'erp';
  try {
    const fresh = await import('./erpApi.js?flag=erp');
    assert.equal(fresh.isErpBackend, true);
  } finally {
    delete process.env.EXPO_PUBLIC_DATA_SOURCE;
  }
});
