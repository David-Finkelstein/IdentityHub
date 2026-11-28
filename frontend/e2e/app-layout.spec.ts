import { test, expect, openAsUser, userWithJira, userWithoutJira } from './support/fixtures';

test.describe('AppLayout', () => {
  test('header nav, identity, and logout', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/');

    await expect(page.getByRole('link', { name: 'IdentityHub' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Integrations' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Docs' })).toBeVisible();
    await expect(page.getByText(userWithJira.email!)).toBeVisible();

    await page.getByRole('link', { name: 'Integrations' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Integrations' })).toBeVisible();

    await page.getByRole('button', { name: 'Logout' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('API Keys header link opens integrations section', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/');
    await page.getByRole('link', { name: 'API Keys' }).click();
    await expect(page).toHaveURL(/\/integrations#api-keys/);
    await expect(page.getByRole('heading', { name: 'REST API keys' })).toBeVisible();
  });
});

test.describe('JiraStatusPill', () => {
  test('shows disconnected link when Jira is not linked', async ({ page, mockApi }) => {
    await mockApi({ user: userWithoutJira });
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Jira not connected' })).toBeVisible();
  });

  test('shows connected pill and disconnect', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/');
    await expect(page.getByTestId('jira-connected-pill')).toContainText('demo.atlassian.net');
    await page.getByRole('button', { name: 'Disconnect' }).click();
    await expect(page.getByRole('link', { name: 'Jira not connected' })).toBeVisible();
  });
});