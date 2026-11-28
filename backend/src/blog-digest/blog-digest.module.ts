import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { JiraModule } from '../jira/jira.module';
import { BlogDigestCron } from './blog-digest.cron';
import { BlogDigestService } from './blog-digest.service';

@Module({
  imports: [ScheduleModule.forRoot(), JiraModule],
  providers: [BlogDigestService, BlogDigestCron],
  exports: [BlogDigestService],
})
export class BlogDigestModule {}