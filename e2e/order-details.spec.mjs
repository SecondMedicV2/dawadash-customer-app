// Tapping an order opens all its details; it can be changed until it is packed / picked up, and the pharmacy can be reached.
// The API is mocked with Playwright routes; nothing is sent to production.
import { test, expect } from 'playwright/test';

test.use({ viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] } });

const user = { id: 'u1', email: 'x@test.local', fullName: 'Test Customer', role: 'CUSTOMER', phone: '9876543210', isVerified: true, isActive: true };
const HOME = { id: 'a1', label: 'Home', addressLine: 'E-511', locality: 'SEAWOODS', city: 'Navi Mumbai', pincode: '400706', latitude: 19.02, longitude: 73.01 };
const WORK = { ...HOME, id: 'a2', label: 'Work', addressLine: '7 Palm Beach Road' };
const line = (id, name, quantity, price) => ({ id, itemId: id, medicineName: name, quantity, packSize: '1X15', unitPricePaise: price, lineTotalPaise: price * quantity, isAvailable: true });

async function open(page, status, extra = {}) {
  const state = {
    patches: [], cancelled: 0,
    order: {
      id: 'o1', orderNumber: 'DD-SEAWOODS-261222-ABC123', status, storeId: 'SEAWOODS', fulfillmentMode: 'store_delivery', paymentMode: 'cash_on_delivery', paymentStatus: 'PENDING',
      createdAt: '2026-12-22T11:00:00.000Z', deliveryOtp: '4321', prescriptionRequired: true, prescriptionApproved: true, deliveryAddress: HOME,
      items: [line('l1', 'A TO Z TAB 1X15', 2, 19000), line('l2', 'COTTON 50GM', 1, 5000)], ...extra,
    },
  };
  const totals = (o) => {
    const goods = o.items.filter((i) => i.isAvailable).reduce((s, i) => s + i.lineTotalPaise, 0);
    const fee = goods < 10000 ? 2000 : 0;
    return { ...o, subtotalPaise: goods, gstPaise: 0, deliveryFeePaise: fee, totalPaise: goods + fee };
  };
  const detail = () => {
    const o = totals(state.order);
    const items = ['store_assigned', 'store_accepted', 'preparing'].includes(o.status);
    return {
      ...o, store: { id: 'SEAWOODS', pharmacyName: 'SEAWOODS STORE', phone: '8169877166' }, canChange: { items, address: items || o.status === 'rider_assigned' }, complaints: [], review: null,
      rider: ['rider_assigned', 'out_for_delivery'].includes(o.status) ? { fullName: 'Pritesh', phone: '9000000001' } : null,
      events: [{ fromStatus: null, toStatus: 'store_assigned', createdAt: o.createdAt }],
    };
  };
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
    if (pathname === '/v2/orders') return json({ orders: [totals(state.order)] });
    if (pathname === '/v2/orders/o1/cancel') { state.cancelled += 1; state.order.status = 'cancelled'; return json({ order: detail() }); }
    if (pathname === '/v2/orders/o1' && req.method() === 'PATCH') {
      const body = req.postDataJSON();
      state.patches.push(body);
      if (state.refuse) return json({ error: state.refuse, code: 'ORDER_LOCKED' }, 409);
      const next = structuredClone(state.order);
      for (const c of body.items || []) {
        const l = next.items.find((i) => i.id === c.orderItemId);
        Object.assign(l, c.quantity ? { quantity: c.quantity, lineTotalPaise: l.unitPricePaise * c.quantity } : { isAvailable: false, rejectionReason: 'Removed by customer' });
      }
      if (body.addressId) next.deliveryAddress = WORK;
      const change = { previousTotalPaise: totals(state.order).totalPaise, totalPaise: totals(next).totalPaise, deliveryFeePaise: totals(next).deliveryFeePaise, needsNewApproval: false, summary: [] };
      if (!body.preview) state.order = next;
      return json({ change, order: detail() });
    }
    if (pathname === '/v2/orders/o1') return json({ order: detail() });
    return json({ items: [], orders: [], notifications: [], stores: [], areas: [] });
  });
  await page.goto('/orders');
  await page.getByRole('button', { name: /Open order DD-SEAWOODS-261222-ABC123/ }).click();
  await expect(page.getByText('Order progress')).toBeVisible();
  return state;
}
const button = (page, name) => page.getByRole('button', { name, exact: true });

