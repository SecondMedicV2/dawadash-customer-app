// What the shop showed last time, kept on this device, so the next visit starts with products on screen while the live
// list loads. Public shop data only: no address, position or order is saved. Prices and stock are checked again at checkout.
const KEY = 'dd_start_v1';
const MAX_AGE_MS = 24 * 3600_000;
const MAX_ITEMS = 40;

export function loadStart(storage = globalThis.localStorage, now = Date.now()) {
  try {
    const saved = JSON.parse(storage?.getItem(KEY) || 'null');
    const ok = saved && now - saved.at < MAX_AGE_MS && saved.area?.lat != null && saved.areas?.length && saved.retailers?.length
      && saved.items?.length && saved.retailers.some((r) => r.id === saved.retailerId);
    return ok ? saved : null;
  } catch {
    return null;
  }
}

export function saveStart({ area, areas, retailers, retailerId, items }, storage = globalThis.localStorage, now = Date.now()) {
  try {
    storage?.setItem(KEY, JSON.stringify({ at: now, area, areas, retailers, retailerId, items: items.slice(0, MAX_ITEMS) }));
  } catch { /* private mode, or full */ }
}

export function clearStart(storage = globalThis.localStorage) {
  try { storage?.removeItem(KEY); } catch { /* private mode */ }
}
