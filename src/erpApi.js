// The customer app on SM-ERP's database (DawaDash API /v2, Supabase sign-in): the same interface as customerApi in
// apiClient.js, so the screens do not change. On by default (EXPO_PUBLIC_DATA_SOURCE=v1 turns it off).
// What /v2 does not have yet is said plainly instead of pretending: saved addresses stay on this phone,
// prescription upload, online payment, pickup at the counter, reviews and complaints are not available.
import { ApiError, getApiBaseUrl, mapOfferToMedicine } from './apiClient.js';
import * as auth from './erpAuth.js';

// Written as `process.env.EXPO_PUBLIC_DATA_SOURCE` so Expo puts the value into the web bundle.
// SM-ERP (/v2, email or Google sign-in) is the default, so a build without the setting can never bring back the old
// /v1 phone-number login; only EXPO_PUBLIC_DATA_SOURCE=v1 selects /v1 data (sign-in stays email/Google).
export const isErpBackend = process.env.EXPO_PUBLIC_DATA_SOURCE !== 'v1';

/** Rough centres of the Lucknow localities in the picker, used to find stores before the customer shares GPS. */
export const LOCALITY_POINTS = {
  'Gomti Nagar': { lat: 26.856, lng: 81.005 },
  Hazratganj: { lat: 26.851, lng: 80.946 },
  Aliganj: { lat: 26.893, lng: 80.942 },
  'Indira Nagar': { lat: 26.879, lng: 80.999 },
  Mahanagar: { lat: 26.873, lng: 80.96 },
};

/** A /v2 call. `guest` calls (stores, catalogue) send no token; all others need a signed-in customer. */
export async function erpRequest(path, { method = 'GET', body, headers = {}, guest = false } = {}, fetchImpl = globalThis.fetch) {
  const h = { ...headers };
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (!guest) {
    const token = await auth.accessToken(fetchImpl);
    if (!token) throw new ApiError('Please sign in again.', 401, 'UNAUTHORIZED');
    h.Authorization = `Bearer ${token}`;
  }
  const res = await fetchImpl(`${getApiBaseUrl()}${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // The API no longer accepts this sign-in (signed out elsewhere, account removed): forget it on this phone.
    if (res.status === 401 && !guest) auth.clearSession();
    const fe = data.fieldErrors && typeof data.fieldErrors === 'object'
      ? Object.entries(data.fieldErrors).map(([k, v]) => `${k} ${v}`).join('; ')
      : '';
    const msg = data.message && data.message !== 'Validation failed' ? data.message : fe || data.error || `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, data.code, data);
  }
  return data;
}

const unavailable = (message) => async () => { throw new ApiError(message, 501, 'NOT_AVAILABLE'); };
const upper = (s) => (s ? String(s).toUpperCase() : s);

// ---- Addresses: kept on this phone (no /v2 endpoint yet) ----
const memoryAddresses = {};
const addrKey = () => `dawadash_customer_addresses_${auth.loadSession()?.user?.id || 'guest'}`;

export function readAddresses() {
  try {
    const raw = globalThis.localStorage?.getItem(addrKey());
    if (raw) return JSON.parse(raw);
  } catch {
    // fall through to memory
  }
  return memoryAddresses[addrKey()] || [];
}

function writeAddresses(list) {
  memoryAddresses[addrKey()] = list;
  try { globalThis.localStorage?.setItem(addrKey(), JSON.stringify(list)); } catch { /* memory only */ }
  return list;
}

function withDefault(list, id) {
  const hasDefault = list.some((a) => a.isDefault);
  return list.map((a, i) => ({ ...a, isDefault: id ? a.id === id : hasDefault ? a.isDefault : i === 0 }));
}

// ---- Mapping /v2 answers to what the screens already read ----
export function storeToRetailer(s) {
  return {
    id: s.storeId,
    pharmacyName: s.name,
    name: s.name,
    address: s.address || '',
    locality: s.locality || '',
    phone: s.phone || null,
    distanceKm: s.distanceKm,
    deliveryRadiusKm: s.deliveryRadiusKm,
    opensAt: s.opensAt,
    closesAt: s.closesAt,
    hasDeliveryStaff: s.hasDeliveryStaff !== false,
  };
}

export function itemToMedicine(i, store) {
  return mapOfferToMedicine({
    medicineId: i.itemId,
    inventoryId: i.itemId,
    retailerId: store.storeId,
    retailerName: store.name,
    name: i.name,
    brand: i.brand,
    saltComposition: i.saltComposition,
    strength: i.strength,
    dosageForm: i.dosageForm,
    packSize: i.packSize,
    category: i.category,
    schedule: i.schedule,
    prescriptionRequired: i.rxRequired,
    stockQuantity: i.availableQty,
    inStock: i.availableQty > 0,
    mrpPaise: i.mrpPaise,
    sellingPricePaise: i.sellingPricePaise,
    discountPaise: Math.max(0, (Number(i.mrpPaise) || 0) - (Number(i.sellingPricePaise) || 0)),
    gstRatePercent: i.gstRatePercent,
    finalUnitPricePaise: i.sellingPricePaise,
  });
}

