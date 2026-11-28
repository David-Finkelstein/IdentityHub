import { Body, Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { ApiKeyGuard } from '../api-keys/api-key.guard';
import { Severity } from '@prisma/client';
import { TicketsService } from '../tickets/tickets.service';
import { PublicCreateTicketDto } from './dto/public-create-ticket.dto';

type ApiKeyRequest = Request & { apiKeyUserId: string };

@Controller('v1/tickets')
@UseGuards(ApiKeyGuard)
export class PublicTicketsController {
  constructor(private readonly tickets: TicketsService) {}

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post()
  @HttpCode(201)
  async create(@Req() req: ApiKeyRequest, @Body() dto: PublicCreateTicketDto) {
    const ticket = await this.tickets.create(req.apiKeyUserId, {
      ...dto,
      severity: dto.severity ?? Severity.MEDIUM,
    });
    return {
      id: ticket.id,
      jiraIssueKey: ticket.jiraIssueKey,
      jiraUrl: ticket.jiraUrl,
      title: ticket.title,
      severity: ticket.severity,
      status: ticket.status,
      createdAt: ticket.createdAt,
    };
  }
}