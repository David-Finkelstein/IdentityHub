import { test, expect } from './support/fixtures';
import { userWithJira } from './support/mock-api';

test.describe('ApiKeysDrawer', () => {
  test('opens drawer with manager and closes', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira, apiKeys: [] });
    await page.goto('/__e2e/api-keys-drawer');

    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'REST API keys' })).toBeVisible();

    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('button', { name: 'Open API keys drawer' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByPlaceholder('Key name').fill('Drawer key');
    await page.getByRole('button', { name: 'Create key' }).click();
    await expect(page.getByText('Drawer key')).toBeVisible();
  });
});