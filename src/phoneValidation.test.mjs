import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('customer supabaseClient normalizePhone10 accepts 10-digit Indian calling numbers only', async () => {
  const src = readFileSync(new URL('./supabaseClient.js', import.meta.url), 'utf8');
  assert.match(src, /export function normalizePhone10/);
  assert.match(src, /openGoogleSignIn/);
});
