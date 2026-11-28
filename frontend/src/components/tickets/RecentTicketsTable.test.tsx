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

  it('keeps rows visible with stale banner on 502 refresh', async () => {
    renderTable();
    await waitFor(() => expect(screen.getByText('Stale SA')).toBeInTheDocument());
    server.use(
      http.get('http://localhost:3000/api/tickets', () =>
        HttpResponse.json({ message: 'fail', reason: 'timeout' }, { status: 502 }),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: /Refresh/i }));
    await waitFor(() =>
      expect(screen.getByText(/Stale · Failed to refresh from Jira/i)).toBeInTheDocument(),
    );
    expect(screen.getByText('Stale SA')).toBeInTheDocument();
  });

  it('links ticket title to the detail page', async () => {
    renderTable();
    await waitFor(() => {
      const link = screen.getByRole('link', { name: 'Stale SA' });
      expect(link).toHaveAttribute('href', '/tickets/t1');
    });
  });
});