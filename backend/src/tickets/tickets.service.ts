import {
  BadGatewayException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Severity } from '@prisma/client';
import { JiraIntegrationService } from '../jira/jira-integration.service';
import { JiraService } from '../jira/jira.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTicketCommentDto } from './dto/create-ticket-comment.dto';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { ListTicketsDto } from './dto/list-tickets.dto';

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
    const created = await this.jira.createIssue(auth, {
      projectKey: dto.projectKey,
      title: dto.title,
      description: dto.description,
      severity: dto.severity,
      assigneeAccountId: dto.assigneeAccountId,
    });
    const jiraUrl = this.jira.buildIssueUrl(auth.siteUrl, created.key);
    return this.prisma.ticket.create({
      data: {
        userId,
        jiraIssueId: created.id,
        jiraIssueKey: created.key,
        jiraProjectKey: dto.projectKey,
        jiraUrl,
        title: dto.title,
        severity: dto.severity,
        status: 'To Do',
      },
    });
  }

  async list(userId: string, query: ListTicketsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const where: Prisma.TicketWhereInput = {
      userId,
      jiraProjectKey: query.projectKey,
    };

    const total = await this.prisma.ticket.count({ where });

    let items: Awaited<ReturnType<typeof this.prisma.ticket.findMany>>;
    if (sortBy === 'severity') {
      const all = await this.prisma.ticket.findMany({ where });
      const sorted = [...all].sort((a, b) => {
        const cmp = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
        return sortOrder === 'asc' ? cmp : -cmp;
      });
      items = sorted.slice((page - 1) * limit, page * limit);
    } else {
      items = await this.prisma.ticket.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: this.buildOrderBy(sortBy, sortOrder),
      });
    }

    try {
      items = await this.syncStatuses(userId, items);
    } catch (e) {
      if (e instanceof BadGatewayException) {
        throw e;
      }
      throw new BadGatewayException({
        message: 'Failed to refresh ticket status from Jira',
        reason: e instanceof Error ? e.message : 'Unknown error',
      });
    }

    if (sortBy === 'status') {
      items = [...items].sort((a, b) => {
        const cmp = a.status.localeCompare(b.status);
        return sortOrder === 'asc' ? cmp : -cmp;
      });
    }

    return { items, total, page, limit };
  }

  async listComments(userId: string, ticketId: string) {
    const ticket = await this.findOwnedTicket(userId, ticketId);
    const auth = await this.jiraIntegration.getAuthForUser(userId);
    try {
      const comments = await this.jira.listIssueComments(auth, ticket.jiraIssueKey);
      return { comments };
    } catch (e) {
      if (e instanceof HttpException) {
        throw e;
      }
      throw new BadGatewayException({
        message: 'Failed to load comments from Jira',
        reason: e instanceof Error ? e.message : 'Unknown error',
      });
    }
  }

  async addComment(userId: string, ticketId: string, dto: CreateTicketCommentDto) {
    const ticket = await this.findOwnedTicket(userId, ticketId);
    const auth = await this.jiraIntegration.getAuthForUser(userId);
    try {
      const comment = await this.jira.addIssueComment(
        auth,
        ticket.jiraIssueKey,
        dto.body,
      );
      return comment;
    } catch (e) {
      if (e instanceof HttpException) {
        throw e;
      }
      throw new BadGatewayException({
        message: 'Failed to add comment in Jira',
        reason: e instanceof Error ? e.message : 'Unknown error',
      });
    }
  }

  async getById(userId: string, ticketId: string) {
    const ticket = await this.findOwnedTicket(userId, ticketId);

    const auth = await this.jiraIntegration.getAuthForUser(userId);
    try {
      const details = await this.jira.fetchIssue(auth, ticket.jiraIssueKey);
      if (details.status !== ticket.status) {
        await this.prisma.ticket.update({
          where: { id: ticket.id },
          data: { status: details.status },
        });
      }
      return {
        id: ticket.id,
        title: ticket.title,
        severity: ticket.severity,
        status: details.status,
        jiraUrl: ticket.jiraUrl,
        createdAt: ticket.createdAt,
        updatedAt: ticket.updatedAt,
        jiraIssueId: ticket.jiraIssueId,
        jiraIssueKey: ticket.jiraIssueKey,
        jiraProjectKey: ticket.jiraProjectKey,
        description: details.description,
        priority: details.priority,
        assignee: details.assignee,
        reporter: details.reporter,
        labels: details.labels,
        issueType: details.issueType,
        jiraCreatedAt: details.created,
        jiraUpdatedAt: details.updated,
      };
    } catch (e) {
      if (e instanceof HttpException) {
        throw e;
      }
      throw new BadGatewayException({
        message: 'Failed to load ticket details from Jira',
        reason: e instanceof Error ? e.message : 'Unknown error',
      });
    }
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

  private async syncStatuses(
    userId: string,
    items: Awaited<ReturnType<typeof this.prisma.ticket.findMany>>,
  ) {
    if (!items.length) {
      return items;
    }
    const auth = await this.jiraIntegration.getAuthForUser(userId);
    try {
      const statusMap = await this.jira.fetchIssueStatuses(
        auth,
        items.map((t) => t.jiraIssueKey),
      );
      return Promise.all(
        items.map(async (ticket) => {
          const status = statusMap.get(ticket.jiraIssueKey);
          if (status && status !== ticket.status) {
            return this.prisma.ticket.update({
              where: { id: ticket.id },
              data: { status },
            });
          }
          return ticket;
        }),
      );
    } catch (e) {
      throw new BadGatewayException({
        message: 'Failed to refresh ticket status from Jira',
        reason: e instanceof Error ? e.message : 'Unknown error',
      });
    }
  }
}