import { test, expect } from 'playwright/test';

test.use({ viewport: { width: 375, height: 812 }, geolocation: { latitude: 26.86, longitude: 81.01 }, permissions: ['geolocation'] });

const saved = (page) => page.evaluate(() => Object.values(localStorage).map((v) => { try { return JSON.parse(v).addresses; } catch { return null; } }).find(Boolean));

test('one address always stays, a delete is confirmed, and an edit can move the location', async ({ page }) => {
  await page.route('**/photon.komoot.io/**', (r) => r.fulfill({ json: { features: [{ geometry: { coordinates: [81.0, 26.85] }, properties: { district: 'Gomti Nagar', city: 'Lucknow', postcode: '226010', countrycode: 'IN' } }] } }));
  await page.goto('/profile?demo=1');
  await expect(page.getByLabel('Edit Home')).toBeVisible();
  await expect(page.getByLabel('Delete Home')).toHaveCount(0);

  await page.getByRole('button', { name: '+ Add address' }).click();
  await page.getByLabel('Address label').fill('Office');
  await page.getByLabel('House and street').fill('5 Work Road');
  await page.getByLabel('Search location').fill('gomti');
  await page.getByLabel(/^Choose Gomti/).click();
  await page.getByRole('button', { name: 'Save address' }).click();
  await expect(page.getByLabel('Delete Office')).toBeVisible();

  await page.getByLabel('Edit Home').click();
  await page.getByRole('button', { name: 'Use my current location' }).click();
  await expect(page.getByText(/Your exact location/)).toBeVisible();
  await page.screenshot({ path: 'test-results/address-edit.png' });
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByLabel('Edit Home')).toBeVisible();
  expect((await saved(page)).find((a) => a.label === 'Home')).toMatchObject({ latitude: 26.86, longitude: 81.01, pincode: '226010', isDefault: true });

  // Another pin code without another location: the customer is asked first.
  await page.getByLabel('Edit Office').click();
  await page.getByLabel('Pin code').fill('226016');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Is it still the same place?')).toBeVisible();
  await page.getByRole('button', { name: 'Go back' }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  await page.getByLabel('Delete Home').click();
  await expect(page.getByText(/becomes your default address/)).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/address-delete.png' });
  await page.getByRole('button', { name: 'Keep' }).click();
  await expect(page.getByLabel('Edit Home')).toBeVisible();
  await page.getByLabel('Delete Home').click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByLabel('Edit Home')).toHaveCount(0);
  await expect(page.getByLabel('Delete Office')).toHaveCount(0);
  expect((await saved(page)).map((a) => [a.label, a.isDefault])).toEqual([['Office', true]]);
});

test('an address can be corrected from the cart', async ({ page }) => {
  await page.goto('/?demo=1');
  await page.getByRole('button', { name: /^Add/ }).first().click();
  await page.getByRole('tab', { name: /Cart/ }).click();
  await page.getByLabel('Edit Home').click();
  await page.getByLabel('House and street').fill('99 Corrected Road');
  await page.screenshot({ path: 'test-results/address-cart.png' });
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText(/99 Corrected Road/).first()).toBeVisible();
});
