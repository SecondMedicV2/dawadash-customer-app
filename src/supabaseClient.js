import { createClient } from '@supabase/supabase-js';
import { offerPasswordAfterGoogle } from './accountPassword.mjs';

const supabaseUrl = (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_SUPABASE_URL) || 'https://placeholder.supabase.co';
const supabaseAnonKey = (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_SUPABASE_ANON_KEY) || 'placeholder-anon-key';
const isWebBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

export function isSupabaseConfigured() {
  return (
    Boolean(supabaseUrl)
    && supabaseUrl !== 'https://placeholder.supabase.co'
    && Boolean(supabaseAnonKey)
    && supabaseAnonKey !== 'placeholder-anon-key'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: isWebBrowser,
  },
});

export async function signInWithEmailPassword(email, password) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: String(password || ''),
  });
  if (error || !data?.session?.access_token) {
    throw new Error(error?.message || 'Invalid email or password.');
  }
  return data;
}

export async function signUpWithEmailPassword(email, password, fullName) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim();
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: String(password || ''),
    options: cleanName ? { data: { full_name: cleanName } } : undefined,
  });
  if (error) {
    throw new Error(error.message || 'Could not create account.');
  }
  return data;
}

export function normalizePhone10(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^\d{10}$/.test(digits) ? digits : '';
}

export async function signInWithGoogle() {
  offerPasswordAfterGoogle();
  const native = typeof window !== 'undefined' ? window.DawaDashNative : undefined;
  if (native && typeof native.openGoogleSignIn === 'function') {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { skipBrowserRedirect: true },
    });
    if (error || !data?.url) {
      throw new Error(error?.message || 'Could not start Google sign-in.');
    }
    native.openGoogleSignIn(data.url);
    return data;
  }
  // With the final slash: Supabase allows https://<site>/** and sends anything else to another website.
  const redirectTo = isWebBrowser ? `${window.location.origin}/` : undefined;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      ...(redirectTo ? { redirectTo } : {}),
      skipBrowserRedirect: !isWebBrowser,
    },
  });
  if (error) {
    throw new Error(error.message || 'Could not start Google sign-in.');
  }
  return data;
}

export async function getSupabaseAccessToken() {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

export async function signOutSupabase() {
  try {
    await supabase.auth.signOut({ scope: 'local' }); // this device only
  } catch {
    // Ignore local signout cleanup error
  }
}

/**
 * Subscribes to private Supabase Realtime channel `order:{orderId}` (RLS enforced via realtime.messages).
 * Receives Broadcast events from Postgres trigger `broadcast_order_event()` and rider `location` broadcasts.
 */
export function subscribeToOrderChannel(orderId, { onOrderEvent, onRiderLocation } = {}) {
  if (!orderId || !isSupabaseConfigured()) return () => {};
  const channel = supabase.channel(`order:${orderId}`, {
    config: { broadcast: { self: false }, private: true },
  });

  channel
    .on('broadcast', { event: 'order_updated' }, ({ payload }) => {
      if (typeof onOrderEvent === 'function') onOrderEvent(payload);
    })
    .on('broadcast', { event: 'rider_location' }, ({ payload }) => {
      if (typeof onRiderLocation === 'function') onRiderLocation(payload);
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
