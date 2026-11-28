import { Module } from '@nestjs/common';
import { CryptoModule } from '../crypto/crypto.module';
import { JiraController } from './jira.controller';
import { JiraHttpClient } from './jira-http.client';
import { JiraIntegrationService } from './jira-integration.service';
import { JiraService } from './jira.service';

@Module({
  imports: [CryptoModule],
  controllers: [JiraController],
  providers: [JiraHttpClient, JiraService, JiraIntegrationService],
  exports: [JiraService, JiraIntegrationService],
})
export class JiraModule {}