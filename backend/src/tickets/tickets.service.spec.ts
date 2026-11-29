import { NotFoundException } from '@nestjs/common';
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
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    jiraIntegration: {
      findUnique: jest.fn().mockResolvedValue({ id: 'ji-1' }),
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
    fetchIssue: jest.fn(),
    listIssueComments: jest.fn(),
    addIssueComment: jest.fn(),
    createIssue: jest.fn(),
    buildIssueUrl: jest.fn(
      (site: string, key: string) => `${site}/browse/${key}`,
    ),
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
    jiraIssueId: '100',
    jiraUrl: 'https://example.atlassian.net/browse/SEC-1',
    jiraProjectKey: 'SEC',
    title: 'Finding',
    status: 'To Do',
    severity: Severity.MEDIUM,
    createdAt: new Date(),
    updatedAt: new Date(),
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
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: { createdAt: 'desc' },
      }),
    );
    expect(result.total).toBe(27);
    expect(result.page).toBe(2);
    expect(result.jiraStale).toBe(false);
    expect(jira.fetchIssueStatuses).toHaveBeenCalledWith(
      expect.objectContaining({ siteUrl: 'https://example.atlassian.net' }),
      [{ key: 'SEC-1', jiraIssueId: '100' }],
    );
  });

  it('loads full project set for severity sort before paging', async () => {
    const tickets = [
      { ...sampleTicket, id: 'crit', severity: Severity.CRITICAL },
      { ...sampleTicket, id: 'high', severity: Severity.HIGH, jiraIssueKey: 'SEC-2' },
    ];
    prisma.ticket.count.mockResolvedValue(2);
    prisma.ticket.findMany.mockResolvedValue(tickets);
    jira.fetchIssueStatuses.mockResolvedValue(new Map());

    const result = await service.list('u1', {
      projectKey: 'SEC',
      page: 1,
      limit: 10,
      sortBy: 'severity',
      sortOrder: 'desc',
    });

    expect(prisma.ticket.findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', jiraProjectKey: 'SEC' },
    });
    expect(result.items[0].severity).toBe(Severity.CRITICAL);
    expect(result.items).toHaveLength(2);
  });

  it('loads full project set for status sort before paging', async () => {
    prisma.ticket.count.mockResolvedValue(12);
    prisma.ticket.findMany.mockResolvedValue([sampleTicket]);
    jira.fetchIssueStatuses.mockResolvedValue(new Map([['SEC-1', 'Done']]));
    prisma.ticket.update.mockResolvedValue({ ...sampleTicket, status: 'Done' });

    await service.list('u1', {
      projectKey: 'SEC',
      page: 2,
      limit: 5,
      sortBy: 'status',
      sortOrder: 'asc',
    });

    expect(prisma.ticket.findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', jiraProjectKey: 'SEC' },
    });
    expect(prisma.ticket.findMany).not.toHaveBeenCalledWith(
      expect.objectContaining({ skip: expect.anything() }),
    );
  });

  it('returns ticket detail merged with Jira fields', async () => {
    prisma.ticket.findFirst.mockResolvedValue(sampleTicket);
    jira.fetchIssue.mockResolvedValue({
      summary: 'Finding',
      description: 'Details from Jira',
      status: 'Done',
      priority: 'High',
      assignee: null,
      reporter: { displayName: 'Bot' },
      labels: ['nhi-finding'],
      issueType: 'Task',
      projectKey: 'SEC',
      created: '2020-01-01T00:00:00.000Z',
      updated: '2020-01-02T00:00:00.000Z',
    });
    prisma.ticket.update.mockResolvedValue({ ...sampleTicket, status: 'Done' });

    const detail = await service.getById('u1', 't1');

    expect(jira.fetchIssue).toHaveBeenCalledWith(expect.anything(), 'SEC-1');
    expect(detail.description).toBe('Details from Jira');
    expect(detail.status).toBe('Done');
  });

  it('creates a pending row then updates after Jira', async () => {
    jira.createIssue.mockResolvedValue({ id: '100', key: 'SEC-9', self: 'x' });
    jira.fetchIssue.mockResolvedValue({
      summary: 'New finding',
      description: 'Details',
      status: 'In Progress',
      priority: 'High',
      assignee: null,
      reporter: null,
      labels: [],
      issueType: 'Task',
      projectKey: 'SEC',
      created: '',
      updated: '',
    });
    prisma.ticket.create.mockResolvedValue({ ...sampleTicket, id: 'pending' });
    prisma.ticket.update.mockResolvedValue({
      ...sampleTicket,
      id: 'new',
      jiraIssueKey: 'SEC-9',
      status: 'In Progress',
    });

    const created = await service.create('u1', {
      projectKey: 'SEC',
      title: 'New finding',
      description: 'Details',
      severity: Severity.HIGH,
    });

    expect(prisma.ticket.create).toHaveBeenCalled();
    expect(jira.createIssue).toHaveBeenCalled();
    expect(prisma.ticket.update).toHaveBeenCalled();
    expect(created.jiraIssueKey).toBe('SEC-9');
  });

  it('returns stale list when Jira sync fails', async () => {
    prisma.ticket.count.mockResolvedValue(1);
    prisma.ticket.findMany.mockResolvedValue([sampleTicket]);
    jira.fetchIssueStatuses.mockRejectedValue(new Error('upstream'));

    const result = await service.list('u1', { projectKey: 'SEC', page: 1, limit: 10 });

    expect(result.items).toHaveLength(1);
    expect(result.jiraStale).toBe(true);
  });

  it('throws when ticket is not owned', async () => {
    prisma.ticket.findFirst.mockResolvedValue(null);
    await expect(service.getById('u1', 'missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('returns empty list without calling Jira when no tickets', async () => {
    prisma.ticket.count.mockResolvedValue(0);
    prisma.ticket.findMany.mockResolvedValue([]);

    const result = await service.list('u1', { projectKey: 'SEC' });

    expect(result.items).toEqual([]);
    expect(jira.fetchIssueStatuses).not.toHaveBeenCalled();
  });
});