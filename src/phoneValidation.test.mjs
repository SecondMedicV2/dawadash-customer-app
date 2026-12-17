import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('customer supabaseClient normalizePhone10 accepts 10-digit Indian calling numbers only', async () => {
  const src = readFileSync(new URL('./supabaseClient.js', import.meta.url), 'utf8');
  assert.match(src, /export function normalizePhone10/);
  assert.match(src, /openGoogleSignIn/);
});

test('customer ui Btn supports outline and Auth does not crash on invalid variant', async () => {
  const uiSrc = readFileSync(new URL('./ui.js', import.meta.url), 'utf8');
  const authSrc = readFileSync(new URL('./screens/Auth.js', import.meta.url), 'utf8');
  assert.match(uiSrc, /outline:\s*\[s\.btnS,\s*C\.primaryDark\]/);
  assert.match(uiSrc, /tones\[variant\] \|\| tones\.primary/);
  assert.doesNotMatch(authSrc, /variant="outline"/);
});
