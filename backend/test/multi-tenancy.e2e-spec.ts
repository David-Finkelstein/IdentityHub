import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as cookieParser from 'cookie-parser';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { validationPipeOptions } from '../src/common/pipes/validation-options';
import { JiraService } from '../src/jira/jira.service';

describe('Multi-tenancy (e2e)', () => {
  let app: INestApplication;
  const jiraMock = {
    verifyCredentials: jest.fn().mockResolvedValue(undefined),
    listProjects: jest.fn().mockResolvedValue([{ key: 'SEC', name: 'Security' }]),
    createIssue: jest.fn().mockResolvedValue({ id: '1', key: 'SEC-1', self: '' }),
    fetchIssue: jest.fn().mockResolvedValue({
      summary: 'Finding A',
      description: 'details',
      status: 'To Do',
      priority: null,
      assignee: null,
      reporter: null,
      labels: [],
      issueType: 'Task',
      projectKey: 'SEC',
      created: '2020-01-01T00:00:00.000Z',
      updated: '2020-01-01T00:00:00.000Z',
    }),
    fetchIssueStatuses: jest.fn().mockResolvedValue(new Map([['SEC-1', 'To Do']])),
    buildIssueUrl: jest.fn(() => 'https://example.atlassian.net/browse/SEC-1'),
  };

  async function registerAndLogin(email: string) {
    const password = 'Password1!';
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email, password });
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password });
    return (login.headers['set-cookie'] as unknown as string[])[0];
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(JiraService)
      .useValue(jiraMock)
      .compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe(validationPipeOptions));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('isolates tickets and Jira data per user', async () => {
    const cookieA = await registerAndLogin(`a-${Date.now()}@t.local`);
    const cookieB = await registerAndLogin(`b-${Date.now()}@t.local`);

    await request(app.getHttpServer())
      .post('/api/jira/connect')
      .set('Cookie', cookieA)
      .send({
        siteUrl: 'https://example.atlassian.net',
        jiraEmail: 'a@atlassian.net',
        apiToken: 'token-a',
      })
      .expect((res) => expect([200, 201]).toContain(res.status));

    await request(app.getHttpServer())
      .post('/api/tickets')
      .set('Cookie', cookieA)
      .send({
        projectKey: 'SEC',
        title: 'Finding A',
        description: 'details',
        severity: 'HIGH',
      })
      .expect((res) => expect([200, 201]).toContain(res.status));

    const listA = await request(app.getHttpServer())
      .get('/api/tickets?projectKey=SEC')
      .set('Cookie', cookieA)
      .expect(200);
    expect(listA.body.items.length).toBeGreaterThan(0);

    await request(app.getHttpServer())
      .get('/api/jira/projects')
      .set('Cookie', cookieB)
      .expect(412);

    const listB = await request(app.getHttpServer())
      .get('/api/tickets?projectKey=SEC')
      .set('Cookie', cookieB)
      .expect(200);
    expect(listB.body.items).toEqual([]);

    const ticketId = listA.body.items[0].id as string;
    await request(app.getHttpServer())
      .get(`/api/tickets/${ticketId}`)
      .set('Cookie', cookieB)
      .expect(404);
  });
});