export function orderFromV2(d) {
  const a = d.address || {};
  const rider = d.rider ? riderFromV2(d.rider) : null;
  return {
    id: d.orderId,
    orderNumber: d.orderNumber,
    status: upper(d.status),
    statusLabel: d.statusLabel,
    canCancel: !!d.canCancel,
    acceptBy: d.acceptBy || null,
    paymentMode: d.paymentMode,
    paymentStatus: upper(d.paymentStatus),
    fulfillmentMode: 'store_delivery',
    subtotalPaise: d.subtotalPaise,
    gstPaise: d.gstPaise,
    discountPaise: d.discountPaise,
    deliveryFeePaise: d.deliveryFeePaise,
    totalPaise: d.totalPaise,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    retailer: { id: d.store?.storeId, pharmacyName: d.store?.name, phone: d.store?.phone || null },
    rider,
    deliveryAddress: { addressLine: a.line, locality: a.locality, pincode: a.pincode, city: a.city, label: a.label },
    deliveryOtp: d.deliveryOtp || null,
    rejectionReason: d.cancelReason || null,
    prescriptionRequired: !!d.prescriptionRequired,
    items: (d.items || []).map((i) => ({
      id: i.itemId,
      medicineId: i.itemId,
      medicineName: i.name,
      packSize: i.packSize,
      quantity: i.quantity,
      unitPricePaise: i.unitPricePaise,
      lineTotalPaise: i.lineTotalPaise,
    })),
    timeline: d.timeline || [],
    complaints: [],
    review: null,
  };
}

function riderFromV2(r) {
  return { fullName: r.name || 'Your rider', phone: r.phone || null, vehicleType: r.vehicleType || '', vehicleNumber: r.vehicleNumber || '' };
}

export function trackingFromV2(d, now = Date.now()) {
  const loc = d.rider?.location;
  const ageSeconds = loc?.at ? Math.max(0, Math.round((now - new Date(loc.at).getTime()) / 1000)) : null;
  return {
    status: upper(d.status),
    updatedAt: d.updatedAt,
    timeline: d.timeline || [],
    rider: d.rider ? riderFromV2(d.rider) : null,
    latestLocation: loc
      ? { latitude: loc.lat, longitude: loc.lng, capturedAt: loc.at, ageSeconds, isStale: ageSeconds !== null && ageSeconds > 120, accuracyMeters: null }
      : null,
    riderLocation: loc ? { lat: loc.lat, lng: loc.lng } : null,
    retailerLocation: { phone: d.store?.phone || null },
    etaMinutes: null,
  };
}

// Supabase sends the customer back to the app's home page (not to /login, where they started signing in).
export const appHomeUrl = () => (typeof window !== 'undefined' && window.location ? `${window.location.origin}/` : undefined);

