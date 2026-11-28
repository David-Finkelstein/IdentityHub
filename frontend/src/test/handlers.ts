import { http, HttpResponse } from 'msw';

const base = 'http://localhost:3000/api';

export const handlers = [
  http.get(`${base}/auth/me`, () => {
    return HttpResponse.json({
      id: '1',
      email: 'user@test.local',
      name: 'User',
      hasJiraIntegration: true,
    });
  }),
  http.get(`${base}/tickets`, ({ request }) => {
    const url = new URL(request.url);
    if (url.searchParams.get('fail') === '1') {
      return HttpResponse.json(
        { message: 'Failed to refresh', reason: 'upstream down' },
        { status: 502 },
      );
    }
    return HttpResponse.json({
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
      page: Number(url.searchParams.get('page') ?? 1),
      limit: 10,
    });
  }),
  http.get(`${base}/jira/projects`, () =>
    HttpResponse.json([{ key: 'SEC', name: 'Security' }]),
  ),
  http.get(`${base}/tickets/:id/comments`, () =>
    HttpResponse.json({
      comments: [
        {
          id: 'c1',
          authorDisplayName: 'Alex Rivera',
          body: 'Rotating credentials this week.',
          created: new Date(Date.now() - 86_400_000).toISOString(),
          updated: new Date(Date.now() - 86_400_000).toISOString(),
        },
      ],
    }),
  ),
  http.post(`${base}/tickets/:id/comments`, async ({ request }) => {
    const body = (await request.json()) as { body: string };
    return HttpResponse.json(
      {
        id: 'c2',
        authorDisplayName: 'User',
        body: body.body,
        created: new Date().toISOString(),
        updated: new Date().toISOString(),
      },
      { status: 201 },
    );
  }),
  http.get(`${base}/tickets/:id`, ({ params }) =>
    HttpResponse.json({
      id: params.id,
      title: 'Stale SA',
      severity: 'HIGH',
      status: 'In Progress',
      jiraUrl: 'https://jira.example/browse/SEC-1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      jiraIssueId: '10001',
      jiraIssueKey: 'SEC-1',
      jiraProjectKey: 'SEC',
      description: 'Service account has not rotated credentials in 90 days.',
      priority: 'High',
      assignee: { accountId: 'acc-1', displayName: 'Alex Rivera' },
      reporter: { displayName: 'IdentityHub' },
      labels: ['identityhub', 'nhi-finding', 'severity-high'],
      issueType: 'Task',
      jiraCreatedAt: new Date().toISOString(),
      jiraUpdatedAt: new Date().toISOString(),
    }),
  ),
];