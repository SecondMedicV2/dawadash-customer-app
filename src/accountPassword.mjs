/**
 * Password for an account that signs in with Google: the signed-in person creates one for the same email and can then
 * use either way to sign in. Supabase keeps the password; the app never stores or logs it.
 */
export const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72; // Supabase (bcrypt) limit
const OFFER_KEY = 'dawadash_offer_password';

/** The email used to sign in. Null when signed out. */
export async function getLoginAccount(auth) {
  const { data } = await auth.getSession();
  const user = data?.session?.user;
  if (!user?.email) return null;
  // Supabase does not say whether a Google account has a password, so has_password is noted when one is created.
  const hasPassword = Boolean(user.user_metadata?.has_password) || (user.identities || []).some((i) => i.provider === 'email');
  return { email: user.email, hasPassword };
}

/** What is wrong with the new password, or null. */
export function passwordProblem(password, repeat) {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return 'This password is too long.';
  if (password !== repeat) return 'The two passwords are not the same.';
  return null;
}

export async function savePassword(auth, password) {
  const { error } = await auth.updateUser({ password, data: { has_password: true } });
  if (!error) return;
  if (error.code === 'same_password') throw new Error('This is already your password. Choose a different one.');
  if (error.code === 'weak_password') throw new Error('This password is too easy to guess. Choose a stronger one.');
  if (error.code === 'reauthentication_needed' || error.code === 'session_not_found') {
    throw new Error('For your safety, log out, sign in with Google again, then create the password.');
  }
  throw new Error(error.message || 'Could not save the password. Try again.');
}

/** Remembers that a Google sign-in was started, to offer a password when it returns. */
export function offerPasswordAfterGoogle() {
  try {
    globalThis.localStorage?.setItem(OFFER_KEY, '1');
  } catch {
    // Storage is optional: the password can still be created in Profile.
  }
}

/** True once after a Google sign-in. */
export function takePasswordOffer() {
  try {
    const offered = globalThis.localStorage?.getItem(OFFER_KEY) === '1';
    if (offered) globalThis.localStorage.removeItem(OFFER_KEY);
    return offered;
  } catch {
    return false;
  }
}
