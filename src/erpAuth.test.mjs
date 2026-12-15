// Supabase Auth over fetch (erpAuth.js): emailed code, Google return, refresh and sign-out, with a fake fetch.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import test, { beforeEach } from 'node:test';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};

const auth = await import('./erpAuth.js');
const { loadStoredSession } = await import('./apiClient.js');

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64url({ alg: 'HS256' })}.${b64url(claims)}.sig`;
const now = () => Math.floor(Date.now() / 1000);
const USER = { id: 'u-1', email: 'asha@example.com', user_metadata: { full_name: 'Asha Verma' } };

/** A fetch that answers from `routes` (path → response) and records every call. */
function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url, init, body: init.body ? JSON.parse(init.body) : undefined });
    const path = url.replace(auth.ERP_SUPABASE_URL, '');
    const r = typeof routes === 'function' ? routes(path, init) : routes[path.split('?')[0]];
    if (!r) throw new Error(`unexpected request ${path}`);
    return { ok: r.status < 400, status: r.status, json: async () => r.body };
  };
  fn.calls = calls;
  return fn;
}

const tokens = (over = {}) => ({
  access_token: jwt({ sub: 'u-1', email: 'asha@example.com', exp: now() + 3600 }),
  refresh_token: 'r-1',
  expires_in: 3600,
  expires_at: now() + 3600,
  user: USER,
  ...over,
});

beforeEach(() => {
  auth.clearSession();
  store.clear();
});

test('an emailed code signs in: lower-cased email, public key only, session shared with the rest of the app', async () => {
  const f = fakeFetch({ '/auth/v1/verify': { status: 200, body: tokens() } });
  const s = await auth.verifyEmailCode(' Asha@Example.com ', ' 123456 ', f);
  const call = f.calls[0];
  assert.equal(call.init.method, 'POST');
  assert.deepEqual(call.body, { type: 'email', email: 'asha@example.com', token: '123456' });
  assert.ok(call.init.headers.apikey.startsWith('sb_publishable_'));
  assert.equal(call.init.headers.Authorization, undefined);
  assert.deepEqual(s.user, { id: 'u-1', email: 'asha@example.com', fullName: 'Asha Verma', phone: '' });
  assert.equal(loadStoredSession().token, s.accessToken);
  assert.equal(auth.loadSession().refreshToken, 'r-1');
});

test('a wrong or expired code is said plainly', async () => {
  const f = fakeFetch({ '/auth/v1/verify': { status: 403, body: { code: 403, msg: 'Token has expired or is invalid' } } });
  await assert.rejects(auth.verifyEmailCode('a@b.co', '000000', f), (e) => {
    assert.ok(e instanceof auth.AuthError);
    assert.equal(e.status, 403);
    assert.equal(e.message, 'That code is wrong or has expired. Ask for a new one.');
    return true;
  });
  assert.equal(auth.loadSession(), null);
});

test('too many tries is said plainly', async () => {
  const f = fakeFetch({ '/auth/v1/otp': { status: 429, body: { msg: 'For security purposes, you can only request this after 42 seconds.' } } });
  await assert.rejects(auth.sendEmailCode('a@b.co', undefined, f), /Too many tries/);
});

test('sending a code creates the account and passes the return address', async () => {
  const f = fakeFetch({ '/auth/v1/otp': { status: 200, body: {} } });
  await auth.sendEmailCode('New@Example.com', 'https://dawadash-customer.web.app/login', f);
  assert.equal(f.calls[0].url, `${auth.ERP_SUPABASE_URL}/auth/v1/otp?redirect_to=${encodeURIComponent('https://dawadash-customer.web.app/login')}`);
  assert.deepEqual(f.calls[0].body, { email: 'new@example.com', create_user: true });
});

test('Google shows only once it is switched on in Supabase', async () => {
  assert.deepEqual(await auth.signInOptions(fakeFetch({ '/auth/v1/settings': { status: 200, body: { external: { google: true, email: true } } } })), { google: true, email: true });
  assert.deepEqual(await auth.signInOptions(fakeFetch({ '/auth/v1/settings': { status: 200, body: { external: { email: true } } } })), { google: false, email: true });
  assert.deepEqual(await auth.signInOptions(fakeFetch({ '/auth/v1/settings': { status: 500, body: {} } })), { google: false, email: true });
});

test('the Google URL asks Supabase to come back to the given address', () => {
  assert.equal(auth.googleAuthorizeUrl(), `${auth.ERP_SUPABASE_URL}/auth/v1/authorize?provider=google`);
  assert.equal(
    auth.googleSignInUrl('https://dawadash-customer.web.app/?a=1'),
    `${auth.ERP_SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=https%3A%2F%2Fdawadash-customer.web.app%2F%3Fa%3D1`,
  );
});

test('the session in the #hash after Google is kept; the name comes from the token', () => {
  const at = jwt({ sub: 'u-9', email: 'g@example.com', user_metadata: { name: 'Gita' }, exp: now() + 3600 });
  const r = auth.takeSessionFromUrl(`https://app.example/?auth=1#access_token=${at}&expires_at=${now() + 3600}&expires_in=3600&refresh_token=r9&token_type=bearer`);
  assert.deepEqual(r, { signedIn: true });
  const s = auth.loadSession();
  assert.equal(s.accessToken, at);
  assert.equal(s.refreshToken, 'r9');
  assert.deepEqual(s.user, { id: 'u-9', email: 'g@example.com', fullName: 'Gita', phone: '' });
  assert.equal(loadStoredSession().token, at);
});