export const erpCustomerApi = {
  isErp: true,
  health: async () => ({ ok: true, paymentProviderConfigured: false }),

  // Sign-in
  signInOptions: () => auth.signInOptions(),
  sendEmailCode: (email) => auth.sendEmailCode(email, appHomeUrl()),
  verifyEmailCode: async (email, code) => ({ user: (await auth.verifyEmailCode(email, code)).user }),
  googleSignInUrl: (redirectTo) => auth.googleSignInUrl(redirectTo),
  googleAuthorizeUrl: () => auth.googleAuthorizeUrl(),
  takeSessionFromUrl: (href) => auth.takeSessionFromUrl(href),
  forgetSession: () => auth.clearSession(),
  me: async () => {
    const me = await erpRequest('/v2/me');
    const s = auth.loadSession();
    return { user: { ...(s?.user || {}), id: me.userId, email: me.email || s?.user?.email || '' } };
  },
  updateMe: async ({ fullName }) => ({ user: await auth.updateFullName(fullName) }),
  logout: () => auth.signOut(),
  login: unavailable('Sign in with Google or with a code sent to your email.'),
  register: unavailable('Sign in with Google or with a code sent to your email.'),
  loginWithFirebase: unavailable('Sign in with Google or with a code sent to your email.'),
  requestOtp: unavailable('Sign in with Google or with a code sent to your email.'),
  verifyOtp: unavailable('Sign in with Google or with a code sent to your email.'),
  recoverPassword: unavailable('Sign in with a code sent to your email; no password is needed.'),

  // Push
  registerDevice: (token) => erpRequest('/v2/devices', { method: 'POST', body: { token, app: 'customer', platform: 'android' } }), // only the Android shell has push
  removeDevice: (token) => erpRequest('/v2/devices/remove', { method: 'POST', body: { token } }),

  // Addresses (on this phone)
  listAddresses: async () => ({ addresses: readAddresses() }),
  createAddress: async (payload) => {
    if (payload.latitude == null || payload.longitude == null) {
      throw new ApiError('Allow location access so the rider can find this address, then save it again.', 400, 'LOCATION_REQUIRED');
    }
    const latitude = Number(payload.latitude);
    const longitude = Number(payload.longitude);
    if (!(latitude >= 6 && latitude <= 37.5 && longitude >= 68 && longitude <= 97.5)) {
      throw new ApiError('This location is outside India. Pin the address again.', 400, 'LOCATION_INVALID');
    }
    const id = `addr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const list = readAddresses();
    const saved = writeAddresses(withDefault([...list, { ...payload, id, latitude, longitude }], payload.isDefault || list.length === 0 ? id : null));
    return saved.find((a) => a.id === id);
  },
  updateAddress: async (id, payload) => {
    const list = readAddresses();
    if (!list.some((a) => a.id === id)) throw new ApiError('Address not found.', 404, 'NOT_FOUND');
    const saved = writeAddresses(withDefault(list.map((a) => (a.id === id ? { ...a, ...payload, id } : a)), payload.isDefault ? id : null));
    return saved.find((a) => a.id === id);
  },
  deleteAddress: async (id) => {
    writeAddresses(withDefault(readAddresses().filter((a) => a.id !== id), null));
    return { deleted: true };
  },

  // Stores and medicines (guests too)
  getNearbyRetailers: async ({ lat, lng, locality } = {}) => {
    const p = lat != null && lng != null ? { lat, lng } : LOCALITY_POINTS[locality];
    if (!p) return { retailers: [] };
    const res = await erpRequest(`/v2/stores/nearby?lat=${p.lat}&lng=${p.lng}`, { guest: true });
    return { retailers: (res.stores || []).map(storeToRetailer) };
  },
  getCatalogMedicines: async ({ retailerId, q } = {}) => {
    if (!retailerId) return [];
    const params = new URLSearchParams({ limit: '100' });
    if (q) params.set('q', q);
    const res = await erpRequest(`/v2/stores/${encodeURIComponent(retailerId)}/catalog?${params}`, { guest: true });
    return (res.items || []).map((i) => itemToMedicine(i, res.store));
  },

  // Orders
  quoteOrder: async () => null, // /v2 prices the order when it is placed; the cart shows its own total
  createOrder: async (payload, idempotencyKey) => {
    if (payload.fulfillmentMode === 'counter_pickup') {
      throw new ApiError('Pickup at the counter is not available yet. Choose home delivery.', 400, 'NOT_AVAILABLE');
    }
    if (payload.paymentMode && payload.paymentMode !== 'cash_on_delivery') {
      throw new ApiError('Online payment is not available yet. Choose cash on delivery.', 400, 'NOT_AVAILABLE');
    }
    const a = readAddresses().find((x) => x.id === payload.addressId);
    if (!a) throw new ApiError('Select a delivery address first.', 400, 'ADDRESS_REQUIRED');
    const d = await erpRequest('/v2/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: {
        storeId: payload.retailerId,
        items: (payload.items || []).map((i) => ({ itemId: i.medicineId, quantity: i.quantity })),
        address: {
          label: a.label || undefined,
          line: a.addressLine,
          locality: a.locality,
          city: a.city || undefined,
          pincode: a.pincode,
          lat: a.latitude,
          lng: a.longitude,
        },
        paymentMode: 'cash_on_delivery',
      },
    });
    return { order: orderFromV2(d) };
  },
  // The list has no lines or delivery code, so the newest orders are read in full (one request each).
  listOrders: async () => {
    const res = await erpRequest('/v2/orders?limit=10');
    const full = await Promise.all((res.orders || []).map((o) => erpRequest(`/v2/orders/${o.orderId}`).catch(() => null)));
    return { orders: full.filter(Boolean).map(orderFromV2) };
  },
  getOrderTracking: async (orderId) => trackingFromV2(await erpRequest(`/v2/orders/${encodeURIComponent(orderId)}`)),
  cancelOrder: async (orderId, reason) => ({
    order: orderFromV2(await erpRequest(`/v2/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
      body: { reason: String(reason || '').trim().length >= 3 ? reason : 'Cancelled by customer' },
    })),
  }),

  listNotifications: async () => ({ notifications: [] }),
  markNotificationRead: async () => ({}),
  uploadPrescription: unavailable('Medicines that need a prescription cannot be ordered in the app yet.'),
  createRazorpayOrder: unavailable('Online payment is not available yet. Choose cash on delivery.'),
  verifyRazorpayPayment: unavailable('Online payment is not available yet. Choose cash on delivery.'),
  retryPayment: unavailable('Online payment is not available yet. Choose cash on delivery.'),
  submitOrderReview: unavailable('Reviews are not available yet.'),
  submitOrderComplaint: unavailable('Please call the pharmacy about this order; complaints in the app are not available yet.'),
};
