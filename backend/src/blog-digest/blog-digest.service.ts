import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { PrismaService } from '../prisma/prisma.service';
import { JiraIntegrationService } from '../jira/jira-integration.service';
import { JiraService } from '../jira/jira.service';
import { Severity } from '@prisma/client';

const BLOG_URL = 'https://www.oasis.security/blog';

@Injectable()
export class BlogDigestService {
  private readonly logger = new Logger(BlogDigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jira: JiraService,
    private readonly jiraIntegration: JiraIntegrationService,
    private readonly config: ConfigService,
  ) {}

  async fetchLatestPost() {
    const { data: html } = await axios.get(BLOG_URL, { timeout: 15000 });
    const $ = cheerio.load(html);
    const link = $('article a[href], .post a[href], a[href*="/blog/"]')
      .first()
      .attr('href');
    const title =
      $('article h1, article h2, h1').first().text().trim() ||
      'Latest NHI Blog Post';
    if (!link) {
      throw new Error('Could not find blog post link');
    }
    const postUrl = link.startsWith('http')
      ? link
      : new URL(link, BLOG_URL).toString();
    const body = $('article').text().trim() || $.text().slice(0, 4000);
    return { postUrl, title, body };
  }

  async summarize(body: string, title: string) {
    const apiKey = this.config.get<string>('LLM_API_KEY');
    if (!apiKey) {
      return [
        `- ${title}`,
        '- Summary unavailable (LLM_API_KEY not configured).',
        '- See the linked post for full details.',
      ].join('\n');
    }
    const { data } = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content:
              'Summarize the NHI/security blog post as 3-5 concise bullet points.',
          },
          { role: 'user', content: body.slice(0, 12000) },
        ],
      },
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        timeout: 30000,
      },
    );
    return (data.choices?.[0]?.message?.content as string) ?? '';
  }

  async runOnce() {
    const userId = this.config.get<string>('BLOG_DIGEST_USER_ID');
    const projectKey = this.config.get<string>('BLOG_DIGEST_PROJECT_KEY');
    if (!userId || !projectKey) {
      this.logger.warn('BLOG_DIGEST_USER_ID or BLOG_DIGEST_PROJECT_KEY missing; skipping');
      return { skipped: true };
    }

    const post = await this.fetchLatestPost();
    const existing = await this.prisma.blogDigestLog.findUnique({
      where: { postUrl: post.postUrl },
    });
    if (existing) {
      this.logger.log(`Already processed ${post.postUrl}`);
      return { skipped: true, duplicate: true };
    }

    const summary = await this.summarize(post.body, post.title);
    const description = `${summary}\n\nSource: ${post.postUrl}`;
    const auth = await this.jiraIntegration.getAuthForUser(userId);
    const created = await this.jira.createIssue(auth, {
      projectKey,
      title: `[NHI Digest] ${post.title}`,
      description,
      severity: Severity.MEDIUM,
    });
    await this.prisma.blogDigestLog.create({
      data: {
        postUrl: post.postUrl,
        postTitle: post.title,
        jiraIssueKey: created.key,
      },
    });
    return { created: created.key };
  }
}