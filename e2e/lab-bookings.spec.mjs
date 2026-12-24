// Booking lab tests at home, following the visit, paying the technician and opening the report.
// The API is mocked with Playwright routes; nothing is sent to production.
import { test, expect } from 'playwright/test';

test.use({ viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] } });

const user = { id: 'u1', email: 'x@test.local', fullName: 'Asha Verma', role: 'CUSTOMER', phone: '9876543210', isVerified: true, isActive: true };
const HOME = { id: 'a1', label: 'Home', addressLine: '12 Vikas Khand', locality: 'Gomti Nagar', city: 'Lucknow', pincode: '226010', latitude: 26.85, longitude: 81.0, isDefault: true };
const tomorrow7 = () => new Date(Math.floor((Date.now() + 5.5 * 3600000) / 86400000) * 86400000 + 86400000 + 1.5 * 3600000).toISOString();
const booking = (extra = {}) => ({
  id: 'b1', bookingNumber: 'LAB-00001', status: 'BOOKED', patient: { name: 'Asha Verma', age: 42, gender: 'FEMALE' }, phone: '+919876543210', addressLine: '12 Vikas Khand, Gomti Nagar, Lucknow', pincode: '226010',
  slotStart: tomorrow7(), items: [{ id: 'tc-f80', name: 'Complete Blood Count (CBC)', pricePaise: 33000, fasting: false }], totalPaise: 33000,
  technician: null, paymentMethod: null, closeReason: null, reportUploadedAt: null, createdAt: new Date().toISOString(), ...extra,
});
const RAVI = { name: 'Ravi Kumar', phone: '+919811111111' };

