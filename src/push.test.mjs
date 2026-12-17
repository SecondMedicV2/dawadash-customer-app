import test from 'node:test';
import assert from 'node:assert/strict';

function fakeShell(token, launch = '') {
  const listeners = new Map();
  let asked = 0;
  globalThis.window = {
    DawaDashNative: {
      getPushToken: () => token,
      getLaunchPush: () => { const l = launch; launch = ''; return l; },
      requestPushPermission: () => { asked++; },
      pushPermissionGranted: () => true,
    },
    addEventListener: (t, fn) => { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t).add(fn); },
    removeEventListener: (t, fn) => listeners.get(t)?.delete(fn),
  };
  return {
    fire: (t, detail) => listeners.get(t)?.forEach((fn) => fn({ detail })),
    asked: () => asked,
  };
}

test('startPush sends the token once, again when Firebase changes it, and stops when asked', async () => {
  const shell = fakeShell('tok-1');
  const { startPush } = await import('./push.js');
  const sent = [];
  const stop = startPush(async (t) => { sent.push(t); });
  shell.fire('dawadash:push-token', 'tok-1');
  shell.fire('dawadash:push-token', 'tok-2');
  stop();
  shell.fire('dawadash:push-token', 'tok-3');
  assert.deepEqual(sent, ['tok-1', 'tok-2']);
  assert.equal(shell.asked(), 1, 'asks for notification permission');
});

test('a failed registration is retried with the next token event', async () => {
  const shell = fakeShell('tok-1');
  const { startPush } = await import('./push.js');
  const sent = [];
  let fail = true;
  startPush(async (t) => { sent.push(t); if (fail) { fail = false; throw new Error('offline'); } });
  await new Promise((r) => setTimeout(r, 0));
  shell.fire('dawadash:push-token', 'tok-1');
  assert.deepEqual(sent, ['tok-1', 'tok-1']);
});

test('takeLaunchPush gives the tapped notification once', async () => {
  fakeShell('tok-1', JSON.stringify({ orderId: 'o-1', eventType: 'ORDER_PLACED' }));
  const { takeLaunchPush } = await import('./push.js');
  assert.deepEqual(takeLaunchPush(), { orderId: 'o-1', eventType: 'ORDER_PLACED' });
  assert.equal(takeLaunchPush(), null);
});

test('onPushOpen receives tapped notification details with orderId', async () => {
  const shell = fakeShell('tok-1');
  const { onPushOpen } = await import('./push.js');
  const opened = [];
  const stop = onPushOpen((data) => { opened.push(data); });
  shell.fire('dawadash:push-open', { orderId: 'o-42', eventType: 'OUT_FOR_DELIVERY' });
  stop();
  shell.fire('dawadash:push-open', { orderId: 'o-99' });
  assert.deepEqual(opened, [{ orderId: 'o-42', eventType: 'OUT_FOR_DELIVERY' }]);
});

test('in a browser (no shell) push does nothing', async () => {
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  const { startPush, pushAvailable, pushToken } = await import('./push.js');
  assert.equal(pushAvailable(), false);
  assert.equal(pushToken(), null);
  let called = false;
  startPush(async () => { called = true; });
  assert.equal(called, false);
});
