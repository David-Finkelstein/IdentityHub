import { BadGatewayException, NotFoundException } from '@nestjs/common';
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
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: { createdAt: 'desc' },
      }),
    );
    expect(result.total).toBe(27);
    expect(result.page).toBe(2);
  });

  it('paginates by severity after sorting the full project set', async () => {
    const tickets = [
      { ...sampleTicket, id: 'low', severity: Severity.LOW, jiraIssueKey: 'SEC-1' },
      {
        ...sampleTicket,
        id: 'high',
        severity: Severity.HIGH,
        jiraIssueKey: 'SEC-2',
      },
      {
        ...sampleTicket,
        id: 'crit',
        severity: Severity.CRITICAL,
        jiraIssueKey: 'SEC-3',
      },
    ];
    prisma.ticket.count.mockResolvedValue(3);
    prisma.ticket.findMany.mockResolvedValue(tickets);
    jira.fetchIssueStatuses.mockResolvedValue(
      new Map([
        ['SEC-1', 'To Do'],
        ['SEC-2', 'To Do'],
        ['SEC-3', 'To Do'],
      ]),
    );

    const result = await service.list('u1', {
      projectKey: 'SEC',
      page: 1,
      limit: 2,
      sortBy: 'severity',
      sortOrder: 'desc',
    });

    expect(prisma.ticket.findMany).toHaveBeenCalledWith({
      where: { userId: 'u1', jiraProjectKey: 'SEC' },
    });
    expect(prisma.ticket.findMany).not.toHaveBeenCalledWith(
      expect.objectContaining({ skip: expect.anything() }),
    );
    expect(result.items.map((t) => t.id)).toEqual(['crit', 'high']);
  });

  it('orders status sorts in the database before pagination', async () => {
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

    expect(prisma.ticket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 5,
        take: 5,
        orderBy: { status: 'asc' },
      }),
    );
  });

  it('returns ticket detail merged with Jira fields', async () => {
    prisma.ticket.findFirst.mockResolvedValue({
      ...sampleTicket,
      title: 'Finding',
      jiraUrl: 'https://example.atlassian.net/browse/SEC-1',
      jiraIssueId: '100',
      jiraProjectKey: 'SEC',
    });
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

    expect(prisma.ticket.findFirst).toHaveBeenCalledWith({
      where: { id: 't1', userId: 'u1' },
    });
    expect(jira.fetchIssue).toHaveBeenCalledWith(expect.anything(), 'SEC-1');
    expect(detail.jiraIssueKey).toBe('SEC-1');
    expect(detail.description).toBe('Details from Jira');
    expect(detail.status).toBe('Done');
  });

  it('lists Jira comments for an owned ticket', async () => {
    prisma.ticket.findFirst.mockResolvedValue(sampleTicket);
    jira.listIssueComments.mockResolvedValue([
      {
        id: 'c1',
        authorDisplayName: 'Alex',
        body: 'Investigating',
        created: '2020-01-01T00:00:00.000Z',
        updated: '2020-01-01T00:00:00.000Z',
      },
    ]);

    const result = await service.listComments('u1', 't1');

    expect(result.comments).toHaveLength(1);
    expect(jira.listIssueComments).toHaveBeenCalledWith(expect.anything(), 'SEC-1');
  });

  it('adds a Jira comment for an owned ticket', async () => {
    prisma.ticket.findFirst.mockResolvedValue(sampleTicket);
    jira.addIssueComment.mockResolvedValue({
      id: 'c2',
      authorDisplayName: 'You',
      body: 'Update posted',
      created: '2020-01-02T00:00:00.000Z',
      updated: '2020-01-02T00:00:00.000Z',
    });

    const created = await service.addComment('u1', 't1', { body: 'Update posted' });

    expect(jira.addIssueComment).toHaveBeenCalledWith(
      expect.anything(),
      'SEC-1',
      'Update posted',
    );
    expect(created.body).toBe('Update posted');
  });

  it('creates a ticket in Jira and persists locally', async () => {
    jira.createIssue.mockResolvedValue({ id: '100', key: 'SEC-9', self: 'x' });
    prisma.ticket.create.mockResolvedValue({
      ...sampleTicket,
      id: 'new',
      jiraIssueKey: 'SEC-9',
    });

    const created = await service.create('u1', {
      projectKey: 'SEC',
      title: 'New finding',
      description: 'Details',
      severity: Severity.HIGH,
    });

    expect(jira.createIssue).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        projectKey: 'SEC',
        title: 'New finding',
        severity: Severity.HIGH,
      }),
    );
    expect(prisma.ticket.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'u1',
        jiraIssueKey: 'SEC-9',
        status: 'To Do',
      }),
    });
    expect(created.jiraIssueKey).toBe('SEC-9');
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

  it('wraps non-HTTP Jira failures when loading comments', async () => {
    prisma.ticket.findFirst.mockResolvedValue(sampleTicket);
    jira.listIssueComments.mockRejectedValue(new Error('timeout'));

    await expect(service.listComments('u1', 't1')).rejects.toBeInstanceOf(
      BadGatewayException,
    );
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