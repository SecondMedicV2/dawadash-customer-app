import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { usedIcons } from '../makeFonts.mjs';
import { clearStart, loadStart, saveStart } from './startCache.mjs';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const start = { area: { name: 'A', lat: 1, lng: 2 }, areas: [{ name: 'A' }], retailers: [{ id: 's1' }], retailerId: 's1', items: Array.from({ length: 100 }, (_, id) => ({ id })) };

test('the last shop comes back for a day, cut short, and only when it is complete', () => {
  const storage = memory();
  assert.equal(loadStart(storage, 0), null);
  saveStart(start, storage, 0);
  assert.equal(loadStart(storage, 1000).items.length, 40);
  assert.equal(loadStart(storage, 25 * 3600_000), null);
  saveStart({ ...start, retailerId: 'gone' }, storage, 0);
  assert.equal(loadStart(storage, 0), null);
  clearStart(storage);
  storage.setItem('dd_start_v1', '{broken');
  assert.equal(loadStart(storage, 0), null);
});

test('storage that is blocked or full never breaks the app', () => {
  const blocked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  assert.equal(loadStart(blocked), null);
  saveStart(start, blocked);
  clearStart(blocked);
});

test('the icon font has every icon the app names (if this fails: npm run fonts)', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('../assets/fonts/icons.json', import.meta.url), 'utf8')), usedIcons());
});
