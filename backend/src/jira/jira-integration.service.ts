import { Injectable, PreconditionFailedException } from '@nestjs/common';
import { CryptoService } from '../crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { JiraAuth } from './jira-http.client';
import { JiraNotConnectedException } from './jira.errors';
import { JiraService } from './jira.service';
import { assertAllowedJiraSiteUrl } from './jira-site-url';

@Injectable()
export class JiraIntegrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly jira: JiraService,
  ) {}

  async getAuthForUser(userId: string): Promise<JiraAuth> {
    const integration = await this.prisma.jiraIntegration.findUnique({
      where: { userId },
    });
    if (!integration) {
      throw new JiraNotConnectedException();
    }
    try {
      return {
        siteUrl: assertAllowedJiraSiteUrl(integration.siteUrl),
        email: integration.jiraEmail,
        apiToken: this.crypto.decrypt(integration.encryptedApiToken),
      };
    } catch (e) {
      if (e instanceof PreconditionFailedException) {
        throw e;
      }
      throw new PreconditionFailedException(
        'Stored Jira credentials are invalid; reconnect Jira',
      );
    }
  }

  async connect(
    userId: string,
    siteUrl: string,
    jiraEmail: string,
    apiToken: string,
  ) {
    const normalizedUrl = assertAllowedJiraSiteUrl(siteUrl);
    const auth: JiraAuth = { siteUrl: normalizedUrl, email: jiraEmail, apiToken };
    await this.jira.verifyCredentials(auth);
    const encryptedApiToken = this.crypto.encrypt(apiToken);
    await this.prisma.jiraIntegration.upsert({
      where: { userId },
      create: {
        userId,
        siteUrl: normalizedUrl,
        jiraEmail,
        encryptedApiToken,
      },
      update: {
        siteUrl: normalizedUrl,
        jiraEmail,
        encryptedApiToken,
      },
    });
    return { connected: true, siteUrl: normalizedUrl, jiraEmail };
  }

  async disconnect(userId: string) {
    await this.prisma.jiraIntegration.deleteMany({ where: { userId } });
    return { connected: false };
  }

  async status(userId: string) {
    const integration = await this.prisma.jiraIntegration.findUnique({
      where: { userId },
    });
    if (!integration) {
      return { connected: false as const };
    }
    return {
      connected: true as const,
      siteUrl: integration.siteUrl,
      jiraEmail: integration.jiraEmail,
    };
  }
}