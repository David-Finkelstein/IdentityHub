import {
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Severity, Ticket } from '@prisma/client';
import { randomUUID } from 'crypto';
import { JiraIntegrationService } from '../jira/jira-integration.service';
import { JiraNotConnectedException } from '../jira/jira.errors';
import { JiraService } from '../jira/jira.service';
import { JiraAuth } from '../jira/jira-http.client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTicketCommentDto } from './dto/create-ticket-comment.dto';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { ListTicketsDto } from './dto/list-tickets.dto';
import { raiseJiraGateway } from './jira-gateway';
import {
  DEFAULT_TICKET_STATUS,
  TICKET_LIST_MAX_LIMIT,
} from './tickets.constants';

const SEVERITY_ORDER: Record<Severity, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jiraIntegration: JiraIntegrationService,
    private readonly jira: JiraService,
  ) {}

  async create(userId: string, dto: CreateTicketDto) {
    const auth = await this.jiraIntegration.getAuthForUser(userId);
    const pendingId = `pending:${randomUUID()}`;
    const pending = await this.prisma.ticket.create({
      data: {
        userId,
        jiraIssueId: pendingId,
        jiraIssueKey: pendingId,
        jiraProjectKey: dto.projectKey,
        jiraUrl: '',
        title: dto.title,
        severity: dto.severity,
        status: DEFAULT_TICKET_STATUS,
      },
    });

    try {
      const created = await this.jira.createIssue(auth, {
        projectKey: dto.projectKey,
        title: dto.title,
        description: dto.description,
        severity: dto.severity,
        assigneeAccountId: dto.assigneeAccountId,
      });
      const jiraUrl = this.jira.buildIssueUrl(auth.siteUrl, created.key);
      let status = DEFAULT_TICKET_STATUS;
      try {
        const details = await this.jira.fetchIssue(auth, created.key);
        status = details.status;
      } catch {
        // Status sync on list/detail is sufficient when create response lacks fields.
      }
      return await this.prisma.ticket.update({
        where: { id: pending.id },
        data: {
          jiraIssueId: created.id,
          jiraIssueKey: created.key,
          jiraUrl,
          status,
        },
      });
    } catch (e) {
      await this.prisma.ticket.delete({ where: { id: pending.id } }).catch(() => undefined);
      if (e instanceof HttpException) {
        throw e;
      }
      raiseJiraGateway('Failed to create ticket in Jira', e);
    }
  }

  async list(userId: string, query: ListTicketsDto) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, TICKET_LIST_MAX_LIMIT);
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';
    const refresh = query.refresh ?? true;

    const where: Prisma.TicketWhereInput = {
      userId,
      jiraProjectKey: query.projectKey,
    };

    const total = await this.prisma.ticket.count({ where });

    let items = await this.loadTicketsForList(
      userId,
      query.projectKey,
      where,
      sortBy,
      sortOrder,
      page,
      limit,
    );

    let jiraStale = false;
    if (refresh && items.length > 0) {
      const syncResult = await this.syncStatusesBestEffort(userId, items);
      items = syncResult.items;
      jiraStale = syncResult.stale;
    } else if (items.length > 0) {
      jiraStale = !(await this.hasJiraIntegration(userId));
    }

    if (sortBy === 'status') {
      items = this.sortTickets(items, 'status', sortOrder);
      items = items.slice((page - 1) * limit, page * limit);
    }

    return { items, total, page, limit, jiraStale };
  }

  async listComments(userId: string, ticketId: string) {
    const ticket = await this.findOwnedTicket(userId, ticketId);
    const auth = await this.tryGetAuth(userId);
    if (!auth) {
      throw new JiraNotConnectedException();
    }
    try {
      const comments = await this.jira.listIssueComments(auth, ticket.jiraIssueKey);
      return { comments };
    } catch (e) {
      if (e instanceof HttpException) {
        throw e;
      }
      raiseJiraGateway('Failed to load comments from Jira', e);
    }
  }

  async addComment(userId: string, ticketId: string, dto: CreateTicketCommentDto) {
    const ticket = await this.findOwnedTicket(userId, ticketId);
    const auth = await this.jiraIntegration.getAuthForUser(userId);
    try {
      return await this.jira.addIssueComment(auth, ticket.jiraIssueKey, dto.body);
    } catch (e) {
      if (e instanceof HttpException) {
        throw e;
      }
      raiseJiraGateway('Failed to add comment in Jira', e);
    }
  }

  async getById(userId: string, ticketId: string) {
    const ticket = await this.findOwnedTicket(userId, ticketId);
    const auth = await this.tryGetAuth(userId);
    if (!auth) {
      return this.ticketDetailFromDb(ticket, null, true);
    }
    try {
      const details = await this.jira.fetchIssue(auth, ticket.jiraIssueKey);
      if (details.status !== ticket.status || details.summary !== ticket.title) {
        await this.prisma.ticket.update({
          where: { id: ticket.id },
          data: {
            status: details.status,
            title: details.summary,
          },
        });
      }
      return this.ticketDetailFromDb(
        {
          ...ticket,
          title: details.summary,
          status: details.status,
        },
        details,
        false,
      );
    } catch (e) {
      if (e instanceof NotFoundException) {
        throw e;
      }
      if (e instanceof HttpException) {
        return this.ticketDetailFromDb(ticket, null, true);
      }
      return this.ticketDetailFromDb(ticket, null, true);
    }
  }

  private ticketDetailFromDb(
    ticket: Ticket,
    details: Awaited<ReturnType<JiraService['fetchIssue']>> | null,
    jiraStale: boolean,
  ) {
    return {
      id: ticket.id,
      title: details?.summary ?? ticket.title,
      severity: ticket.severity,
      status: details?.status ?? ticket.status,
      jiraUrl: ticket.jiraUrl,
      createdAt: ticket.createdAt,
      updatedAt: ticket.updatedAt,
      jiraIssueId: ticket.jiraIssueId,
      jiraIssueKey: ticket.jiraIssueKey,
      jiraProjectKey: ticket.jiraProjectKey,
      description: details?.description ?? null,
      priority: details?.priority ?? null,
      assignee: details?.assignee ?? null,
      reporter: details?.reporter ?? null,
      labels: details?.labels ?? [],
      issueType: details?.issueType ?? 'Task',
      jiraCreatedAt: details?.created ?? ticket.createdAt.toISOString(),
      jiraUpdatedAt: details?.updated ?? ticket.updatedAt.toISOString(),
      jiraStale,
    };
  }

  private async findOwnedTicket(userId: string, ticketId: string) {
    const ticket = await this.prisma.ticket.findFirst({
      where: { id: ticketId, userId },
    });
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }

  private buildOrderBy(
    sortBy: 'createdAt' | 'severity' | 'status',
    sortOrder: 'asc' | 'desc',
  ): Prisma.TicketOrderByWithRelationInput {
    if (sortBy === 'status') {
      return { status: sortOrder };
    }
    return { createdAt: sortOrder };
  }

  private sortTickets(
    items: Ticket[],
    sortBy: 'severity' | 'status',
    sortOrder: 'asc' | 'desc',
  ) {
    const sorted = [...items].sort((a, b) => {
      if (sortBy === 'severity') {
        const cmp = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
        return sortOrder === 'asc' ? cmp : -cmp;
      }
      const cmp = a.status.localeCompare(b.status);
      return sortOrder === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }

  private async loadTicketsForList(
    userId: string,
    projectKey: string,
    where: Prisma.TicketWhereInput,
    sortBy: 'createdAt' | 'severity' | 'status',
    sortOrder: 'asc' | 'desc',
    page: number,
    limit: number,
  ): Promise<Ticket[]> {
    if (sortBy === 'severity') {
      const order = sortOrder === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
      return this.prisma.$queryRaw<Ticket[]>(Prisma.sql`
        SELECT *
        FROM "Ticket"
        WHERE "userId" = ${userId}::uuid AND "jiraProjectKey" = ${projectKey}
        ORDER BY CASE "severity"::text
          WHEN 'CRITICAL' THEN 4
          WHEN 'HIGH' THEN 3
          WHEN 'MEDIUM' THEN 2
          WHEN 'LOW' THEN 1
          ELSE 0
        END ${order}, "createdAt" DESC
        LIMIT ${limit} OFFSET ${(page - 1) * limit}
      `);
    }
    if (sortBy === 'status') {
      return this.prisma.ticket.findMany({ where });
    }
    return this.prisma.ticket.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: this.buildOrderBy(sortBy, sortOrder),
    });
  }

  private async tryGetAuth(userId: string): Promise<JiraAuth | null> {
    try {
      return await this.jiraIntegration.getAuthForUser(userId);
    } catch (e) {
      if (e instanceof JiraNotConnectedException) {
        return null;
      }
      throw e;
    }
  }

  private async hasJiraIntegration(userId: string): Promise<boolean> {
    const row = await this.prisma.jiraIntegration.findUnique({
      where: { userId },
      select: { id: true },
    });
    return !!row;
  }

  private async syncStatusesBestEffort(userId: string, items: Ticket[]) {
    const auth = await this.tryGetAuth(userId);
    if (!auth) {
      return { items, stale: true };
    }
    try {
      const statusMap = await this.jira.fetchIssueStatuses(
        auth,
        items.map((t) => t.jiraIssueKey),
      );
      const next = await Promise.all(
        items.map(async (ticket) => {
          if (!statusMap.has(ticket.jiraIssueKey)) {
            return ticket;
          }
          const status = statusMap.get(ticket.jiraIssueKey)!;
          if (status !== ticket.status) {
            const updated = await this.prisma.ticket
              .update({
                where: { id: ticket.id },
                data: { status },
              })
              .catch(() => ticket);
            return updated;
          }
          return ticket;
        }),
      );
      const stale = items.some((t) => !statusMap.has(t.jiraIssueKey));
      return { items: next, stale };
    } catch {
      return { items, stale: true };
    }
  }
}