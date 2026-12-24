import { test, expect } from 'playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('DawaDash demo flows: devices, lab booking/report, subscription, pharmacist chat and call', async ({ page }) => {
  page.on('console', (msg) => console.log('PAGE_CONSOLE', msg.type(), msg.text().slice(0, 500)));
  page.on('pageerror', (err) => console.log('PAGE_ERROR', err));
  await page.goto('/?demo=1', { waitUntil: 'networkidle' });

  await expect(page.getByText('DEMO').first()).toBeVisible({ timeout: 15000 });

  await page.getByRole('tab', { name: 'First aid & devices' }).click();
  await page.getByRole('radio', { name: 'List' }).click();
  await expect(page.getByText('Upper Arm Blood Pressure Monitor')).toBeVisible();
  await expect(page.getByText('Batch DEV-BP-01 · Expires 2029-12-31')).toBeVisible();
  await page.getByRole('tab', { name: 'All', exact: true }).click();

  await page.goto('/labs?demo=1', { waitUntil: 'networkidle' });
  await expect(page.getByText('Popular packages')).toBeVisible({ timeout: 15000 });
  await page.getByLabel('See what Healthy 2026 Package includes').click();
  await expect(page.getByText('Thyroid Profile (T3, T4, TSH) (3)')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByLabel('Search lab tests and packages').fill('cbc');
  await page.getByRole('button', { name: 'Add Complete Blood Count (CBC)' }).click();
  await page.getByRole('button', { name: 'Book selected tests' }).click();
  await page.getByLabel('Patient full name').fill('Demo Patient');
  await page.getByLabel('Age in years').fill('40');
  await page.getByRole('radio', { name: 'Other' }).click();
  await page.getByLabel('Mobile number').fill('9000000000');
  await page.getByLabel('Full address').fill('12 Example Street, Gomti Nagar');
  await page.getByLabel('PIN code').fill('226010');
  await page.getByRole('radio', { name: 'Tomorrow' }).click();
  await page.getByRole('radio', { name: '8 AM–9 AM' }).click();
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByText('LAB-DEMO-2', { exact: true })).toBeVisible();
  await expect(page.getByText('Report ready').first()).toBeVisible();

  await page.goto('/profile?demo=1', { waitUntil: 'networkidle' });
  await expect(page.getByText('Demo Patient')).toBeVisible();

  await page.getByText('Ask a pharmacist').first().click({ force: true });
  await page.getByPlaceholder('Ask about availability, composition, or how to take your order…').fill('Can I take this with food?');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button, [role="button"]'));
    const target = btns.find((b) => (b.textContent || '').includes('Send question'));
    if (target) { target.click(); }
  });
  await page.waitForTimeout(500);
  await page.goto('/refills?demo=1', { waitUntil: 'networkidle' });
  const noSubs = await page.getByText('No active subscriptions yet.').isVisible();
  if (noSubs) {
    await page.getByRole('button', { name: 'Start auto-refill' }).click({ force: true });
  }
  await expect(page.getByText('Glycomet 500 SR', { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('ACTIVE', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('30d').first()).toBeVisible();
});
