import { test, expect } from './support/fixtures';
import { userWithJira, userWithoutJira } from './support/mock-api';

test.describe('IntegrationsPage · IntegrationsCatalog', () => {
  test('directory reflects Jira and API key status', async ({ page, mockApi }) => {
    await mockApi({
      user: userWithJira,
      apiKeys: [
        {
          id: 'k1',
          name: 'CI scanner',
          keyPrefix: 'ihub_ab',
          lastUsedAt: null,
          expiresAt: null,
          createdAt: new Date().toISOString(),
        },
      ],
    });
    await page.goto('/integrations');

    await expect(page.getByRole('heading', { level: 1, name: 'Integrations' })).toBeVisible();
    const catalog = page.getByRole('navigation', { name: 'Available integrations' });
    await expect(catalog).toBeVisible();
    await expect(catalog.getByText('Connected')).toBeVisible();
    await expect(page.getByText('1 active key')).toBeVisible();

    await page.getByRole('link', { name: 'API keys', exact: true }).click();
    await expect(page.locator('#api-keys')).toBeInViewport();
  });

  test('catalog shows disconnected Jira', async ({ page, mockApi }) => {
    await mockApi({ user: userWithoutJira, apiKeys: [] });
    await page.goto('/integrations');
    await expect(
      page.getByRole('navigation', { name: 'Available integrations' }).getByText('Not connected'),
    ).toBeVisible();
    await expect(page.getByText('No keys')).toBeVisible();
    await expect(page.getByText('Coming soon')).toBeVisible();
  });
});

test.describe('JiraConnectForm', () => {
  test('connect flow in settings mode', async ({ page, mockApi }) => {
    await mockApi({ user: userWithoutJira });
    await page.goto('/integrations#jira');

    await expect(page.getByRole('heading', { name: 'Atlassian Jira' })).toBeVisible();
    await page.getByPlaceholder('https://your-domain.atlassian.net').fill('https://demo.atlassian.net');
    await page.getByPlaceholder('Atlassian email').fill('alice@demo.local');
    await page.getByPlaceholder('API token').fill('secret-token');
    await page.getByRole('button', { name: 'Connect Jira' }).click();

    await expect(page.locator('#jira').getByText('Connected').first()).toBeVisible();
    await expect(page.locator('#jira').getByText('demo.atlassian.net')).toBeVisible();
  });

  test('connected settings show update and disconnect', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/integrations#jira');
    await expect(page.locator('#jira').getByText('Connected').first()).toBeVisible();
    await page.getByRole('button', { name: 'Update credentials' }).click();
    await expect(page.getByPlaceholder('New API token')).toBeVisible();
  });
});

test.describe('ApiKeysManager', () => {
  test('create and list API keys', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira, apiKeys: [] });
    await page.goto('/integrations#api-keys');

    await expect(page.getByRole('heading', { name: 'REST API keys' })).toBeVisible();
    await expect(page.getByText('No API keys yet')).toBeVisible();

    await page.getByPlaceholder('Key name').fill('Playwright CI');
    await page.getByRole('button', { name: 'Create key' }).click();
    await expect(page.getByText('Copy your key now')).toBeVisible();
    await expect(page.getByText('Playwright CI')).toBeVisible();
  });
});

test.describe('Integrations roadmap section', () => {
  test('roadmap copy is visible', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/integrations#roadmap');
    await expect(page.getByRole('heading', { name: 'More integrations' })).toBeVisible();
    await expect(page.getByText('ServiceNow, Slack alerts')).toBeVisible();
  });
});