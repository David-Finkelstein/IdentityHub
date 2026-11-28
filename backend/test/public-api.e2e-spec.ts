import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as cookieParser from 'cookie-parser';
import * as request from 'supertest';
import { NotFoundException } from '@nestjs/common';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { validationPipeOptions } from '../src/common/pipes/validation-options';
import { JiraService } from '../src/jira/jira.service';

describe('Public API (e2e)', () => {
  let app: INestApplication;
  let apiKey: string;
  let cookie: string;
  const jiraMock = {
    verifyCredentials: jest.fn().mockResolvedValue(undefined),
    createIssue: jest
      .fn()
      .mockResolvedValue({ id: '99', key: 'SEC-99', self: '' }),
    fetchIssue: jest.fn().mockResolvedValue({
      summary: 'API ticket',
      description: 'from scanner',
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
    buildIssueUrl: jest.fn(() => 'https://example.atlassian.net/browse/SEC-99'),
  };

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

    const email = `pub-${Date.now()}@t.local`;
    const password = 'Password1!';
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email, password });
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password });
    cookie = (login.headers['set-cookie'] as unknown as string[])[0];
    await request(app.getHttpServer())
      .post('/api/jira/connect')
      .set('Cookie', cookie)
      .send({
        siteUrl: 'https://example.atlassian.net',
        jiraEmail: 'pub@atlassian.net',
        apiToken: 'token',
      })
      .expect((res) => expect([200, 201]).toContain(res.status));
    const keyRes = await request(app.getHttpServer())
      .post('/api/api-keys')
      .set('Cookie', cookie)
      .send({ name: 'CI' })
      .expect(201);
    apiKey = keyRes.body.plaintextKey as string;
    expect(apiKey).toMatch(/^ih_live_/);
  });

  afterAll(async () => {
    await app.close();
  });

  it('401 without API key', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/tickets')
      .send({ projectKey: 'SEC', title: 't', description: 'd' })
      .expect(401);
  });

  it('400 for invalid payload', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/tickets')
      .set('X-API-Key', apiKey)
      .send({ projectKey: 'SEC' })
      .expect(400);
  });

  it('201 creates ticket', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/tickets')
      .set('X-API-Key', apiKey)
      .send({
        projectKey: 'SEC',
        title: 'API ticket',
        description: 'from scanner',
        severity: 'MEDIUM',
      })
      .expect(201);
    expect(res.body.jiraIssueKey).toBe('SEC-99');
  });

  it('412 when Jira not connected', async () => {
    const email = `nojira-${Date.now()}@t.local`;
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email, password: 'Password1!' });
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: 'Password1!' });
    const c = (login.headers['set-cookie'] as unknown as string[])[0];
    const keyRes = await request(app.getHttpServer())
      .post('/api/api-keys')
      .set('Cookie', c)
      .send({ name: 'k' });
    await request(app.getHttpServer())
      .post('/api/v1/tickets')
      .set('X-API-Key', keyRes.body.plaintextKey)
      .send({
        projectKey: 'SEC',
        title: 'x',
        description: 'y',
      })
      .expect(412);
  });

  it('404 when project missing', async () => {
    jiraMock.createIssue.mockRejectedValueOnce(
      new NotFoundException('Jira resource not found'),
    );
    await request(app.getHttpServer())
      .post('/api/v1/tickets')
      .set('X-API-Key', apiKey)
      .send({
        projectKey: 'MISSING',
        title: 'x',
        description: 'y',
      })
      .expect(404);
  });

  it('502 on Jira failure', async () => {
    const { BadGatewayException } = await import('@nestjs/common');
    jiraMock.createIssue.mockRejectedValueOnce(
      new BadGatewayException('Jira API is unavailable'),
    );
    await request(app.getHttpServer())
      .post('/api/v1/tickets')
      .set('X-API-Key', apiKey)
      .send({
        projectKey: 'SEC',
        title: 'x',
        description: 'y',
      })
      .expect(502);
  });
});