async function open(page, bookings = [], path = '/labs', { guest = false, before } = {}) {
  const state = { bookings, posts: [], refuse: null, down: false, opened: [] };
  await page.exposeFunction('sawOpen', (u) => { state.opened.push(u); });
  await page.addInitScript((u) => {
    if (u) localStorage.setItem('dawadash_customer_session_v1', JSON.stringify({ token: 't', user: u }));
    window.open = (url) => { window.sawOpen(String(url)); return null; };
  }, guest ? null : user);
  await page.route(/supabase\.co|google\.com/, (r) => r.abort());
  await page.route(/dawadash-api\.secondmedic\.com/, (r) => {
    const req = r.request();
    const { pathname } = new URL(req.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const json = (b, code = 200) => r.fulfill({ status: code, headers: cors, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (pathname === '/v2/auth/me') return json({ user });
    if (pathname === '/v2/customer/addresses') return json({ addresses: [HOME] });
    if (pathname === '/v2/orders') return json({ orders: [] });
    if (pathname === '/v2/lab/bookings/b1/report') return json({ url: 'https://files.test/report.pdf', expiresIn: 300, isPdf: true });
    if (pathname.startsWith('/v2/lab/bookings')) {
      if (state.down) return json({ error: 'Lab bookings are not available now.' }, 503);
      if (req.method() === 'GET') return json({ bookings: state.bookings });
      const body = req.postDataJSON();
      const action = pathname.split('/')[5] || 'book';
      state.posts.push([action, body]);
      if (state.refuse) return json(state.refuse, 409);
      if (action === 'book') state.bookings = [booking({ slotStart: body.slotStart, totalPaise: body.totalPaise })];
      else state.bookings = state.bookings.map((b) => ({ ...b, ...(action === 'cancel' ? { status: 'CANCELLED' } : { slotStart: body.slotStart, technician: null, status: 'ACCEPTED' }) }));
      return json({ booking: state.bookings[0] }, action === 'book' ? 201 : 200);
    }
    return json({});
  });
  await before?.(); // routes added last are asked first
  await page.goto(path);
  return state;
}
const button = (page, name) => page.getByRole('button', { name, exact: true });
const push = (page, type, data) => page.evaluate(([t, d]) => window.dispatchEvent(new CustomEvent(t, { detail: d })), [type, data]);
const search = async (page, text) => { await page.getByLabel('Search lab tests and packages').fill(text); };

test('several tests are booked in one visit', async ({ page }) => {
  const state = await open(page);
  await search(page, 'cbc');
  await button(page, 'Add Complete Blood Count (CBC)').click();
  await search(page, 'lipid profile');
  await button(page, 'Add Lipid Profile').first().click();
  await expect(page.getByText('2 selected')).toBeVisible();
  await page.screenshot({ path: 'test-results/c-select.png' });
  await button(page, 'Book selected tests').click();
  await expect(page.getByLabel('Full address')).toHaveValue('12 Vikas Khand, Gomti Nagar, Lucknow');
  await button(page, 'Confirm booking').click();
  await expect(page.getByRole('alert')).toHaveText('Enter the patient’s age in years.');
  await page.getByLabel('Age in years').fill('42');
  await page.getByRole('radio', { name: 'Female', exact: true }).click();
  await page.getByRole('radio', { name: 'Tomorrow' }).click();
  await page.getByRole('radio', { name: '7 AM–8 AM' }).click();
  await page.screenshot({ path: 'test-results/c-form.png' });

  state.refuse = { error: 'Lab visits are only in Lucknow for now.', code: 'AREA_NOT_SERVED' };
  await button(page, 'Confirm booking').click();
  await expect(page.getByRole('alert')).toHaveText('Lab visits are only in Lucknow for now.');
  state.refuse = null;
  await button(page, 'Confirm booking').click();
  await expect(page.getByText(/LAB-00001 is booked/)).toBeVisible();

  const [first, second] = state.posts.map(([, body]) => body);
  expect(second.requestId).toBe(first.requestId);
  expect(second.requestId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(second.itemIds.length).toBe(2);
  expect(second.itemIds[0]).toBe('tc-f80');
  expect(Number.isInteger(second.totalPaise)).toBe(true);
  expect(second).toMatchObject({ location: null, patient: { name: 'Asha Verma', age: 42, gender: 'FEMALE' }, phone: '9876543210', pincode: '226010', slotStart: tomorrow7() });
});

test('the visit is followed to payment and report', async ({ page }) => {
  const state = await open(page, [booking()]);
  await page.getByRole('tab', { name: 'My bookings' }).click();
  await expect(page.getByText('Waiting for confirmation')).toBeVisible();

  state.bookings = [booking({ status: 'ASSIGNED', technician: RAVI })];
  await push(page, 'dawadash:push', { eventType: 'LAB_TECHNICIAN_ASSIGNED', labBookingId: 'b1' });
  await expect(page.getByText('Technician · +919811111111')).toBeVisible();
  await page.screenshot({ path: 'test-results/c-track.png' });
  await expect(button(page, 'Call technician')).toBeVisible();

  state.bookings = [booking({ status: 'ON_THE_WAY', technician: RAVI })];
  await push(page, 'dawadash:push', { eventType: 'LAB_ON_THE_WAY', labBookingId: 'b1' });
  await expect(page.getByLabel('Technician on the way: done')).toBeVisible();
  await expect(button(page, 'Change time')).toHaveCount(0);

  state.bookings = [booking({ status: 'COLLECTED', technician: RAVI })];
  await push(page, 'dawadash:push', { eventType: 'LAB_PAYMENT_DUE', labBookingId: 'b1' });
  await expect(page.getByText('Please pay Ravi Kumar')).toBeVisible();
  await page.screenshot({ path: 'test-results/c-pay.png' });
  await button(page, 'OK').click();
  await expect(page.getByText('Please pay Ravi Kumar')).toHaveCount(0);
  await expect(page.getByText('Payment due')).toBeVisible();

  state.bookings = [booking({ status: 'PAID', technician: RAVI, paymentMethod: 'UPI', reportUploadedAt: new Date().toISOString() })];
  await push(page, 'dawadash:push', { eventType: 'LAB_REPORT_READY', labBookingId: 'b1' });
  await expect(page.getByText('Paid by Google Pay / UPI')).toBeVisible();
  await page.screenshot({ path: 'test-results/c-report.png' });
  await button(page, 'Open report').click();
  await expect.poll(() => state.opened.at(-1)).toBe('https://files.test/report.pdf');
});

test('the payment pop-up shows on any page and goes away once paid', async ({ page }) => {
  const state = await open(page, [booking({ status: 'COLLECTED', technician: RAVI })], '/');
  await expect(page.getByText('Please pay Ravi Kumar')).toBeVisible();
  state.bookings = [booking({ status: 'PAID', technician: RAVI, paymentMethod: 'CASH' })];
  await push(page, 'dawadash:push', { eventType: 'LAB_PAID', labBookingId: 'b1' });
  await expect(page.getByText('Please pay Ravi Kumar')).toHaveCount(0);
});

test('a tapped lab notification opens the bookings, where time can be changed and the visit cancelled', async ({ page }) => {
  const state = await open(page, [booking({ status: 'ASSIGNED', technician: RAVI })], '/');
  await expect(page.getByRole('tab', { name: 'Lab Tests' }).first()).toBeVisible();
  await push(page, 'dawadash:push-open', { eventType: 'LAB_ACCEPTED', labBookingId: 'b1', notificationId: 'n1' });
  await expect(page.getByText('My bookings and reports')).toBeVisible();
  await button(page, 'Change time').click();
  await expect(page.getByText(/confirm a technician again/)).toBeVisible();
  await page.getByRole('radio', { name: 'Tomorrow' }).click();
  await page.getByRole('radio', { name: '9 AM–10 AM' }).click();
  await button(page, 'Save new time').click();
  await expect(page.getByText(/9 AM–10 AM · Asha/)).toBeVisible();
  await button(page, 'Cancel booking LAB-00001').click();
  await button(page, 'Cancel booking').click();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  expect(state.posts.map(([a]) => a)).toEqual(['reschedule', 'cancel']);
});

test('a guest is asked to sign in before booking', async ({ page }) => {
  await open(page, [], '/labs', { guest: true });
  await search(page, 'cbc');
  await button(page, 'Add Complete Blood Count (CBC)').click();
  await button(page, 'Book selected tests').click();
  await expect(page.getByText('Log in to book a lab test or checkup package.')).toBeVisible();
});

test('a failed load says so and can be tried again', async ({ page }) => {
  const state = await open(page, [booking()], '/orders');
  await expect(page.getByRole('tab', { name: 'Lab Tests' }).first()).toBeVisible();
  state.down = true;
  await page.goto('/labs');
  await page.getByRole('tab', { name: 'My bookings' }).click();
  await expect(page.getByText('Lab bookings are not available now.')).toBeVisible();
  state.down = false;
  await button(page, 'Try again').click();
  await expect(page.getByText('LAB-00001')).toBeVisible();
});

test('the payment pop-up also shows when the app opens with an expired saved sign-in', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sb-placeholder-auth-token', JSON.stringify({
    access_token: 'fresh', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1', email: 'x@test.local' },
  })));
  const refused = [];
  const state = await open(page, [booking({ status: 'COLLECTED', technician: RAVI })], '/', {
    before: () => page.route(/dawadash-api\.secondmedic\.com\/v2\/lab/, (r) => {
      if (r.request().method() === 'OPTIONS' || r.request().headers().authorization === 'Bearer fresh') return r.fallback();
      refused.push(r.request().url());
      return r.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"error":"Invalid or expired authentication token."}' });
    }),
  });
  await expect(page.getByText('Please pay Ravi Kumar')).toBeVisible();
  expect(refused).toEqual([]);
  expect(state.posts).toEqual([]);
});

