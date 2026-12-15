// Push notifications from the Android shell (android/src/.../MainActivity.java, window.DawaDashNative).
// In a browser there is no shell: every function here quietly does nothing.
// After sign-in, call startPush(token => POST /v2/devices {token, app: 'customer'}); on sign-out, POST
// /v2/devices/remove with the same token.

// A push's data: { orderId, eventType, notificationId, ... } (all strings).

const win = () => (typeof window === 'undefined' ? null : window);
const bridge = () => win()?.DawaDashNative ?? null;

export const pushAvailable = () => bridge() !== null;

export function pushToken() {
  return bridge()?.getPushToken() || null;
}

/** The notification the user tapped to open the app, once; null when it was opened normally. */
export function takeLaunchPush() {
  const raw = bridge()?.getLaunchPush();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function requestPushPermission() {
  bridge()?.requestPushPermission();
}

function listen(type, cb) {
  const w = win();
  if (!w) return () => {};
  const fn = (e) => cb(e.detail);
  w.addEventListener(type, fn);
  return () => w.removeEventListener(type, fn);
}

/** A push that arrived while the app is open (Android also shows it as a notification). */
export const onPush = (cb) => listen('dawadash:push', cb);
/** A notification tapped while the app was already running. */
export const onPushOpen = (cb) => listen('dawadash:push-open', cb);

/**
 * Sends this phone's push token to the API now and whenever Firebase changes it; asks for notification
 * permission (Android 13+). Returns a function that stops listening.
 */
export function startPush(register) {
  if (!pushAvailable()) return () => {};
  let sent = null;
  const send = (token) => {
    if (!token || token === sent) return;
    sent = token;
    register(token).catch(() => {
      sent = null; // try again with the next token event or the next sign-in
    });
  };
  requestPushPermission();
  send(pushToken());
  return listen('dawadash:push-token', send);
}
