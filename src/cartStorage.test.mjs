import assert from 'node:assert/strict';
import test from 'node:test';
import { loadCart, saveCart } from './cartStorage.mjs';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
};

test('the cart and its medicines come back after a reload', () => {
  const s = memory();
  saveCart({ cart: { a: 2 }, retailerId: 'S1', known: { a: { id: 'a', name: 'Dolo', equivalents: [{ id: 'x' }] }, b: { id: 'b' } } }, s);
  assert.deepEqual(loadCart(s), { cart: { a: 2 }, retailerId: 'S1', items: { a: { id: 'a', name: 'Dolo', equivalents: [] } } });
  saveCart({ cart: {}, retailerId: null, known: {} }, s);
  assert.equal(s.m.size, 0);
});

test('damaged or missing storage gives an empty cart', () => {
  const s = memory();
  for (const bad of ['{', 'null', '{"cart":{"a":-1,"b":"2","c":1},"items":{"a":{"id":"a"},"b":{"id":"b"}}}']) {
    s.setItem('dawadash_cart_v1', bad);
    assert.deepEqual(loadCart(s).cart, {});
  }
  assert.deepEqual(loadCart(null).cart, {});
  saveCart({ cart: { a: 1 }, retailerId: null, known: {} }, null);
});
