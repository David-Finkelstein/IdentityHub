import type { Page, Route } from '@playwright/test';
import type { MeResponse, PaginatedTickets, Ticket } from '../../src/api/client';

const apiOrigin = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:3000';
const apiBase = `${apiOrigin}/api`;

const defaultTickets: Ticket[] = [
  {
    id: 't1',
    title: 'Stale SA',
    severity: 'HIGH',
    status: 'To Do',
    jiraUrl: 'https://jira.example/browse/SEC-1',
    createdAt: new Date().toISOString(),
  },
];

export type MockApiOptions = {
  user?: MeResponse | null;
  tickets?: Ticket[];
  ticketTotal?: number;
  ticketsFail502?: boolean;
  /** Return `jiraStale: true` on every ticket list response. */
  ticketsJiraStale?: boolean;
  apiKeys?: {
    id: string;
    name: string;
    keyPrefix: string;
    lastUsedAt: string | null;
    expiresAt: string | null;
    createdAt: string;
  }[];
};

export const userWithJira: MeResponse = {
  id: 'u1',
  email: 'alice@demo.local',
  name: 'Alice Demo',
  hasJiraIntegration: true,
  jiraSiteUrl: 'https://demo.atlassian.net',
  jiraEmail: 'alice@demo.local',
};

export const userWithoutJira: MeResponse = {
  id: 'u2',
  email: 'bob@demo.local',
  name: 'Bob Demo',
  hasJiraIntegration: false,
};

