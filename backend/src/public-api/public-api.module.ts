import { Module } from '@nestjs/common';
import { ApiKeysModule } from '../api-keys/api-keys.module';
import { TicketsModule } from '../tickets/tickets.module';
import { PublicTicketsController } from './public-tickets.controller';

@Module({
  imports: [ApiKeysModule, TicketsModule],
  controllers: [PublicTicketsController],
})
export class PublicApiModule {}