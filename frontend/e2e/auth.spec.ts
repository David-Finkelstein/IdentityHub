import { test, expect } from './support/fixtures';
import { userWithJira, userWithoutJira } from './support/mock-api';

test.describe('LoginPage · AuthShell · LoginInfoPanel · FormField', () => {
  test('shows sign-in shell, demo panel, and validation', async ({ page, mockApi }) => {
    await mockApi({ user: null });
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByText('Access your NHI command surface')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Non-human identity findings/i }).first(),
    ).toBeVisible();
    await expect(page.getByText('Connect Jira').first()).toBeVisible();
    await expect(page.getByText('alice@demo.local').first()).toBeVisible();

    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText(/invalid email/i)).toBeVisible();

    await page.locator('input[autocomplete="email"]').fill('alice@demo.local');
    await page.locator('input[autocomplete="current-password"]').fill('bad-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toContainText('Invalid email or password');
  });

  test('successful login reaches dashboard', async ({ page, mockApi }) => {
    await mockApi({ user: null });
    await page.goto('/login');
    await page.locator('input[autocomplete="email"]').fill('alice@demo.local');
    await page.locator('input[autocomplete="current-password"]').fill('demo-password-123');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL('/');
    await expect(page.getByRole('heading', { name: 'NHI Findings Command' })).toBeVisible();
  });
});

test.describe('RegisterPage · AuthShell', () => {
  test('register form and navigation back to login', async ({ page, mockApi }) => {
    await mockApi({ user: null });
    await page.goto('/register');

    await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to login' })).toBeVisible();

    await page.locator('input[autocomplete="name"]').fill('E2E User');
    await page.locator('input[autocomplete="email"]').fill('new@demo.local');
    await page.locator('input[autocomplete="new-password"]').first().fill('Password1!');
    await page.locator('input[autocomplete="new-password"]').nth(1).fill('Password1!');
    await page.getByRole('button', { name: 'Register' }).click();
    await expect(page.getByRole('heading', { name: 'NHI Findings Command' })).toBeVisible();
  });

  test('validates password strength and confirmation', async ({ page, mockApi }) => {
    await mockApi({ user: null });
    await page.goto('/register');

    await page.locator('input[autocomplete="new-password"]').first().fill('weakpass');
    await page.locator('input[autocomplete="new-password"]').nth(1).fill('different1!');
    await page.getByRole('button', { name: 'Register' }).click();

    await expect(page.getByText(/uppercase, lowercase/i).first()).toBeVisible();
    await expect(page.getByText(/passwords do not match/i)).toBeVisible();
  });
});

test.describe('RequireAuth', () => {
  test('redirects anonymous users to login', async ({ page, mockApi }) => {
    await mockApi({ user: null });
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });

  test('shows session check when /me is slow', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.route('**/api/auth/me', async (route) => {
      await new Promise((r) => setTimeout(r, 400));
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(userWithJira),
      });
    });
    await page.goto('/');
    await expect(page.getByText('Checking session…')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'NHI Findings Command' })).toBeVisible({
      timeout: 10_000,
    });
  });
});