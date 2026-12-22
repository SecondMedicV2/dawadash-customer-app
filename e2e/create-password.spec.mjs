// Google sign-in, create a password, log out, sign in with the email and that password.
// Supabase and the API are mocked with Playwright routes; nothing is sent to production.
import { test, expect } from 'playwright/test';

test.use({ viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] } });

const EMAIL = 'x@test.local';
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600;
const JWT = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', email: EMAIL, exp })}.c2ln`;

/** Supabase stand-in: Google sign-in, password change and password sign-in for one account. */
async function mockSupabase(page) {
  const state = { password: null, refusal: null, metadata: {} };
  const user = () => ({ id: 'u1', aud: 'authenticated', role: 'authenticated', email: EMAIL, identities: [{ provider: 'google' }], app_metadata: { provider: 'google' }, user_metadata: state.metadata });
  await page.route(/supabase\.co/, (r) => {
    const req = r.request();
    const url = new URL(req.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    const json = (b, status = 200) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(b) });
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    if (url.pathname.endsWith('/authorize')) {
      const back = `${url.searchParams.get('redirect_to')}#access_token=${JWT}&refresh_token=r1&expires_in=3600&expires_at=${exp}&token_type=bearer`;
      return r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(back)})</script>` });
    }
    if (url.pathname.endsWith('/user') && req.method() === 'PUT') {
      if (state.refusal) return json({ code: state.refusal, error_code: state.refusal, msg: 'refused' }, 422);
      const body = req.postDataJSON();
      state.password = body.password;
      state.metadata = { ...state.metadata, ...body.data };
      return json(user());
    }
    if (url.pathname.endsWith('/user')) return json(user());
    if (url.pathname.endsWith('/token')) {
      const body = req.postDataJSON();
      if (url.searchParams.get('grant_type') === 'password' && (!state.password || body.email !== EMAIL || body.password !== state.password)) {
        return json({ code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
      }
      return json({ access_token: JWT, refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: exp, user: user() });
    }
    if (url.pathname.endsWith('/logout')) return r.fulfill({ status: 204, headers: cors });
    return r.abort();
  });
  return state;
}

const fill = async (page, password, repeat = password) => {
  await page.getByLabel('New password (at least 8 characters)').fill(password);
  await page.getByLabel('Type it again').fill(repeat);
  await page.getByRole('button', { name: 'Create password', exact: true }).last().click();
};

test('Google sign-in offers a password, then the email and password work', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  const supabase = await mockSupabase(page);
  await page.route(/dawadash-api\.secondmedic\.com/, (r) => {
    const { pathname } = new URL(r.request().url());
    const user = { id: 'u1', email: EMAIL, role: 'CUSTOMER', fullName: 'Test Person', phone: '9876543210' };
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify(pathname.endsWith('/auth/me') ? { user } : {}) });
  });
  await page.goto('/login');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await expect(page.getByText(`For ${EMAIL}`)).toBeVisible();
  await fill(page, 'test-pass-1', 'test-pass-2');
  await expect(page.getByText('The two passwords are not the same.')).toBeVisible();
  expect(supabase.password).toBeNull();

  await page.getByRole('button', { name: 'Not now' }).click();
  await page.goto('/profile');
  await expect(page.getByText('Login password')).toBeVisible();
  await expect(page.getByText('Not now')).toHaveCount(0);
  await page.getByRole('button', { name: 'Create password', exact: true }).click();
  await fill(page, 'test-pass-1');
  await expect(page.getByRole('button', { name: 'Change password' })).toBeVisible();
  expect(supabase.password).toBe('test-pass-1');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('test-pass-1');

  await page.evaluate(() => localStorage.clear());
  await page.goto('/login');
  await page.getByPlaceholder('you@example.com').fill(EMAIL);
  await page.getByPlaceholder('Minimum 6 characters').fill('test-pass-1');
  await page.getByRole('button', { name: 'Sign in with email' }).click();
  await page.goto('/profile');
  await expect(page.getByRole('button', { name: 'Change password' })).toBeVisible();
});
