import test from 'node:test';
import assert from 'node:assert/strict';
import { getLoginAccount, offerPasswordAfterGoogle, passwordProblem, savePassword, takePasswordOffer } from './accountPassword.mjs';

const signedInAs = (user) => ({ getSession: async () => ({ data: { session: user ? { user } : null } }), updateUser: async () => ({ error: null }) });

test('knows whether the signed-in email already has a password', async () => {
  const google = { email: 'a@b.in', identities: [{ provider: 'google' }] };
  assert.equal(await getLoginAccount(signedInAs(null)), null);
  assert.deepEqual(await getLoginAccount(signedInAs(google)), { email: 'a@b.in', hasPassword: false });
  assert.equal((await getLoginAccount(signedInAs({ ...google, user_metadata: { has_password: true } })))?.hasPassword, true);
  assert.equal((await getLoginAccount(signedInAs({ ...google, identities: [{ provider: 'email' }] })))?.hasPassword, true);
});

test('refuses a short, too long or mistyped password', () => {
  assert.match(passwordProblem('1234567', '1234567') || '', /at least 8/);
  assert.match(passwordProblem('x'.repeat(73), 'x'.repeat(73)) || '', /too long/);
  assert.match(passwordProblem('long-enough', 'long-enougH') || '', /not the same/);
  assert.equal(passwordProblem('long-enough', 'long-enough'), null);
});

test('saves the password and explains a refusal', async () => {
  const sent = [];
  const auth = (error) => ({ ...signedInAs(null), updateUser: async (attrs) => { sent.push(attrs); return { error }; } });
  await savePassword(auth(null), 'long-enough');
  assert.deepEqual(sent, [{ password: 'long-enough', data: { has_password: true } }]);
  await assert.rejects(savePassword(auth({ code: 'same_password' }), 'long-enough'), /already your password/);
  await assert.rejects(savePassword(auth({ code: 'weak_password' }), 'long-enough'), /too easy/);
  await assert.rejects(savePassword(auth({ code: 'reauthentication_needed' }), 'long-enough'), /sign in with Google again/);
  await assert.rejects(savePassword(auth({ message: 'Network down' }), 'long-enough'), /Network down/);
});

test('offers a password once after a Google sign-in', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v); }, removeItem: (k) => { store.delete(k); },
  };
  assert.equal(takePasswordOffer(), false);
  offerPasswordAfterGoogle();
  assert.equal(takePasswordOffer(), true);
  assert.equal(takePasswordOffer(), false);
});