test('a Google error in the #hash or the query is returned, and a plain URL is left alone', () => {
  assert.deepEqual(auth.takeSessionFromUrl('https://app.example/#error=access_denied&error_description=Signups+not+allowed+for+this+instance'),
    { error: 'New sign-ups are closed right now.' });
  assert.deepEqual(auth.takeSessionFromUrl('https://app.example/?error=server_error&error_description=Unable+to+exchange+external+code'),
    { error: 'Unable to exchange external code' });
  assert.equal(auth.takeSessionFromUrl('https://app.example/orders'), null);
  assert.equal(auth.takeSessionFromUrl('https://app.example/#section'), null);
  assert.equal(auth.loadSession(), null);
});

test('a token close to expiry is renewed once, even when asked for twice at the same time', async () => {
  const f0 = fakeFetch({ '/auth/v1/verify': { status: 200, body: tokens({ expires_at: now() + 30 }) } });
  await auth.verifyEmailCode('asha@example.com', '123456', f0);
  const fresh = jwt({ sub: 'u-1', email: 'asha@example.com', exp: now() + 3600, n: 2 });
  const f = fakeFetch({ '/auth/v1/token': { status: 200, body: tokens({ access_token: fresh, refresh_token: 'r-2', user: undefined }) } });
  const [a, b] = await Promise.all([auth.accessToken(f), auth.accessToken(f)]);
  assert.equal(a, fresh);
  assert.equal(b, fresh);
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].url, `${auth.ERP_SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`);
  assert.deepEqual(f.calls[0].body, { refresh_token: 'r-1' });
  assert.equal(auth.loadSession().refreshToken, 'r-2');
  assert.equal(auth.loadSession().user.fullName, 'Asha Verma'); // kept from before
  assert.equal(loadStoredSession().token, fresh);
  // Still fresh: no request.
  assert.equal(await auth.accessToken(fakeFetch({})), fresh);
});

test('a revoked refresh token signs out; a rate limit keeps the session for the next try', async () => {
  const f0 = fakeFetch({ '/auth/v1/verify': { status: 200, body: tokens({ expires_at: now() + 10 }) } });
  await auth.verifyEmailCode('asha@example.com', '123456', f0);
  assert.equal(await auth.accessToken(fakeFetch({ '/auth/v1/token': { status: 429, body: { msg: 'Too many requests' } } })), null);
  assert.ok(auth.loadSession());
  assert.equal(await auth.accessToken(fakeFetch({ '/auth/v1/token': { status: 400, body: { msg: 'Invalid Refresh Token: Already Used' } } })), null);
  assert.equal(auth.loadSession(), null);
  assert.equal(loadStoredSession().token, null);
});

test('signed out: no token and no request', async () => {
  assert.equal(await auth.accessToken(fakeFetch({})), null);
});

test('a name change is saved to Supabase and to the session', async () => {
  await auth.verifyEmailCode('asha@example.com', '1', fakeFetch({ '/auth/v1/verify': { status: 200, body: tokens({ user: { id: 'u-1', email: 'asha@example.com' } }) } }));
  const f = fakeFetch({ '/auth/v1/user': { status: 200, body: { ...USER, user_metadata: { full_name: 'Asha V' } } } });
  const u = await auth.updateFullName('  Asha V ', f);
  assert.equal(u.fullName, 'Asha V');
  assert.equal(f.calls[0].init.method, 'PUT');
  assert.deepEqual(f.calls[0].body, { data: { full_name: 'Asha V' } });
  assert.match(f.calls[0].init.headers.Authorization, /^Bearer /);
  assert.equal(auth.loadSession().user.fullName, 'Asha V');
  assert.equal(loadStoredSession().user.fullName, 'Asha V');
});

test('sign-out forgets the session even when Supabase cannot be reached', async () => {
  await auth.verifyEmailCode('asha@example.com', '1', fakeFetch({ '/auth/v1/verify': { status: 200, body: tokens() } }));
  const f = fakeFetch(() => { throw new Error('offline'); });
  await auth.signOut(f);
  assert.equal(auth.loadSession(), null);
  assert.equal(loadStoredSession().token, null);
  assert.equal(store.size, 0);
});
