import { test, expect } from './support/fixtures';
import { userWithJira, userWithoutJira } from './support/mock-api';

async function waitForTicketList(page: import('@playwright/test').Page) {
  await page.waitForResponse(
    (res) => res.url().includes('/api/tickets') && res.status() === 200,
    { timeout: 25_000 },
  );
}

test.describe('DashboardPage', () => {
  test('renders operations header', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'NHI Findings Command' })).toBeVisible();
    await expect(page.getByText('Operations')).toBeVisible();
  });
});

test.describe('JiraConnectBanner', () => {
  test('prompts setup when Jira is missing', async ({ page, mockApi }) => {
    await mockApi({ user: userWithoutJira });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Jira not connected' })).toBeVisible();
    await page.getByRole('link', { name: 'Set up integration' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Integrations' })).toBeVisible();
  });

  test('hidden when Jira is connected', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Jira not connected' })).toHaveCount(0);
  });
});

test.describe('CreateTicketForm · FormField · SeverityPicker', () => {
  test('creates a ticket when Jira is connected', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Create NHI finding' })).toBeVisible();
    await page.locator('#ticket-title-input').fill('E2E stale service account');
    await page
      .getByPlaceholder('What was observed, blast radius, and recommended remediation…')
      .fill('Found during pipeline scan.');
    await page.locator('[role="radiogroup"][aria-label="Severity"]').getByText('High').click();
    await page.getByRole('button', { name: 'Create ticket' }).click();
    await expect(page.getByText('Ticket created.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open in Jira', exact: true }).first()).toBeVisible();
  });

  test('gates form when Jira is disconnected', async ({ page, mockApi }) => {
    await mockApi({ user: userWithoutJira });
    await page.goto('/');
    await expect(page.getByText('Connect Jira first.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create ticket' })).toBeDisabled();
  });
});

test.describe('RecentTicketsTable · SeverityBadge', () => {
  test('lists tickets with severity and paging', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira, ticketTotal: 27 });
    await page.goto('/');
    await waitForTicketList(page);

    await expect(page.getByRole('heading', { name: /Recent tickets/ })).toBeVisible();
    await expect(page.getByText('Stale SA')).toBeVisible();
    await expect(page.getByRole('link', { name: /View in IdentityHub: Stale SA/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open in Jira: Stale SA/i })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'High' })).toBeVisible();
    await expect(page.getByText(/Rows 1–10 of 27/)).toBeVisible();

    await page.getByRole('button', { name: 'Severity' }).click();
    await page.getByRole('button', { name: 'Refresh' }).click();
  });

  test('shows stale banner when Jira sync is behind', async ({ page, mockApi }) => {
    await mockApi({ user: userWithJira, ticketsJiraStale: true });
    await page.goto('/');
    await waitForTicketList(page);
    await expect(page.getByRole('link', { name: /Open in Jira: Stale SA/i })).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('cached ticket data');
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  });
});