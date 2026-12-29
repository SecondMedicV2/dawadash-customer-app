// Centralized HTTP API client for DawaDash Customer App
// Talks to dawadash-api Worker (Cloudflare Hyperdrive + Supabase Postgres) with Supabase ES256 JWTs.

import { getSupabaseAccessToken } from './supabaseClient.js';
import { humanizeErrorMessage } from './utils/trustHelpers.mjs';

export const DEFAULT_API_URL = 'https://dawadash-api.secondmedic.com';
const SESSION_STORAGE_KEY = 'dawadash_customer_session_v1';

let memorySession = { token: null, expiresAt: null, user: null };

export function getApiBaseUrl() {
  const configured = typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL;
  return String(configured || DEFAULT_API_URL).replace(/\/+$/, '');
}

export function loadStoredSession() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      const raw = globalThis.localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.token || parsed?.user) {
          memorySession = parsed;
          return parsed;
        }
      }
    }
  } catch {
    // Ignore storage errors.
  }
  return memorySession;
}

export function saveStoredSession(session) {
  memorySession = session && (session.token || session.user) ? session : { token: null, expiresAt: null, user: null };
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      if (memorySession.token || memorySession.user) {
        globalThis.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(memorySession));
      } else {
        globalThis.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage errors.
  }
}

export function clearStoredSession() {
  saveStoredSession(null);
}

export function normalizeUser(user) {
  if (!user) return null;
  const rawPhone = String(user.phone || '').replace(/\D/g, '').slice(-10);
  const formattedPhone = rawPhone.length === 10 ? `+91 ${rawPhone}` : (user.phone || '');
  const resolvedName = user.fullName || user.full_name || user.name || user.email || 'DawaDash Customer';
  return {
    ...user,
    name: resolvedName,
    fullName: resolvedName,
    phone: formattedPhone,
    rawPhone: rawPhone || user.phone || '',
  };
}