test.describe('GPS location', () => {
  const start = async (page, at, tap = true) => {
    await page.context().grantPermissions(['geolocation']);
    await page.context().setGeolocation({ latitude: at[0], longitude: at[1] });
    await page.route(/photon/, (r) => r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({
      features: [{ geometry: { coordinates: [at[1], at[0]] }, properties: { name: 'Hazratganj', district: 'Hazratganj', city: 'Lucknow', postcode: '226001', countrycode: 'IN' } }],
    }) }));
    const state = await open(page);
    await search(page, 'cbc');
    await button(page, 'Add Complete Blood Count (CBC)').click();
    await button(page, 'Book selected tests').click();
    if (tap) await button(page, 'Use my GPS location').click();
    return state;
  };

  test('in Lucknow the exact spot goes with the booking', async ({ page }) => {
    const state = await start(page, [26.8505, 80.9462]);
    await expect(page.getByText(/GPS location added: Hazratganj/)).toBeVisible();
    await expect(page.getByLabel('PIN code')).toHaveValue('226001');
    await expect(page.getByLabel('Full address')).toHaveValue(''); // the saved home address is another place
    await page.screenshot({ path: 'test-results/c-gps.png' });
    await page.getByLabel('Full address').fill('Flat 4, 9 MG Marg');
    await page.getByLabel('Age in years').fill('42');
    await page.getByRole('radio', { name: 'Female', exact: true }).click();
    await page.getByRole('radio', { name: 'Tomorrow' }).click();
    await page.getByRole('radio', { name: '7 AM–8 AM' }).click();
    await button(page, 'Confirm booking').click();
    await expect(page.getByText(/LAB-00001 is booked/)).toBeVisible();
    expect(state.posts[0][1]).toMatchObject({ location: { lat: 26.8505, lng: 80.9462 }, pincode: '226001', addressLine: 'Flat 4, 9 MG Marg' });
  });

  test('at the saved address it is added by itself, and the address stays', async ({ page }) => {
    await start(page, [26.8512, 81.0021], false);
    await expect(page.getByText(/GPS location added: Hazratganj/)).toBeVisible();
    await expect(page.getByLabel('Full address')).toHaveValue('12 Vikas Khand, Gomti Nagar, Lucknow');
  });

  test('away from the saved address it is offered, not added', async ({ page }) => {
    await start(page, [26.8505, 80.9462], false);
    await expect(button(page, 'Use my GPS location')).toBeEnabled();
    await expect(page.getByText(/GPS location added/)).toHaveCount(0);
  });

  test('outside Lucknow it is not used, and the address stays', async ({ page }) => {
    await start(page, [19.02, 73.01]);
    await expect(page.getByText(/You are outside Lucknow now/)).toBeVisible();
    await expect(page.getByLabel('Full address')).toHaveValue('12 Vikas Khand, Gomti Nagar, Lucknow');
  });
});
