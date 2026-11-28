import { INestApplication, ValidationPipe } from '@nestjs/common';
import { validationPipeOptions } from '../src/common/pipes/validation-options';
import { Test } from '@nestjs/testing';
import * as cookieParser from 'cookie-parser';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AUTH_COOKIE } from '../src/auth/auth.constants';

function createAppPipe(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe(validationPipeOptions));
  app.useGlobalFilters(new HttpExceptionFilter());
}

describe('Auth (e2e)', () => {
  let app: INestApplication;
  const email = `user-${Date.now()}@test.local`;
  const password = 'password-123';
  let authCookie: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    createAppPipe(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('register → login → me → logout', async () => {
    const registerRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email, password, name: 'Test User' })
      .expect((res) => expect([200, 201]).toContain(res.status));

    expect(registerRes.body.email).toBe(email);
    const regCookie = registerRes.headers['set-cookie'] as unknown as string[];
    expect(regCookie[0]).toMatch(/HttpOnly/i);
    expect(regCookie[0]).toMatch(/SameSite=Lax/i);

    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password })
      .expect((res) => expect([200, 201]).toContain(res.status));

    authCookie = (loginRes.headers['set-cookie'] as unknown as string[])[0];
    expect(authCookie).toMatch(new RegExp(`${AUTH_COOKIE}=`));

    const meRes = await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Cookie', authCookie)
      .expect(200);

    expect(meRes.body.email).toBe(email);

    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Cookie', authCookie)
      .expect((res) => expect([200, 201]).toContain(res.status));

    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });
});