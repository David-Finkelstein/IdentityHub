import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { BlogDigestService } from './blog-digest.service';

@Injectable()
export class BlogDigestCron {
  constructor(
    private readonly digest: BlogDigestService,
    private readonly config: ConfigService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async handle() {
    if (this.config.get('ENABLE_BLOG_DIGEST_CRON') !== 'true') {
      return;
    }
    await this.digest.runOnce();
  }
}