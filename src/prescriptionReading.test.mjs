import assert from 'node:assert/strict';
import test from 'node:test';
import { customerApi } from './apiClient.js';
import { callUrl, mergeIntoCart, summarizeReading, whatsappUrl } from './prescriptionReading.mjs';

test('WhatsApp opens the pharmacy chat with the prescription link in the message', () => {
  const link = 'https://x.supabase.co/storage/v1/object/sign/prescriptions/a/b.jpg?token=a.b&c=1';
  const url = new URL(whatsappUrl({ phone: '+91 98765-43210', pharmacyName: 'City Pharmacy', customerName: 'Asha', shareLink: link, missing: ['Azithral 500mg'] }));
  assert.equal(url.origin + url.pathname, 'https://wa.me/919876543210');
  const message = url.searchParams.get('text');
  assert.ok(message.startsWith('Hello City Pharmacy,'));
  assert.ok(message.includes(link));
  assert.ok(message.includes('Azithral 500mg'));
  assert.equal([...url.searchParams.keys()].length, 1, 'the link stays inside the message');
});

test('WhatsApp without a link asks to send the photo; a landline gets a call only', () => {
  assert.match(new URL(whatsappUrl({ phone: '09876543210' })).searchParams.get('text'), /sending the photo in this chat/);
  assert.equal(whatsappUrl({ phone: '022-27712345' }), null);
  assert.equal(callUrl('022-27712345'), 'tel:+912227712345');
  assert.equal(callUrl(''), null);
});

test('groups a reading and asks for the pharmacy whenever something was not added', () => {
  const s = summarizeReading({ items: [
    { status: 'matched', name: 'Dolo', strength: '650mg' }, { status: 'choose', name: 'Augmentin', strength: '625' },
    { status: 'unavailable', name: 'Azithral 500', strength: '500' }, { status: 'unclear', name: 'Pa?t', strength: '' },
  ] });
  assert.deepEqual([s.added.length, s.choose.length, s.notAdded.length, s.needsPharmacy], [1, 1, 2, true]);
  assert.deepEqual([s.added[0].label, s.missingNames], ['Dolo 650mg', ['Azithral 500']]);
  assert.equal(summarizeReading({ items: [] }).needsPharmacy, true);
  assert.equal(summarizeReading({ items: [{ status: 'matched', name: 'Dolo', strength: '' }] }).needsPharmacy, false);
});

test('adding to the cart keeps a larger quantity and never exceeds stock', () => {
  const m = (id, quantity, stockQuantity) => ({ item: { id, stockQuantity }, quantity });
  assert.deepEqual(mergeIntoCart({ a: 5, z: 1 }, [m('a', 2, 9), m('b', 4, 3)]), { a: 5, z: 1, b: 3 });
});

test('uploadPrescription sends the file itself and fails when storage refuses it', async () => {
  const original = globalThis.fetch;
  const calls = [];
  let putStatus = 200;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (init.method === 'PUT') return new Response('', { status: putStatus });
    return Response.json({ prescription: { id: 'p1' }, upload: { signedUrl: 'https://storage.test/put' } }, { status: 201 });
  };
  try {
    const file = new Blob(['photo'], { type: 'image/jpeg' });
    assert.equal((await customerApi.uploadPrescription({ mimeType: 'image/jpeg', orderId: 'o1', file })).id, 'p1');
    assert.deepEqual(JSON.parse(calls[0].init.body), { mimeType: 'image/jpeg', orderId: 'o1' });
    assert.equal(calls[1].init.body, file);
    putStatus = 413;
    await assert.rejects(customerApi.uploadPrescription({ mimeType: 'image/jpeg', file }));
    const before = calls.length;
    await assert.rejects(customerApi.uploadPrescription({ mimeType: 'image/jpeg' }), /file/i);
    assert.equal(calls.length, before, 'no empty prescription record is created');
  } finally {
    globalThis.fetch = original;
  }
});
