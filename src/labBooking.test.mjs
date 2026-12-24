import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingBadge, bookingProblem, bookingSteps, canChangeBooking, isNearLucknow, isOpenBooking, slotText, visitDays } from './labBooking.mjs';

test('visits are offered hourly from 6 AM to 8 PM Indian time, from two hours ahead for a week', () => {
  const days = visitDays(Date.parse('2026-12-24T03:10:00Z')); // 8:40 AM in India
  assert.equal(days.length, 8);
  assert.deepEqual([days[0].label, days[0].slots[0]], ['Today', { iso: '2026-12-24T05:30:00.000Z', label: '11 AM–12 PM' }]);
  assert.deepEqual([days[1].label, days[1].slots.length, days[1].slots[0].label, days[1].slots.at(-1).label], ['Tomorrow', 14, '6 AM–7 AM', '7 PM–8 PM']);
  assert.equal(visitDays(Date.parse('2026-12-24T12:00:00Z'))[0].label, 'Tomorrow'); // 5:30 PM: nothing left today
  assert.equal(slotText('2026-12-25T01:30:00Z').replace(/\s/g, ' '), 'Fri, 25 Dec, 7 AM–8 AM');
});

test('only a spot in or around Lucknow is taken as the visit location', () => {
  assert.ok(isNearLucknow({ lat: 26.85, lng: 81.0 }));
  assert.ok(!isNearLucknow({ lat: 19.02, lng: 73.01 })); // Navi Mumbai
  assert.ok(!isNearLucknow({ lat: 26.45, lng: 80.33 })); // Kanpur
});

test('the form says what is missing', () => {
  const ok = { name: 'Asha Verma', age: '42', gender: 'FEMALE', phone: '9800000001', addressLine: '12 Vikas Khand', pincode: '226010', slotStart: '2026-12-25T01:30:00Z' };
  assert.equal(bookingProblem(ok), null);
  for (const [field, value] of Object.entries({ name: 'A', age: '130', gender: '', phone: '1234567890', addressLine: 'x', pincode: '22', slotStart: null })) {
    assert.ok(bookingProblem({ ...ok, [field]: value }), field);
  }
});

test('steps, badge and allowed changes follow the status', () => {
  const at = (status, reportUploadedAt = null) => ({ status, reportUploadedAt });
  const done = (b) => bookingSteps(b).filter((s) => s.done).length;
  assert.deepEqual(['BOOKED', 'ACCEPTED', 'ASSIGNED', 'ON_THE_WAY', 'COLLECTED', 'PAID', 'CANCELLED'].map((s) => done(at(s))), [0, 1, 2, 3, 4, 5, 0]);
  assert.equal(done(at('PAID', 'x')), 6);
  assert.deepEqual([canChangeBooking(at('ASSIGNED')), canChangeBooking(at('ON_THE_WAY'))], [true, false]);
  assert.deepEqual([isOpenBooking(at('PAID')), isOpenBooking(at('PAID', 'x')), isOpenBooking(at('DECLINED'))], [true, false, false]);
  assert.equal(bookingBadge(at('COLLECTED')).text, 'Payment due');
});
