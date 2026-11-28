import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/server';
import { JiraConnectForm } from './JiraConnectForm';

describe('JiraConnectForm', () => {
  it('shows error when credential verification fails', async () => {
    const client = new QueryClient();
    client.setQueryData(['auth', 'me'], {
      id: '1',
      email: 'a@b.com',
      hasJiraIntegration: false,
    });
    server.use(
      http.get('http://localhost:3000/api/auth/me', () =>
        HttpResponse.json({
          id: '1',
          email: 'a@b.com',
          hasJiraIntegration: false,
        }),
      ),
      http.post('http://localhost:3000/api/jira/connect', () =>
        HttpResponse.json({ message: 'Invalid Jira credentials' }, { status: 401 }),
      ),
    );
    render(
      <QueryClientProvider client={client}>
        <JiraConnectForm mode="onboarding" />
      </QueryClientProvider>,
    );
    await userEvent.type(screen.getByPlaceholderText(/atlassian.net/i), 'https://x.atlassian.net');
    await userEvent.type(screen.getByPlaceholderText(/Atlassian email/i), 'a@b.com');
    await userEvent.type(screen.getByPlaceholderText(/API token/i), 'bad');
    await userEvent.click(screen.getByRole('button', { name: /Connect Jira/i }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/Invalid Jira credentials/i),
    );
  });
});