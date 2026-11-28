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
];