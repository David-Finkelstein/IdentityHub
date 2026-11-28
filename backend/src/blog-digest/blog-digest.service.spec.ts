import { BlogDigestService } from './blog-digest.service';

jest.mock('axios');

describe('BlogDigestService', () => {
  const prisma = {
    blogDigestLog: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };
  const jira = { createIssue: jest.fn() };
  const jiraIntegration = {
    getAuthForUser: jest.fn().mockResolvedValue({
      siteUrl: 'https://x.atlassian.net',
      email: 'a@b.com',
      apiToken: 't',
    }),
  };
  const config = {
    get: jest.fn((key: string) => {
      if (key === 'BLOG_DIGEST_USER_ID') return 'user-1';
      if (key === 'BLOG_DIGEST_PROJECT_KEY') return 'SEC';
      return undefined;
    }),
  };

  const service = new BlogDigestService(
    prisma as never,
    jira as never,
    jiraIntegration as never,
    config as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('skips duplicate posts', async () => {
    jest.spyOn(service, 'fetchLatestPost').mockResolvedValue({
      postUrl: 'https://example.com/post',
      title: 'Post',
      body: 'content',
    });
    prisma.blogDigestLog.findUnique.mockResolvedValue({ id: '1' });
    const result = await service.runOnce();
    expect(result.duplicate).toBe(true);
    expect(jira.createIssue).not.toHaveBeenCalled();
  });

  it('creates ticket for new posts', async () => {
    jest.spyOn(service, 'fetchLatestPost').mockResolvedValue({
      postUrl: 'https://example.com/new',
      title: 'New Post',
      body: 'content',
    });
    jest.spyOn(service, 'summarize').mockResolvedValue('- bullet');
    prisma.blogDigestLog.findUnique.mockResolvedValue(null);
    jira.createIssue.mockResolvedValue({ key: 'SEC-2', id: '2', self: '' });
    await service.runOnce();
    expect(jira.createIssue).toHaveBeenCalled();
    expect(prisma.blogDigestLog.create).toHaveBeenCalled();
  });
});