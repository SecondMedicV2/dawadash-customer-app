import { test, expect } from 'playwright/test';

test.use({ viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] } });

test('customer home opens care actions and returns to medicine search', async ({ page }) => {
  await page.goto('/?demo=1');
  await expect(page.getByText('Care, delivered')).toBeVisible();
  await page.getByRole('button', { name: 'Lab tests', exact: true }).click();
  await expect(page.getByText('Home collection', { exact: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Medicines' }).click();
  await page.getByRole('button', { name: 'My orders', exact: true }).click();
  await expect(page.getByText('My Orders', { exact: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Medicines' }).click();
  await page.getByRole('button', { name: 'Refills', exact: true }).click();
  await expect(page).toHaveURL(/refills/i);
});

test('search keeps results clear of the home banner', async ({ page }) => {
  await page.goto('/?demo=1');
  const search = page.getByPlaceholder('Search medicines, salts or brands');
  await search.fill('Dolo');
  await expect(page.getByText('Care, delivered')).toHaveCount(0);
  await search.fill('');
  await expect(page.getByText('Care, delivered')).toBeVisible();
});