export function inrPaise(paise = 0) {
  const value = Number(paise || 0) / 100;
  return '₹' + value.toLocaleString('en-IN', {
    minimumFractionDigits: Number(paise || 0) % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export class ApiError extends Error {
  constructor(message, status, code, data) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** `timeoutMs`: a request that hangs ends with a message, not an endless spinner. A failed read is tried once more. */
export async function apiRequest(path, { method = 'GET', body, token, headers = {}, timeoutMs = 25_000 } = {}, fetchImpl = globalThis.fetch) {
  let sessionToken = token !== undefined ? token : loadStoredSession().token;
  if (token === undefined && !sessionToken) {
    sessionToken = await getSupabaseAccessToken();
  }

  const reqHeaders = { ...headers };
  if (body !== undefined) reqHeaders['Content-Type'] = 'application/json';
  if (sessionToken) reqHeaders.Authorization = `Bearer ${sessionToken}`;

  const send = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${getApiBaseUrl()}${path}`, {
        method,
        headers: reqHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const data = await res.json().catch((err) => {
        // An answer cut off halfway is a failure, never an empty answer (it would look like an empty shop).
        if (controller.signal.aborted || !(err instanceof SyntaxError)) throw err;
        return {};
      });
      return { res, data };
    } catch (err) {
      if (controller.signal.aborted) throw new ApiError('This is taking too long. Check your internet and try again.', 0, 'TIMEOUT');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };
  // Only reads: a change (an order, a payment) could have arrived even when its answer did not.
  const { res, data } = await send().catch(async (err) => {
    if (method !== 'GET' || err.code === 'TIMEOUT') throw err;
    await pause(400);
    return send();
  });
  if (!res.ok) {
    const rawMsg = data.error || `Request failed (${res.status})`;
    const message = humanizeErrorMessage({ message: rawMsg, status: res.status });
    throw new ApiError(message, res.status, data.code, data);
  }
  return data;
}

export function mapOfferToMedicine(offer) {
  const mrpPaise = Number(offer.mrpPaise || 0);
  const finalUnitPricePaise = Number(offer.finalUnitPricePaise || offer.sellingPricePaise || 0);
  const price = Math.round((finalUnitPricePaise / 100) * 100) / 100;
  const mrp = Math.round((mrpPaise / 100) * 100) / 100;
  const form = String(offer.dosageForm || '').toLowerCase();
  const icon = form.includes('sachet') ? 'medical-bag' : 'pill';
  const itemId = offer.itemId || offer.medicineId;
  const avail = Number(offer.availableQuantity ?? offer.stockQuantity ?? 0);

  return {
    id: itemId,
    itemId,
    inventoryId: offer.inventoryId || itemId,
    retailerId: offer.retailerId || offer.storeId,
    retailerName: offer.retailerName || '',
    distanceKm: offer.distanceKm,
    name: offer.name,
    brand: offer.brand,
    salt: offer.saltComposition,
    saltComposition: offer.saltComposition,
    strength: offer.strength,
    dosageForm: offer.dosageForm,
    pack: offer.packSize,
    packSize: offer.packSize,
    category: offer.category,
    schedule: offer.schedule,
    type: offer.prescriptionRequired ? 'Rx' : 'OTC',
    prescriptionRequired: Boolean(offer.prescriptionRequired),
    stockQuantity: avail,
    inStock: avail > 0 && offer.inStock !== false,
    isOutOfStock: avail <= 0 || offer.inStock === false,
    isLowStock: avail > 0 && avail < 10,
    notOrderable: offer.orderable === false,
    mrpPaise,
    sellingPricePaise: Number(offer.sellingPricePaise || finalUnitPricePaise),
    discountPaise: Number(offer.discountPaise || Math.max(0, mrpPaise - finalUnitPricePaise)),
    gstRatePercent: Number(offer.gstRatePercent || 0),
    finalUnitPricePaise,
    price,
    mrp,
    icon,
    imageUrl: offer.imageUrl || offer.image_url || null,
    orderRank: offer.orderRank || null, // 1 = ordered most in the app at this store
    isDevice: Boolean(offer.isDevice || offer.category === 'device'),
    batchNumber: offer.batchNumber || offer.batch,
    expiryDate: offer.expiryDate || offer.expiry,
    equivalents: Array.isArray(offer.equivalents) ? offer.equivalents.map(mapOfferToMedicine) : [],
  };
}

/**
 * Must the customer upload a prescription before ordering? The same rule as the server: schedule H1, or a schedule not set in SM-ERP yet.
 * For the other prescription medicines (schedule H, for example Pan-D) the upload is optional; the pharmacist decides before packing.
 */
export function needsPrescriptionUpload(item) {
  if (!item?.prescriptionRequired) return false;
  return ['H1', 'UNKNOWN'].includes(String(item.schedule || 'UNKNOWN').trim().toUpperCase());
}

const apiPrefix = (
  typeof process !== 'undefined' && String(process.env?.EXPO_PUBLIC_API_VERSION || '').trim().toLowerCase() === 'v1'
) ? '/v1' : '/v2';

export const customerApi = {
  me: () => apiRequest(`${apiPrefix}/auth/me`),
  updateMe: (payload) => apiRequest(`${apiPrefix}/auth/me`, { method: 'PATCH', body: payload }),
  listAddresses: () => apiRequest(`${apiPrefix}/customer/addresses`),
  createAddress: (payload) => apiRequest(`${apiPrefix}/customer/addresses`, { method: 'POST', body: payload }),
  updateAddress: (id, payload) => apiRequest(`${apiPrefix}/customer/addresses/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteAddress: (id) => apiRequest(`${apiPrefix}/customer/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getAreas: () => apiRequest(`${apiPrefix}/areas`, { token: null }),
  getNearbyRetailers: ({ lat, lng }) => {
    const params = new URLSearchParams();
    if (lat !== undefined && lat !== null && lng !== undefined && lng !== null) {
      params.set('lat', String(lat));
      params.set('lng', String(lng));
    }
    return apiRequest(`${apiPrefix}/stores/nearby?${params.toString()}`, { token: null });
  },
  getCatalogMedicines: async ({ retailerId, storeId, q, rxOnly, limit, offset }) => {
    const targetStore = storeId || retailerId;
    if (!targetStore) return [];
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (rxOnly !== undefined && rxOnly !== null) params.set('rx', String(Boolean(rxOnly)));
    if (limit !== undefined && limit !== null) params.set('limit', String(limit));
    if (offset !== undefined && offset !== null) params.set('offset', String(offset));
    const qs = params.toString();
    const data = await apiRequest(`${apiPrefix}/stores/${encodeURIComponent(targetStore)}/catalog${qs ? `?${qs}` : ''}`, { token: null });
    return (data.items || []).map((it) => mapOfferToMedicine({ ...it, storeId: targetStore, retailerId: targetStore, retailerName: data.store?.pharmacyName }));
  },
  requestPrescriptionUploadUrl: (payload) => apiRequest(`${apiPrefix}/prescriptions/upload-url`, { method: 'POST', body: payload }),
  uploadPrescription: async ({ file, ...payload }) => {
    if (!file) throw new ApiError('The prescription file is missing.', 400, 'FILE_MISSING');
    const res = await apiRequest(`${apiPrefix}/prescriptions/upload-url`, { method: 'POST', body: payload });
    // The file goes straight to private storage, not through the API.
    const put = await fetch(res.upload.signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': payload.mimeType || 'image/jpeg' },
      body: file,
      signal: globalThis.AbortSignal?.timeout?.(60_000), // never "sending" for ever
    });
    if (!put.ok) throw new ApiError('The prescription did not upload. Please try again.', put.status, 'UPLOAD_FAILED');
    return res.prescription;
  },
  readPrescription: async (prescriptionId, store) => {
    const data = await apiRequest(`${apiPrefix}/prescriptions/${encodeURIComponent(prescriptionId)}/read`, { method: 'POST', body: { storeId: store.id }, timeoutMs: 90_000 });
    const toMedicine = (item) => mapOfferToMedicine({ ...item, retailerId: store.id, retailerName: store.pharmacyName });
    return {
      ...data,
      items: (data.items || []).map((it) => ({
        ...it,
        item: it.item ? toMedicine(it.item) : null,
        options: (it.options || []).map((o) => ({ ...o, item: toMedicine(o.item) })),
      })),
    };
  },
  getPrescriptionUrl: (prescriptionId) => apiRequest(`${apiPrefix}/prescriptions/${encodeURIComponent(prescriptionId)}/url`),
  quoteOrder: (payload) => apiRequest(`${apiPrefix}/orders/quote`, { method: 'POST', body: payload }),
  createOrder: (payload, idempotencyKey) =>
    apiRequest(`${apiPrefix}/orders`, {
      method: 'POST',
      body: payload,
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
  listOrders: () => apiRequest(`${apiPrefix}/orders`),
  getOrder: (orderId) => apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}`),
  changeOrder: (orderId, payload) => apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}`, { method: 'PATCH', body: payload }),
  health: () => apiRequest(`${apiPrefix}/health`, { token: null }),
  createRazorpayOrder: (orderId) => apiRequest(`${apiPrefix}/payments/orders/${encodeURIComponent(orderId)}`),
  verifyRazorpayPayment: (orderIdOrPayload, maybePayload) => {
    const orderId = typeof orderIdOrPayload === 'string' ? orderIdOrPayload : orderIdOrPayload?.orderId;
    const body = typeof orderIdOrPayload === 'string' ? maybePayload : orderIdOrPayload;
    return apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/payments/razorpay/verify`, { method: 'POST', body });
  },
  cancelOrder: (orderId, reason) =>
    apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/cancel`, { method: 'POST', body: { reason } }),
  getOrderTracking: (orderId) => apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/tracking`),
  registerDeviceToken: (payload) => apiRequest(`${apiPrefix}/device-tokens`, { method: 'POST', body: payload }),
  unregisterDeviceToken: (payload) => apiRequest(`${apiPrefix}/device-tokens`, { method: 'DELETE', body: payload }),
  listNotifications: () => apiRequest(`${apiPrefix}/notifications`),
  markNotificationRead: (id) => apiRequest(`${apiPrefix}/notifications/${encodeURIComponent(id)}/read`, { method: 'POST', body: {} }),
  submitOrderReview: (orderId, { rating, comment }) =>
    apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/review`, { method: 'POST', body: { rating, comment } }),
  submitOrderComplaint: (orderId, { category, description }) =>
    apiRequest(`${apiPrefix}/complaints`, { method: 'POST', body: { orderId, category, description } }),
  listSubstitutions: (orderId) =>
    apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/substitutions`),
  respondSubstitution: (orderId, proposalId, decision) =>
    apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/substitutions/${encodeURIComponent(proposalId)}/respond`, {
      method: 'POST',
      body: { decision },
    }),
  getOrderChat: (orderId, { peek = false } = {}) =>
    apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/messages${peek ? '?peek=1' : ''}`, peek ? { timeoutMs: 6_000 } : {}),
  sendOrderMessage: (orderId, text) =>
    apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/messages`, { method: 'POST', body: { text } }),
  getPopularLabItems: () => apiRequest(`${apiPrefix}/lab/popular`, { token: null }),
  getStoreChat: (storeId, { peek = false } = {}) =>
    apiRequest(`${apiPrefix}/stores/${encodeURIComponent(storeId)}/messages${peek ? '?peek=1' : ''}`, peek ? { timeoutMs: 6_000 } : {}),
  sendStoreMessage: (storeId, text) =>
    apiRequest(`${apiPrefix}/stores/${encodeURIComponent(storeId)}/messages`, { method: 'POST', body: { text } }),
  /** The rider could not hand the order over. payload: { addressId } or { latitude, longitude }, and a note; {} = I am here. */
  answerDelivery: (orderId, payload) => apiRequest(`${apiPrefix}/orders/${encodeURIComponent(orderId)}/delivery-answer`, { method: 'POST', body: payload }),
  listLabBookings: () => apiRequest(`${apiPrefix}/lab/bookings`),
  createLabBooking: (payload) => apiRequest(`${apiPrefix}/lab/bookings`, { method: 'POST', body: payload }),
  /** action: 'reschedule' ({ slotStart }) or 'cancel' ({ reason }) */
  changeLabBooking: (id, action, payload) => apiRequest(`${apiPrefix}/lab/bookings/${encodeURIComponent(id)}/${action}`, { method: 'POST', body: payload }),
  getLabReport: (id) => apiRequest(`${apiPrefix}/lab/bookings/${encodeURIComponent(id)}/report`),
  listRefillReminders: () =>
    apiRequest(`${apiPrefix}/refill-reminders`),
  saveRefillReminder: (payload) =>
    apiRequest(`${apiPrefix}/refill-reminders`, { method: 'POST', body: payload }),
  deleteRefillReminder: (reminderId) =>
    apiRequest(`${apiPrefix}/refill-reminders/${encodeURIComponent(reminderId)}`, { method: 'DELETE' }),
};
