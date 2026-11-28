import { BadGatewayException } from '@nestjs/common';
import { Severity } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { JiraIntegrationService } from '../jira/jira-integration.service';
import { JiraService } from '../jira/jira.service';
import { PrismaService } from '../prisma/prisma.service';
import { TicketsService } from './tickets.service';

describe('TicketsService', () => {
  let service: TicketsService;
  const prisma = {
    ticket: {
      count: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
  };
  const jiraIntegration = {
    getAuthForUser: jest.fn().mockResolvedValue({
      siteUrl: 'https://example.atlassian.net',
      email: 'a@b.com',
      apiToken: 'tok',
    }),
  };
  const jira = {
    fetchIssueStatuses: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        TicketsService,
        { provide: PrismaService, useValue: prisma },
        { provide: JiraIntegrationService, useValue: jiraIntegration },
        { provide: JiraService, useValue: jira },
      ],
    }).compile();
    service = module.get(TicketsService);
  });

  const sampleTicket = {
    id: 't1',
    userId: 'u1',
    jiraIssueKey: 'SEC-1',
    status: 'To Do',
    severity: Severity.MEDIUM,
    createdAt: new Date(),
  };

  it('paginates with user scoping', async () => {
    prisma.ticket.count.mockResolvedValue(27);
    prisma.ticket.findMany.mockResolvedValue([sampleTicket]);
    jira.fetchIssueStatuses.mockResolvedValue(new Map([['SEC-1', 'Done']]));
    prisma.ticket.update.mockResolvedValue({ ...sampleTicket, status: 'Done' });

    const result = await service.list('u1', {
      projectKey: 'SEC',
      page: 2,
      limit: 10,
    });

    expect(prisma.ticket.count).toHaveBeenCalledWith({
      where: { userId: 'u1', jiraProjectKey: 'SEC' },
    });
    expect(prisma.ticket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 }),
    );
    expect(result.total).toBe(27);
    expect(result.page).toBe(2);
  });

  it('throws 502 when Jira status sync fails', async () => {
    prisma.ticket.count.mockResolvedValue(1);
    prisma.ticket.findMany.mockResolvedValue([sampleTicket]);
    jira.fetchIssueStatuses.mockRejectedValue(new Error('upstream'));

    await expect(
      service.list('u1', { projectKey: 'SEC', page: 1, limit: 10 }),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
});