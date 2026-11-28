import { test, expect } from './support/fixtures';
import { userWithJira } from './support/mock-api';

test.describe('DocsPage', () => {
  test('shows API reference nav and public curl example', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/docs');

    await expect(page.getByRole('heading', { level: 1, name: 'Documentation' })).toBeVisible();
    await expect(page.getByText('Browser session API')).toBeVisible();
    await expect(page.getByText('POST /api/v1/tickets')).toBeVisible();
    await expect(page.getByText('X-API-Key')).toBeVisible();
  });
});

test.describe('TicketDetailPage · TicketComments', () => {
  test('detail view and posting a Jira comment', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/tickets/t1');

    await expect(page.getByRole('heading', { name: 'Stale SA' })).toBeVisible();
    await expect(page.getByText('Rotated credential still in blast radius.')).toBeVisible();

    await page.getByPlaceholder('Write a comment (synced to Jira)…').fill('Playwright E2E comment');
    await page.getByRole('button', { name: 'Post comment' }).click();
    await expect(page.getByText('Playwright E2E comment')).toBeVisible();
  });

  test('reachable from recent tickets table', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/');
    await page.getByRole('link', { name: /View in IdentityHub: Stale SA/i }).click();
    await expect(page).toHaveURL(/\/tickets\/t1/);
    await expect(page.getByRole('heading', { name: 'Stale SA' })).toBeVisible();
  });
});

test.describe('SearchableAssigneeSelect', () => {
  test('loads assignees on create ticket form', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/');
    await page.getByRole('combobox').click();
    await expect(page.getByRole('option', { name: /Alice Demo/i })).toBeVisible();
  });
});