import { test, expect } from './support/fixtures';
import { userWithJira } from './support/mock-api';

test.describe('DocsPage', () => {
  test('shows API reference nav and public curl example', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/docs');

    await expect(page.getByRole('heading', { level: 1, name: 'Documentation' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Browser session API' }).first()).toBeVisible();
    await expect(page.locator('#public-api')).toContainText('POST /api/v1/tickets');
    await expect(page.locator('#public-api')).toContainText('X-API-Key');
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
    await page.locator('#ticket-title-input').scrollIntoViewIfNeeded();
    await page.locator('#assignee-select-trigger').click();
    await expect(page.getByRole('option', { name: /Alice Demo/i })).toBeVisible();
  });
});