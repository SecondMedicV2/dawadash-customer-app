// Pure, testable trust & UX helpers for DawaDash Customer App

export const DELIVERY_FEE_THRESHOLD_PAISE = 10000;
export const DELIVERY_FEE_BELOW_THRESHOLD_PAISE = 2000;

/** Matches backend computeDeliveryFeePaise: under Rs 100 => Rs 20, Rs 100+ => FREE. */
export function computeDeliveryFeePaise(fulfillmentMode, merchandisePaise) {
  if (fulfillmentMode !== 'store_delivery') return 0;
  return Number(merchandisePaise || 0) < DELIVERY_FEE_THRESHOLD_PAISE
    ? DELIVERY_FEE_BELOW_THRESHOLD_PAISE
    : 0;
}

export function normalizeOrderStatus(status) {
  return String(status || 'submitted').trim().toLowerCase();
}

export function formatBatchExpiry(batchNumber, expiryDate) {
  const batch = batchNumber ? String(batchNumber).trim() : '';
  const expiry = expiryDate ? String(expiryDate).trim() : '';
  if (!batch && !expiry) return null;
  if (batch && expiry) return `Batch ${batch} · Expires ${expiry}`;
  if (batch) return `Batch ${batch}`;
  return `Expires ${expiry}`;
}

export function humanizeErrorMessage(err) {
  const raw = String(err?.message || err || '').trim();
  const status = err?.status;
  if (!raw || /^Request failed \(\d+\)$/i.test(raw)) {
    if (status === 401) return 'Please log in again to continue.';
    if (status === 403) return 'You do not have permission for this action.';
    if (status === 404) return 'We could not find that item. Pull down to refresh.';
    if (status >= 500) return 'The pharmacy server is temporarily unavailable. Please try again in a moment.';
    return 'Something went wrong. Check your internet connection and tap Retry.';
  }
  if (/failed to fetch|network request failed|networkerror/i.test(raw)) {
    return 'You appear to be offline. Check your connection and tap Retry.';
  }
  return raw;
}

/** Simple edit-distance check (<= 1 or <= 2 for longer words) for misspelling tolerance. */
function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function fuzzyMatchMedicine(med, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const haystack = `${med.name || ''} ${med.salt || med.saltComposition || ''} ${med.brand || ''}`.toLowerCase();
  if (haystack.includes(q)) return true;
  const tokens = haystack.split(/[^a-z0-9]+/).filter(Boolean);
  const maxDist = q.length >= 6 ? 2 : q.length >= 4 ? 1 : 0;
  if (maxDist === 0) return false;
  return tokens.some((tok) => levenshtein(tok.slice(0, q.length + 1), q) <= maxDist || levenshtein(tok, q) <= maxDist);
}

/** Converts a past order's items into cart-ready entries while keeping Rx status explicit. */
export function buildReorderPlan(order, catalogById = null) {
  const items = Array.isArray(order?.items) ? order.items : [];
  const added = [];
  const unavailable = [];
  let requiresRxCheck = Boolean(order?.prescriptionRequired);

  for (const it of items) {
    const id = it.itemId || it.medicineId;
    if (!id) continue;
    const qty = Math.max(1, Number(it.quantity || 1));
    if (it.prescriptionRequired) requiresRxCheck = true;
    if (catalogById) {
      const live = catalogById.get(id);
      if (!live || live.isOutOfStock || live.notOrderable || Number(live.stockQuantity || 0) < qty) {
        unavailable.push({ id, name: it.medicineName || it.name || id, requested: qty, available: live ? Number(live.stockQuantity || 0) : 0 });
        continue;
      }
      if (live.prescriptionRequired) requiresRxCheck = true;
    }
    added.push({ id, name: it.medicineName || it.name || id, qty });
  }
  return { added, unavailable, requiresRxCheck };
}

export function daysUntil(value) {
  if (!value) return null;
  const ms = new Date(value).getTime() - Date.now();
  if (!Number.isFinite(ms)) return null;
  return Math.ceil(ms / 86400000);
}

export function formatCountdown(expiresAtIso, nowMs = Date.now()) {
  if (!expiresAtIso) return null;
  const diff = new Date(expiresAtIso).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function cleanField(value) {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  return !str || str === '-' ? null : str;
}

/** Builds ProductDetails table rows, omitting fields not provided by the store catalog. */
export function buildProductDetailRows(item = {}, { price = null, mrp = null, selectedRetailer = null } = {}) {
  const available = Number(item?.availableQuantity ?? item?.stockQuantity ?? 0);
  const inStock = item?.inStock !== false && available > 0;
  const itemStoreId = item?.retailerId || item?.storeId || null;
  const sameStore = !selectedRetailer || !itemStoreId || selectedRetailer.id === itemStoreId;
  const distanceKm = item?.distanceKm ?? (sameStore ? selectedRetailer?.distanceKm : null);

  const rows = [
    { label: 'Brand', value: cleanField(item?.brand) },
    { label: 'Generic / salt', value: cleanField(item?.salt || item?.saltComposition) },
    { label: 'Strength', value: cleanField(item?.strength) },
    { label: 'Dosage form', value: cleanField(item?.dosageForm) },
    { label: 'Pack size', value: cleanField(item?.pack || item?.packSize) },
    { label: 'Category', value: cleanField(item?.category) },
    { label: 'Type', value: cleanField(item?.type) || (item?.prescriptionRequired ? 'Rx' : 'OTC') },
    { label: 'MRP', value: cleanField(mrp) },
    { label: 'Your price', value: cleanField(price) },
    { label: 'Unit', value: cleanField(item?.unit) },
    { label: 'GST', value: item?.gstRatePercent != null ? `${item.gstRatePercent}%` : null },
    { label: 'Batch', value: cleanField(item?.batchNumber || item?.batch) },
    { label: 'Expiry', value: cleanField(item?.expiryDate || item?.expiry) },
    { label: 'Retailer', value: cleanField(item?.retailerName || item?.storeName || (sameStore ? selectedRetailer?.pharmacyName || selectedRetailer?.name : null)) },
    { label: 'Distance', value: distanceKm != null && Number.isFinite(Number(distanceKm)) ? `${distanceKm} km` : null },
    { label: 'Availability', value: inStock ? `${available} in stock` : 'Out of stock' },
  ];

  return rows.filter((row) => row.value != null);
}

/** Formats the About summary cleanly when optional catalog metadata is absent. */
export function buildProductAboutText(item = {}) {
  const name = cleanField(item?.name || item?.medicineName) || 'This product';
  const brand = cleanField(item?.brand);
  const category = cleanField(item?.category)?.toLowerCase();
  const dosageForm = cleanField(item?.dosageForm)?.toLowerCase() || 'medicine';
  const strength = cleanField(item?.strength);
  const pack = cleanField(item?.pack || item?.packSize);

  const lead = `${name}${brand ? ` (${brand})` : ''} is a ${category ? `${category} ` : ''}${dosageForm}${strength ? ` containing ${strength}` : ''}${pack ? `, ${pack}` : ''}.`;
  const rxNote = item?.prescriptionRequired
    ? 'A valid prescription is required before this can be dispensed.'
    : 'Available without a prescription.';

  return `${lead} ${rxNote} Dispensed only by licensed and verified pharmacies. Prices include store GST.`;
}
