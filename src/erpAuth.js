// Customer sign-in on SM-ERP's Supabase project: a code (or link) sent by email, or Google.
// Talks to Supabase Auth's REST API with fetch, so the app needs no extra package. The session is also written to
// apiClient's stored session, so the rest of the app sees a signed-in customer the usual way.
// Only the public (publishable) key is here; it is meant to be in apps. The DawaDash API checks every token itself.
import { clearStoredSession, saveStoredSession } from './apiClient.js';

// Written as `process.env.EXPO_PUBLIC_…` so Expo can put the values into the web bundle.
export const ERP_SUPABASE_URL = String(process.env.EXPO_PUBLIC_ERP_SUPABASE_URL || 'https://iexbtqcwogyceaqhkpry.supabase.co')
  .replace(/\/+$/, '');
const PUBLIC_KEY = process.env.EXPO_PUBLIC_ERP_SUPABASE_ANON_KEY || 'sb_publishable_Dk-ZNKlsohGB_uR5pT5cQw_Vs9nRDCN';
const STORE_KEY = 'dawadash_customer_erp_auth_v1';

let memory = null;
let refreshing = null;

const storage = () => (typeof globalThis !== 'undefined' && globalThis.localStorage ? globalThis.localStorage : null);

export class AuthError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** The claims of a Supabase access token (not verified here: the API verifies it). */
export function tokenClaims(token) {
  const part = String(token || '').split('.')[1];
  if (!part) return null;
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

/** The app's user from a Supabase user (or token claims): Google gives the name in user_metadata. */
export function userFrom(u) {
  if (!u) return null;
  const meta = u.user_metadata || {};
  return {
    id: u.id || u.sub,
    email: u.email || meta.email || '',
    fullName: String(meta.full_name || meta.name || '').trim(),
    phone: '',
  };
}

function toSession(t, user) {
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = Number(t.expires_at) || now + (Number(t.expires_in) || 3600);
  return {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiresAt,
    user: user || userFrom(t.user) || userFrom(tokenClaims(t.access_token)),
  };
}

export function loadSession() {
  if (memory) return memory;
  try {
    const raw = storage()?.getItem(STORE_KEY);
    memory = raw ? JSON.parse(raw) : null;
  } catch {
    memory = null;
  }
  return memory;
}

/** Forgets the session on this device only (the API said the token is no longer valid). */
export function clearSession() {
  save(null);
}

function save(s) {
  memory = s;
  try {
    if (s) storage()?.setItem(STORE_KEY, JSON.stringify(s));
    else storage()?.removeItem(STORE_KEY);
  } catch {
    // Private mode: the session lasts until the app closes.
  }
  if (s) saveStoredSession({ token: s.accessToken, expiresAt: new Date(s.expiresAt * 1000).toISOString(), user: s.user });
  else clearStoredSession();
  return s;
}

async function authFetch(path, { method = 'GET', body, token } = {}, fetchImpl = globalThis.fetch) {
  const headers = { apikey: PUBLIC_KEY };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchImpl(`${ERP_SUPABASE_URL}/auth/v1${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.msg || data.error_description || data.message || data.error || `Sign-in failed (${res.status})`;
    throw new AuthError(plainAuthMessage(msg), res.status);
  }
  return data;
}

/** Supabase's wording, said plainly for customers. */
export function plainAuthMessage(msg) {
  const m = String(msg);
  if (/expired|invalid/i.test(m) && /token|otp|code/i.test(m)) return 'That code is wrong or has expired. Ask for a new one.';
  if (/rate limit|too many|security purposes/i.test(m)) return 'Too many tries. Wait a minute and try again.';
  if (/signups not allowed/i.test(m)) return 'New sign-ups are closed right now.';
  return m;
}

/** Which ways to sign in are switched on for this project (Google only once it is set up in Supabase). */
export async function signInOptions(fetchImpl) {
  try {
    const s = await authFetch('/settings', {}, fetchImpl);
    return { google: !!s?.external?.google, email: s?.external?.email !== false };
  } catch {
    return { google: false, email: true };
  }
}

/** Emails a sign-in code (and a link that opens `redirectTo`). New customers get an account. */
export async function sendEmailCode(email, redirectTo, fetchImpl) {
  const q = redirectTo ? `?redirect_to=${encodeURIComponent(redirectTo)}` : '';
  await authFetch(`/otp${q}`, { method: 'POST', body: { email: String(email).trim().toLowerCase(), create_user: true } }, fetchImpl);
}

export async function verifyEmailCode(email, code, fetchImpl) {
  const t = await authFetch('/verify', {
    method: 'POST',
    body: { type: 'email', email: String(email).trim().toLowerCase(), token: String(code).trim() },
  }, fetchImpl);
  if (!t.access_token) throw new AuthError('That code is wrong or has expired. Ask for a new one.', 400);
  return save(toSession(t));
}

/** Supabase's Google sign-in page, without a return address (the Android shell adds its own). */
export function googleAuthorizeUrl() {
  return `${ERP_SUPABASE_URL}/auth/v1/authorize?provider=google`;
}

/** Where to send the customer to sign in with Google; Supabase returns to `redirectTo` with the session in the #hash. */
export function googleSignInUrl(redirectTo) {
  return `${googleAuthorizeUrl()}&redirect_to=${encodeURIComponent(redirectTo)}`;
}

/**
 * After Google (or the emailed link) the page opens with #access_token=… or #error_description=….
 * Saves the session and returns { signedIn: true }, or { error }, or null when the URL has neither.
 */
export function takeSessionFromUrl(href) {
  const [beforeHash, hash = ''] = String(href || '').split('#');
  const p = new URLSearchParams(hash);
  // Supabase puts some errors in the query string instead of the #hash.
  const q = new URLSearchParams(beforeHash.split('?')[1] || '');
  const error = p.get('error_description') || p.get('error') || q.get('error_description');
  if (error) return { error: plainAuthMessage(error.replace(/\+/g, ' ')) };
  if (!p.get('access_token')) return null;
  save(toSession({
    access_token: p.get('access_token'),
    refresh_token: p.get('refresh_token'),
    expires_at: p.get('expires_at'),
    expires_in: p.get('expires_in'),
  }));
  return { signedIn: true };
}

/** A fresh access token (renewed a minute before it runs out), or null when signed out. */
export async function accessToken(fetchImpl) {
  const s = loadSession();
  if (!s?.accessToken) return null;
  if (s.expiresAt - Math.floor(Date.now() / 1000) > 60) return s.accessToken;
  if (!refreshing) {
    refreshing = authFetch('/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refreshToken } }, fetchImpl)
      .then((t) => save(toSession(t, s.user)).accessToken)
      .catch((e) => {
        // Refresh token revoked or used up. A rate limit (429) or a network error keeps the session for the next try.
        if (e instanceof AuthError && e.status >= 400 && e.status < 500 && e.status !== 429) save(null);
        return null;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function updateFullName(fullName, fetchImpl) {
  const token = await accessToken(fetchImpl);
  if (!token) throw new AuthError('Please sign in again.', 401);
  const u = await authFetch('/user', { method: 'PUT', body: { data: { full_name: String(fullName).trim() } }, token }, fetchImpl);
  const s = loadSession();
  const user = userFrom(u);
  if (s) save({ ...s, user });
  return user;
}

export async function signOut(fetchImpl) {
  const s = loadSession();
  save(null);
  if (s?.accessToken) {
    await authFetch('/logout?scope=local', { method: 'POST', token: s.accessToken }, fetchImpl).catch(() => undefined);
  }
}
