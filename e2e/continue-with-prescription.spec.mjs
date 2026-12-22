// After a prescription is uploaded the customer can carry on with the order, even when it could not be read automatically.
// Runs in demo mode, where the reader is never available; nothing is sent to production.
import { test, expect } from 'playwright/test';

test.use({ viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] } });

const PDF = { name: 'rx.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF') };

async function uploadPdf(page) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a PDF' }).click();
  await (await chooser).setFiles(PDF);
  await expect(page.getByText('We could not read it right now')).toBeVisible();
}
const next = (page) => page.getByRole('button', { name: 'Continue with prescription' });

test('empty cart: continues to the medicines, and the prescription is still attached in the cart', async ({ page }) => {
  await page.goto('/?demo=1');
  await page.getByRole('button', { name: /upload prescription/i }).first().click();
  await uploadPdf(page);
  await next(page).click();
  await page.getByRole('button', { name: /^Add .* to cart$/ }).first().click();
  await page.getByRole('tab', { name: /Cart/ }).click();
  await expect(page.getByText('Prescription PDF', { exact: true })).toBeVisible();
});

test('medicines already in the cart: continues to the cart with the prescription attached', async ({ page }) => {
  await page.goto('/?demo=1');
  await page.getByRole('button', { name: /^Add .* to cart$/ }).first().click();
  await page.getByRole('button', { name: /upload prescription/i }).first().click();
  await uploadPdf(page);
  await page.screenshot({ path: 'test-results/continue.png' });
  await next(page).click();
  await expect(page.getByText('Prescription PDF', { exact: true })).toBeVisible();
});