test('shows status, OTP, items, bill, address and ways to reach the pharmacy', async ({ page }) => {
  await open(page, 'store_accepted');
  for (const text of ['The pharmacy accepted your order', 'OTP 4321', 'A TO Z TAB 1X15', 'E-511, SEAWOODS, Navi Mumbai, 400706', 'Phone: 8169877166', 'Not paid yet', 'Prescription approved by the pharmacist', 'Items (2)']) {
    await expect(page.getByText(text).filter({ visible: true }).first(), text).toBeVisible();
  }
  await expect(page.getByText('₹430').filter({ visible: true }).first()).toBeVisible();
  await expect(button(page, 'Call pharmacy')).toBeVisible();
  await expect(button(page, 'WhatsApp')).toBeVisible();
  await page.screenshot({ path: 'test-results/details.png', fullPage: false });
});

test('changes a quantity and removes an item only after showing the new total', async ({ page }) => {
  const state = await open(page, 'store_accepted');
  await button(page, 'Change items').click();
  await page.getByLabel('Decrease quantity').first().click();
  await page.getByLabel('Decrease quantity').nth(1).click();
  await expect(page.getByText('Will be removed')).toBeVisible();
  await button(page, 'See new total').click();
  await expect(page.getByText('New total (was ₹430)')).toBeVisible();
  expect(state.patches).toEqual([{ items: [{ orderItemId: 'l1', quantity: 1 }, { orderItemId: 'l2', quantity: 0 }], preview: true }]);
  await page.screenshot({ path: 'test-results/change.png' });
  await button(page, 'Confirm change').click();
  await expect.poll(() => state.patches.length).toBe(2);
  expect(state.patches[1].expectedTotalPaise).toBe(19000);
  await expect(page.getByText('Removed by customer')).toBeAttached();
  await expect(page.getByText('Items (1)')).toBeAttached();
});

test('packed: the address can change and the order can be cancelled, the items cannot', async ({ page }) => {
  const state = await open(page, 'rider_assigned');
  await expect(button(page, 'Change items')).toHaveCount(0);
  await expect(button(page, 'Cancel order')).toBeVisible();
  await expect(button(page, 'Call rider')).toBeVisible();
  await button(page, 'Change address').click();
  await page.getByRole('radio', { name: /Work/ }).click();
  await button(page, 'Use this address').click();
  await expect(page.getByText('7 Palm Beach Road, SEAWOODS, Navi Mumbai, 400706').first()).toBeAttached();
  expect(state.patches).toEqual([{ addressId: 'a2' }]);
});

test('out for delivery: only cancelling is left, and the rider takes the medicines back', async ({ page }) => {
  await open(page, 'out_for_delivery');
  await button(page, 'Cancel order').click();
  await expect(page.getByText(/The rider will take the medicines back to the pharmacy/)).toBeVisible();
  for (const name of ['Change items', 'Change address']) await expect(button(page, name)).toHaveCount(0);
  await expect(button(page, 'Call pharmacy')).toBeVisible();
  await expect(button(page, 'Call rider')).toBeVisible();
});

test('if the store packs first, the refusal is shown and nothing is saved', async ({ page }) => {
  const state = await open(page, 'preparing');
  await button(page, 'Change items').click();
  await page.getByLabel('Increase quantity').first().click();
  state.refuse = 'This order is already packed and billed, so its items cannot be changed. Please call the pharmacy.';
  await button(page, 'See new total').click();
  await expect(page.getByText(state.refuse)).toBeVisible();
});

test('cancelling asks first', async ({ page }) => {
  const state = await open(page, 'store_assigned');
  await button(page, 'Cancel order').click();
  await button(page, 'Keep order').click();
  expect(state.cancelled).toBe(0);
  await button(page, 'Cancel order').click();
  await button(page, 'Yes, cancel it').click();
  await expect(page.getByText('This order was cancelled').first()).toBeAttached();
  expect(state.cancelled).toBe(1);
});

test('a delivered order offers a rating and no changes', async ({ page }) => {
  await open(page, 'delivered', { paymentStatus: 'COLLECTED' });
  await expect(page.getByText('Rate your order')).toBeAttached();
  await expect(page.getByText('OTP 4321')).toHaveCount(0);
  await expect(page.getByText('Change this order')).toHaveCount(0);
});

test('refreshing the page, at the address the live site has a folder for, shows the same order', async ({ page }) => {
  await open(page, 'store_accepted');
  await expect(page).toHaveURL(/\/order\?orderId=o1$/);
  await page.goto('/order/?orderId=o1');
  await expect(page.getByText('Order progress')).toBeVisible();
  await expect(page.getByText('OTP 4321').filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Main, back' }).click();
  await expect(page.getByText('Order progress')).toBeHidden();
  await expect(page.getByRole('tab', { name: 'Orders' }).filter({ visible: true }).first()).toBeVisible();
});
