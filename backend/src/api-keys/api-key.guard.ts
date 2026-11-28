import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiKeysService } from './api-keys.service';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly apiKeys: ApiKeysService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request & { apiKeyUserId?: string }>();
    const header = req.header('x-api-key');
    const record = await this.apiKeys.validateApiKey(header);
    if (!record) {
      throw new UnauthorizedException('Invalid or missing API key');
    }
    req.apiKeyUserId = record.userId;
    return true;
  }
}