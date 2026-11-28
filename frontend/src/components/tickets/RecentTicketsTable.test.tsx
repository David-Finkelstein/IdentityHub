import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/server';
import { RecentTicketsTable } from './RecentTicketsTable';

function renderTable(projectKey = 'SEC') {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RecentTicketsTable projectKey={projectKey} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('RecentTicketsTable', () => {
  it('shows skeleton rows while loading without centered spinner', async () => {
    renderTable();
    expect(screen.getAllByTestId('skeleton-row').length).toBeGreaterThan(0);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Stale SA')).toBeInTheDocument());
  });

  it('shows empty state CTA', async () => {
    server.use(
      http.get('http://localhost:3000/api/tickets', () =>
        HttpResponse.json({ items: [], total: 0, page: 1, limit: 10 }),
      ),
    );
    renderTable();
    await waitFor(() =>
      expect(screen.getByText(/No tickets yet for this project/i)).toBeInTheDocument(),
    );
    const titleInput = document.createElement('input');
    titleInput.id = 'ticket-title-input';
    document.body.appendChild(titleInput);
    await userEvent.click(screen.getByRole('button', { name: /Create your first finding/i }));
    expect(document.activeElement).toBe(titleInput);
  });

  it('keeps rows visible when the API marks Jira data as stale', async () => {
    renderTable();
    await waitFor(() => expect(screen.getByText('Stale SA')).toBeInTheDocument());
    server.use(
      http.get('http://localhost:3000/api/tickets', () =>
        HttpResponse.json({
          items: [
            {
              id: 't1',
              title: 'Stale SA',
              severity: 'HIGH',
              status: 'To Do',
              jiraUrl: 'https://jira.example/browse/SEC-1',
              createdAt: new Date().toISOString(),
            },
          ],
          total: 27,
          page: 1,
          limit: 10,
          jiraStale: true,
        }),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: /Refresh/i }));
    await waitFor(() =>
      expect(screen.getByText(/cached ticket data/i)).toBeInTheDocument(),
    );
    expect(screen.getByText('Stale SA')).toBeInTheDocument();
  });

  it('links View action to the in-app detail page', async () => {
    renderTable();
    await waitFor(() => {
      const link = screen.getByRole('link', { name: /View in IdentityHub: Stale SA/i });
      expect(link).toHaveAttribute('href', '/tickets/t1');
    });
  });

  it('links each row to the Jira issue in a new tab', async () => {
    renderTable();
    await waitFor(() => {
      const jiraLink = screen.getByRole('link', { name: /Open in Jira: Stale SA/i });
      expect(jiraLink).toHaveAttribute('href', 'https://jira.example/browse/SEC-1');
      expect(jiraLink).toHaveAttribute('target', '_blank');
      expect(jiraLink).toHaveAttribute('rel', 'noopener noreferrer');
    });
  });
});