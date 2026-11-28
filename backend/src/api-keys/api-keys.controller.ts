import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { ApiKeysService } from './api-keys.service';
import { CreateApiKeyDto } from './dto/create-api-key.dto';

@Controller('api-keys')
@UseGuards(JwtAuthGuard)
export class ApiKeysController {
  constructor(private readonly apiKeys: ApiKeysService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.apiKeys.list(user.userId);
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateApiKeyDto) {
    const created = await this.apiKeys.create(user.userId, dto.name, dto.ttlDays);
    return {
      id: created.id,
      name: created.name,
      keyPrefix: created.keyPrefix,
      plaintextKey: created.plaintextKey,
      expiresAt: created.expiresAt,
      createdAt: created.createdAt,
    };
  }

  @Delete(':id')
  revoke(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.apiKeys.revoke(user.userId, id);
  }
}