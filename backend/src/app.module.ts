import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CryptoModule } from './crypto/crypto.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { AuthModule } from './auth/auth.module';
import { JiraModule } from './jira/jira.module';
import { PublicApiModule } from './public-api/public-api.module';
import { TicketsModule } from './tickets/tickets.module';
import { HealthController, ValidationProbeController } from './health.controller';
import { PrismaModule } from './prisma/prisma.module';

const enableValidationProbe = process.env.ENABLE_VALIDATION_PROBE === 'true';
const enableThrottling = process.env.NODE_ENV !== 'test';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        name: 'default',
        ttl: 60_000,
        limit: 120,
      },
    ]),
    PrismaModule,
    CryptoModule,
    AuthModule,
    JiraModule,
    TicketsModule,
    ApiKeysModule,
    PublicApiModule,
  ],
  controllers: enableValidationProbe
    ? [HealthController, ValidationProbeController]
    : [HealthController],
  providers: enableThrottling
    ? [{ provide: APP_GUARD, useClass: ThrottlerGuard }]
    : [],
})
export class AppModule {}