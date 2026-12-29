// The rider could not hand over the order: the customer is told why and answers. The order is not cancelled.
// The API is mocked with Playwright routes; nothing is sent to production.
import { test, expect } from 'playwright/test';

test.use({ viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] }, geolocation: { latitude: 19.0211, longitude: 73.0199 }, permissions: ['geolocation'] });

const user = { id: 'u1', email: 'x@test.local', fullName: 'Test Customer', role: 'CUSTOMER', phone: '9876543210', isVerified: true, isActive: true };
const HOME = { id: 'a1', label: 'Home', addressLine: 'E-511', locality: 'SEAWOODS', city: 'Navi Mumbai', pincode: '400706', latitude: 19.02, longitude: 73.01 };
const WORK = { ...HOME, id: 'a2', label: 'Work', addressLine: '7 Palm Beach Road' };

async function open(page, extra = {}) {
  const at = Date.now();
  const state = { answers: [], order: {
    id: 'o1', orderNumber: 'DD-SEAWOODS-261229-STUCK1', status: 'out_for_delivery', storeId: 'SEAWOODS', fulfillmentMode: 'store_delivery', paymentMode: 'cash_on_delivery', paymentStatus: 'PENDING',
    createdAt: new Date(at).toISOString(), deliveryOtp: '4321', deliveryAddress: HOME, subtotalPaise: 19000, totalPaise: 19000, deliveryFeePaise: 0, gstPaise: 0,
    items: [{ id: 'l1', itemId: 'l1', medicineName: 'A TO Z TAB 1X15', quantity: 1, unitPricePaise: 19000, lineTotalPaise: 19000, isAvailable: true }],
    store: { id: 'SEAWOODS', pharmacyName: 'SEAWOODS STORE', phone: '8169877166' }, canChange: { items: false, address: false }, complaints: [], review: null, events: [],
    rider: { fullName: 'Pritesh', phone: '9000000001' },
    doorProblem: { code: 'unreachable', text: 'Your rider is at your address but could not reach you.', at: new Date(at).toISOString(), returnAllowedAt: new Date(at + 900_000).toISOString(), answer: null },
    ...extra,
  } };
  await page.addInitScript((u) => localStorage.setItem('dawadash_customer_session_v1', JSON.stringify({ token: 't', user: u })), user);
  await page.route(/supabase\.co|google\.com/, (r) => r.abort());
  await page.route(/dawadash-api\.secondmedic\.com/, (r) => {
    const req = r.request();
    const { pathname } = new URL(req.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const json = (b, code = 200) => r.fulfill({ status: code, headers: cors, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (pathname === '/v2/auth/me') return json({ user });
    if (pathname === '/v2/customer/addresses') return json({ addresses: [HOME, WORK] });
    if (pathname === '/v2/orders') return json({ orders: [state.order] });
    if (pathname === '/v2/orders/o1/delivery-answer') {
      const body = req.postDataJSON();
      state.answers.push(body);
      if (state.refuse) return json({ error: state.refuse, code: 'OUT_OF_SERVICE_AREA' }, 409);
      state.order = { ...state.order, doorProblem: { ...state.order.doorProblem, answer: { text: body.note || 'I am at the address', at: new Date().toISOString() } } };
      return json({ order: state.order });
    }
    if (pathname === '/v2/orders/o1') return json({ order: state.order });
    return json({ items: [], orders: [], notifications: [], stores: [], areas: [] });
  });
  await page.goto('/');
  return state;
}
const button = (page, name) => page.getByRole('button', { name, exact: true });

test('the customer is told why, the order is not cancelled, and sends the current location', async ({ page }) => {
  const state = await open(page);
  await page.getByText('Your rider needs you. Tap to answer.').filter({ visible: true }).first().click();
  await expect(page.getByText('Your rider is at your address but could not reach you.')).toBeVisible();
  await expect(page.getByText(/Your order is not cancelled/)).toBeVisible();
  await expect(button(page, 'Call the rider')).toBeVisible();
  await page.screenshot({ path: 'test-results/stuck.png' });
  await page.getByLabel('Note for the rider').fill('Gate 2');
  await button(page, 'Send my current location').click();
  await expect.poll(() => state.answers).toEqual([{ latitude: 19.0211, longitude: 73.0199, note: 'Gate 2' }]);
  await expect(page.getByText(/You sent: Gate 2/)).toBeVisible();
  await expect(page.getByText('Your rider needs you. Tap to answer.')).toHaveCount(0);
});

test('another saved address can be sent; a refusal is shown and can be tried again', async ({ page }) => {
  const state = await open(page);
  await page.getByText('Your rider needs you. Tap to answer.').filter({ visible: true }).first().click();
  state.refuse = 'This address is outside the delivery area.';
  await button(page, 'I am at the address').click();
  await expect(page.getByText('This address is outside the delivery area.')).toBeVisible();
  state.refuse = null;
  await button(page, 'Another address').click();
  await page.getByRole('radio', { name: /Work/ }).click();
  await button(page, 'Use this address').click();
  await expect.poll(() => state.answers.at(-1)?.addressId).toBe('a2');
  await expect(page.getByText('The rider has your answer')).toBeVisible();
});

test('the store brings it itself: said so, without a rider', async ({ page }) => {
  await open(page, { doorProblem: null, rider: null, storeDelivers: true });
  await page.goto('/orders');
  await page.getByRole('button', { name: /Open order DD-SEAWOODS-261229-STUCK1/ }).click();
  await expect(page.getByText(/pharmacy (itself )?(is|brings|delivers)/i).filter({ visible: true }).first()).toBeVisible();
  await expect(button(page, 'Call rider')).toHaveCount(0);
});
