import { PreconditionFailedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CryptoService } from '../crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { JiraNotConnectedException } from './jira.errors';
import { JiraIntegrationService } from './jira-integration.service';
import { JiraService } from './jira.service';

describe('JiraIntegrationService', () => {
  let service: JiraIntegrationService;
  const prisma = {
    jiraIntegration: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const crypto = {
    encrypt: jest.fn((v: string) => `enc:${v}`),
    decrypt: jest.fn((v: string) => v.replace(/^enc:/, '')),
  };
  const jira = {
    verifyCredentials: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        JiraIntegrationService,
        { provide: PrismaService, useValue: prisma },
        { provide: CryptoService, useValue: crypto },
        { provide: JiraService, useValue: jira },
      ],
    }).compile();
    service = module.get(JiraIntegrationService);
  });

  it('returns decrypted Jira auth for connected user', async () => {
    prisma.jiraIntegration.findUnique.mockResolvedValue({
      siteUrl: 'https://team.atlassian.net',
      jiraEmail: 'dev@example.com',
      encryptedApiToken: 'enc:secret-token',
    });

    const auth = await service.getAuthForUser('u1');

    expect(auth).toEqual({
      siteUrl: 'https://team.atlassian.net',
      email: 'dev@example.com',
      apiToken: 'secret-token',
    });
    expect(crypto.decrypt).toHaveBeenCalledWith('enc:secret-token');
  });

  it('throws when Jira is not connected', async () => {
    prisma.jiraIntegration.findUnique.mockResolvedValue(null);
    await expect(service.getAuthForUser('u1')).rejects.toBeInstanceOf(
      JiraNotConnectedException,
    );
    await expect(service.getAuthForUser('u1')).rejects.toBeInstanceOf(
      PreconditionFailedException,
    );
  });

  it('connect verifies credentials, encrypts token, and upserts', async () => {
    prisma.jiraIntegration.upsert.mockResolvedValue({});

    const result = await service.connect(
      'u1',
      'https://team.atlassian.net/',
      'dev@example.com',
      'api-token',
    );

    expect(jira.verifyCredentials).toHaveBeenCalledWith({
      siteUrl: 'https://team.atlassian.net',
      email: 'dev@example.com',
      apiToken: 'api-token',
    });
    expect(prisma.jiraIntegration.upsert).toHaveBeenCalledWith({
      where: { userId: 'u1' },
      create: expect.objectContaining({
        siteUrl: 'https://team.atlassian.net',
        encryptedApiToken: 'enc:api-token',
      }),
      update: expect.objectContaining({
        siteUrl: 'https://team.atlassian.net',
        encryptedApiToken: 'enc:api-token',
      }),
    });
    expect(result).toEqual({
      connected: true,
      siteUrl: 'https://team.atlassian.net',
      jiraEmail: 'dev@example.com',
    });
  });

  it('disconnect removes integration', async () => {
    prisma.jiraIntegration.deleteMany.mockResolvedValue({ count: 1 });
    const result = await service.disconnect('u1');
    expect(prisma.jiraIntegration.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
    });
    expect(result).toEqual({ connected: false });
  });

  it('status reports disconnected when no row', async () => {
    prisma.jiraIntegration.findUnique.mockResolvedValue(null);
    await expect(service.status('u1')).resolves.toEqual({ connected: false });
  });

  it('status reports site metadata when connected', async () => {
    prisma.jiraIntegration.findUnique.mockResolvedValue({
      siteUrl: 'https://team.atlassian.net',
      jiraEmail: 'dev@example.com',
    });
    await expect(service.status('u1')).resolves.toEqual({
      connected: true,
      siteUrl: 'https://team.atlassian.net',
      jiraEmail: 'dev@example.com',
    });
  });
});