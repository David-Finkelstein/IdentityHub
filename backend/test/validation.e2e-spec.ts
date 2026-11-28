import { INestApplication, ValidationPipe } from '@nestjs/common';
import { validationPipeOptions } from '../src/common/pipes/validation-options';
import { Test } from '@nestjs/testing';
import * as cookieParser from 'cookie-parser';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Validation (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.enableCors({
      origin: 'http://localhost:5173',
      credentials: true,
    });
    app.useGlobalPipes(new ValidationPipe(validationPipeOptions));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns field-level errors for invalid body', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/_validation_probe')
      .send({ email: 'not-an-email', password: 'short' })
      .expect(400);

    expect(res.body.errors).toBeDefined();
    expect(res.body.errors.email).toBeDefined();
    expect(res.body.errors.password).toBeDefined();
  });

  it('rejects weak passwords on register', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ email: 'weak@test.local', password: 'short' })
      .expect(400);

    expect(res.body.errors).toBeDefined();
    expect(res.body.errors.password).toBeDefined();
  });
});