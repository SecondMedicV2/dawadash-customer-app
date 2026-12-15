// Google sign-in through Supabase Auth (project iexbtqcwogyceaqhkpry, the Google client SM-ERP and the
// Retailer/Rider app use too). The app only gets a Supabase access token from Google; the DawaDash API checks it
// and opens its own session (POST /v1/auth/google). Google refuses sign-in inside a WebView, so the Android app
// opens the page in a Custom Tab through DawaDashNative.openGoogleSignIn, which adds the app's return address.

export const GOOGLE_SUPABASE_URL = String(
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_SUPABASE_URL) || 'https://iexbtqcwogyceaqhkpry.supabase.co',
).replace(/\/+$/, '');

/** Supabase's Google sign-in page. The return address is added by the caller (website) or the Android app. */
export function googleAuthorizeUrl(supabaseUrl = GOOGLE_SUPABASE_URL) {
  return `${supabaseUrl}/auth/v1/authorize?provider=google`;
}

/**
 * After Google, Supabase opens the app with #access_token=…&refresh_token=… (or #error_description=…; some errors
 * come in the query string). Returns { accessToken }, { error }, or null when the address has neither.
 */
export function authReturnFrom(href) {
  const [beforeHash, hash = ''] = String(href || '').split('#');
  const p = new URLSearchParams(hash);
  const q = new URLSearchParams(beforeHash.split('?')[1] || '');
  const error = p.get('error_description') || p.get('error') || q.get('error_description');
  if (error) return { error: error.replace(/\+/g, ' ') };
  const accessToken = p.get('access_token');
  return accessToken ? { accessToken } : null;
}

/** Leaves the app for Google; it opens again with the tokens in its address. */
export function openGoogleSignIn(g = globalThis) {
  const native = g.DawaDashNative;
  if (native?.openGoogleSignIn) {
    native.openGoogleSignIn(googleAuthorizeUrl());
    return;
  }
  const loc = g.location;
  if (!loc?.assign) throw new Error('Google sign-in is not available on this device.');
  loc.assign(`${googleAuthorizeUrl()}&redirect_to=${encodeURIComponent(`${loc.origin}/`)}`);
}

/** Removes the tokens from the address bar so a reload or a shared link does not carry them. */
export function clearAuthReturnFromAddress(g = globalThis) {
  if (g.history?.replaceState && g.location) g.history.replaceState(null, '', g.location.pathname);
}
