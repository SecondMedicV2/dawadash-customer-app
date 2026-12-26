// The cart is kept on this device, so a refresh, a closed app or a Google sign-in does not empty it.
const CART_KEY = 'dawadash_cart_v1';
const EMPTY = { cart: {}, retailerId: null, items: {} };

/** { cart: { itemId: qty }, retailerId, items: { itemId: medicine } } */
export function loadCart(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage?.getItem(CART_KEY) || 'null');
    const entries = Object.entries(saved?.cart || {}).filter(([id, qty]) => Number.isInteger(qty) && qty > 0 && saved.items?.[id]?.id === id);
    if (!entries.length) return EMPTY;
    return { cart: Object.fromEntries(entries), retailerId: saved.retailerId || null, items: Object.fromEntries(entries.map(([id]) => [id, saved.items[id]])) };
  } catch {
    return EMPTY;
  }
}

/** Saves the medicines in the cart too: they may belong to a store other than the one on screen after a reload. */
export function saveCart({ cart, retailerId, known }, storage = globalThis.localStorage) {
  try {
    const ids = Object.keys(cart).filter((id) => known[id]);
    if (!Object.keys(cart).length) storage?.removeItem(CART_KEY);
    else storage?.setItem(CART_KEY, JSON.stringify({ cart, retailerId, items: Object.fromEntries(ids.map((id) => [id, { ...known[id], equivalents: [] }])) }));
  } catch { /* private mode */ }
}