export async function installApiMocks(page: Page, options: MockApiOptions = {}) {
  let sessionUser: MeResponse | null =
    options.user === undefined ? userWithJira : options.user;
  const tickets = options.tickets ?? defaultTickets;
  const ticketTotal = options.ticketTotal ?? 27;
  const apiKeys = [...(options.apiKeys ?? [])];
  const ticketsFail502 = options.ticketsFail502 ?? false;
  const ticketsJiraStale = options.ticketsJiraStale ?? false;
  let ticketsLoadedOnce = false;
  const commentsByTicket = new Map<
    string,
    { id: string; body: string; authorDisplayName: string; created: string; updated: string }[]
  >();

  await page.route(/\/api(\/|$)/, async (route: Route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.startsWith('/api')) {
      await route.continue();
      return;
    }
    const path = url.pathname.replace(/^\/api/, '') || '/';
    const method = route.request().method();

    const json = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });

    if (path === '/auth/me' && method === 'GET') {
      if (!sessionUser) return json({ message: 'Unauthorized' }, 401);
      return json(sessionUser);
    }

    if (path === '/auth/login' && method === 'POST') {
      const body = route.request().postDataJSON() as { email: string; password: string };
      if (body.password === 'bad-password') {
        return json({ message: 'Invalid credentials' }, 401);
      }
      sessionUser = {
        ...userWithoutJira,
        email: body.email,
      };
      return json(sessionUser);
    }

    if (path === '/auth/register' && method === 'POST') {
      const body = route.request().postDataJSON() as {
        email: string;
        name?: string;
      };
      sessionUser = {
        ...userWithoutJira,
        email: body.email,
        name: body.name ?? null,
      };
      return json(sessionUser);
    }

    if (path === '/auth/logout' && method === 'POST') {
      sessionUser = null;
      return json({ ok: true });
    }

    if (path === '/tickets' && method === 'GET') {
      if (ticketsFail502 && ticketsLoadedOnce) {
        return json({ message: 'Failed to refresh', reason: 'upstream down' }, 502);
      }
      ticketsLoadedOnce = true;
      const pageNum = Number(url.searchParams.get('page') ?? 1);
      const limit = Number(url.searchParams.get('limit') ?? 10);
      const payload: PaginatedTickets = {
        items: tickets,
        total: ticketTotal,
        page: pageNum,
        limit,
        jiraStale: ticketsJiraStale ? true : undefined,
      };
      return json(payload);
    }

    if (path === '/tickets' && method === 'POST') {
      return json({ jiraUrl: 'https://jira.example/browse/SEC-99' }, 201);
    }

    if (path === '/jira/projects' && method === 'GET') {
      return json([{ key: 'SEC', name: 'Security' }]);
    }

    if (path === '/jira/assignees' && method === 'GET') {
      return json([
        {
          accountId: 'acc-alice',
          displayName: 'Alice Demo',
          emailAddress: 'alice@demo.local',
        },
      ]);
    }

    if (path === '/jira/connect' && method === 'POST') {
      const body = route.request().postDataJSON() as {
        siteUrl: string;
        jiraEmail: string;
      };
      if (sessionUser) {
        sessionUser = {
          ...sessionUser,
          hasJiraIntegration: true,
          jiraSiteUrl: body.siteUrl,
          jiraEmail: body.jiraEmail,
        };
      }
      return json({ ok: true });
    }

    if (path === '/jira/disconnect' && method === 'DELETE') {
      if (sessionUser) {
        sessionUser = {
          ...sessionUser,
          hasJiraIntegration: false,
          jiraSiteUrl: null,
          jiraEmail: null,
        };
      }
      return json({ ok: true });
    }

    if (path === '/api-keys' && method === 'GET') {
      return json(apiKeys);
    }

    if (path === '/api-keys' && method === 'POST') {
      const body = route.request().postDataJSON() as { name: string; ttlDays?: number };
      const created = {
        plaintextKey: 'ihub_test_key_abcdefghijklmnopqrstuvwxyz',
      };
      const expiresAt =
        body.ttlDays != null
          ? new Date(Date.now() + body.ttlDays * 86_400_000).toISOString()
          : null;
      apiKeys.push({
        id: `key-${apiKeys.length + 1}`,
        name: body.name,
        keyPrefix: 'ihub_ab',
        lastUsedAt: null,
        expiresAt,
        createdAt: new Date().toISOString(),
      });
      return json(created, 201);
    }

    const revokeMatch = path.match(/^\/api-keys\/([^/]+)$/);
    if (revokeMatch && method === 'DELETE') {
      const id = revokeMatch[1];
      const idx = apiKeys.findIndex((k) => k.id === id);
      if (idx >= 0) apiKeys.splice(idx, 1);
      return json({ ok: true });
    }

    const commentsMatch = path.match(/^\/tickets\/([^/]+)\/comments$/);
    if (commentsMatch && method === 'GET') {
      const ticketId = commentsMatch[1];
      return json({ comments: commentsByTicket.get(ticketId) ?? [] });
    }
    if (commentsMatch && method === 'POST') {
      const ticketId = commentsMatch[1];
      const body = route.request().postDataJSON() as { body: string };
      const now = new Date().toISOString();
      const comment = {
        id: `comment-${(commentsByTicket.get(ticketId)?.length ?? 0) + 1}`,
        body: body.body,
        authorDisplayName: 'Alice Demo',
        created: now,
        updated: now,
      };
      const list = commentsByTicket.get(ticketId) ?? [];
      list.push(comment);
      commentsByTicket.set(ticketId, list);
      return json(comment, 201);
    }

    const ticketIdMatch = path.match(/^\/tickets\/([^/]+)$/);
    if (ticketIdMatch && method === 'GET') {
      const id = ticketIdMatch[1];
      const now = new Date().toISOString();
      return json({
        id,
        title: 'Stale SA',
        severity: 'HIGH',
        status: 'To Do',
        jiraUrl: 'https://jira.example/browse/SEC-1',
        createdAt: now,
        updatedAt: now,
        jiraIssueId: '10001',
        jiraIssueKey: 'SEC-1',
        jiraProjectKey: 'SEC',
        description: 'Rotated credential still in blast radius.',
        priority: 'High',
        assignee: { accountId: 'acc-alice', displayName: 'Alice Demo' },
        reporter: { displayName: 'Alice Demo' },
        labels: ['nhi'],
        issueType: 'Task',
        jiraCreatedAt: now,
        jiraUpdatedAt: now,
      });
    }

    return json({ message: `Unhandled mock: ${method} ${path}` }, 404);
  });
}