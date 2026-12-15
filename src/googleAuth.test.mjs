import test from 'node:test';
import assert from 'node:assert/strict';
import { authReturnFrom, clearAuthReturnFromAddress, googleAuthorizeUrl, openGoogleSignIn } from './googleAuth.js';

test('googleAuthorizeUrl points at Supabase Google sign-in', () => {
  assert.equal(googleAuthorizeUrl('https://x.supabase.co'), 'https://x.supabase.co/auth/v1/authorize?provider=google');
});

test('authReturnFrom reads tokens and errors from the return address', () => {
  assert.deepEqual(authReturnFrom('https://dawadash-customer.web.app/?auth=1#access_token=abc&refresh_token=r'), { accessToken: 'abc' });
  assert.deepEqual(authReturnFrom('https://a/#error=access_denied&error_description=Access+denied'), { error: 'Access denied' });
  assert.equal(authReturnFrom('https://dawadash-customer.web.app/'), null);
});

test('openGoogleSignIn uses the Android bridge when present, else the browser with a return address', () => {
  const opened = [];
  openGoogleSignIn({ DawaDashNative: { openGoogleSignIn: (u) => opened.push(u) } });
  assert.match(opened[0], /\/auth\/v1\/authorize\?provider=google$/);

  const assigned = [];
  openGoogleSignIn({ location: { origin: 'https://dawadash-customer.web.app', assign: (u) => assigned.push(u) } });
  assert.match(assigned[0], /provider=google&redirect_to=https%3A%2F%2Fdawadash-customer\.web\.app%2F$/);

  assert.throws(() => openGoogleSignIn({}));
});

test('clearAuthReturnFromAddress drops the tokens from the address bar', () => {
  const calls = [];
  clearAuthReturnFromAddress({ history: { replaceState: (...a) => calls.push(a) }, location: { pathname: '/' } });
  assert.deepEqual(calls, [[null, '', '/']]);
});
