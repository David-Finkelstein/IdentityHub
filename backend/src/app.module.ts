import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CryptoModule } from './crypto/crypto.module';
import { ApiKeysModule } from './api-keys/api-keys.module';
import { BlogDigestModule } from './blog-digest/blog-digest.module';
import { AuthModule } from './auth/auth.module';
import { JiraModule } from './jira/jira.module';
import { PublicApiModule } from './public-api/public-api.module';
import { TicketsModule } from './tickets/tickets.module';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CryptoModule,
    AuthModule,
    JiraModule,
    TicketsModule,
    ApiKeysModule,
    PublicApiModule,
    BlogDigestModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}