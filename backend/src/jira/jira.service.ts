import { Injectable } from '@nestjs/common';
import { Severity } from '@prisma/client';
import { AxiosInstance } from 'axios';
import { normalizeJiraBody, plainTextToAdf } from './jira.adf';
import { JiraHttpClient, JiraAuth } from './jira-http.client';
import {
  includePriorityError,
  mapAxiosJiraError,
} from './jira.errors';
import {
  JIRA_MAX_PROJECT_PAGES,
  JIRA_PAGE_SIZE,
  shouldStopPagination,
} from './jira-pagination';
import { severityLabels, severityToPriority } from './jira-priority';

const JIRA_STATUS_BATCH = 50;

export type JiraAssignableUser = {
  accountId: string;
  displayName: string;
  emailAddress?: string;
};

export type CreateJiraIssueInput = {
  projectKey: string;
  title: string;
  description: string;
  severity: Severity;
  assigneeAccountId?: string;
};

export type JiraIssueResult = {
  id: string;
  key: string;
  self: string;
};

export type IssueStatusLookup = {
  key: string;
  jiraIssueId?: string;
};

export type JiraIssueComment = {
  id: string;
  authorDisplayName: string;
  body: string;
  created: string;
  updated: string;
};

export type JiraIssueDetails = {
  summary: string;
  description: string | null;
  status: string;
  priority: string | null;
  assignee: { accountId: string; displayName: string } | null;
  reporter: { displayName: string } | null;
  labels: string[];
  issueType: string;
  projectKey: string;
  created: string;
  updated: string;
};

@Injectable()
export class JiraService {
  constructor(private readonly httpFactory: JiraHttpClient) {}

  private client(auth: JiraAuth): AxiosInstance {
    return this.httpFactory.create(auth);
  }

  async verifyCredentials(auth: JiraAuth) {
    const client = this.client(auth);
    try {
      await client.get('/myself');
    } catch (e) {
      throw mapAxiosJiraError(e);
    }
  }

  async listProjects(auth: JiraAuth) {
    const client = this.client(auth);
    try {
      let collected = await this.fetchAllProjects(client, { action: 'create' });
      if (collected.length === 0) {
        collected = await this.fetchAllProjects(client, {});
      }
      return collected.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      );
    } catch (e) {
      throw mapAxiosJiraError(e);
    }
  }

  private async fetchAllProjects(
    client: AxiosInstance,
    extraParams: Record<string, string>,
  ) {
    const collected: { key: string; name: string }[] = [];
    let startAt = 0;
    const maxResults = JIRA_PAGE_SIZE;
    let pageCount = 0;

    for (;;) {
      const { data } = await client.get('/project/search', {
        params: { startAt, maxResults, ...extraParams },
      });
      const page = (data.values ?? []) as { key: string; name: string }[];
      for (const project of page) {
        collected.push({ key: project.key, name: project.name });
      }
      const total = typeof data.total === 'number' ? data.total : undefined;
      pageCount += 1;
      if (
        shouldStopPagination(
          page.length,
          maxResults,
          startAt,
          total,
          data.isLast,
        ) ||
        pageCount >= JIRA_MAX_PROJECT_PAGES
      ) {
        break;
      }
      startAt += page.length;
    }

    return collected;
  }

  async listAssignableUsers(auth: JiraAuth, projectKey: string): Promise<JiraAssignableUser[]> {
    const client = this.client(auth);
    const maxResults = 50;
    const collected: JiraAssignableUser[] = [];
    let startAt = 0;

    try {
      for (;;) {
        const { data } = await client.get<JiraAssignableUser[]>('/user/assignable/search', {
          params: { project: projectKey, startAt, maxResults },
        });
        const page = Array.isArray(data) ? data : [];
        for (const user of page) {
          if (user.accountId && user.displayName) {
            collected.push({
              accountId: user.accountId,
              displayName: user.displayName,
              emailAddress: user.emailAddress,
            });
          }
        }
        if (page.length < maxResults) {
          break;
        }
        startAt += page.length;
        if (startAt >= 500) {
          break;
        }
      }
      return collected.sort((a, b) =>
        a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }),
      );
    } catch (e) {
      throw mapAxiosJiraError(e);
    }
  }

  buildCreatePayload(input: CreateJiraIssueInput, includePriority = true) {
    const fields: Record<string, unknown> = {
      project: { key: input.projectKey },
      summary: input.title,
      description: plainTextToAdf(input.description),
      issuetype: { name: 'Task' },
      labels: severityLabels(input.severity),
    };
    if (includePriority) {
      fields.priority = severityToPriority(input.severity);
    }
    if (input.assigneeAccountId) {
      fields.assignee = { accountId: input.assigneeAccountId };
    }
    return { fields };
  }

  async createIssue(auth: JiraAuth, input: CreateJiraIssueInput): Promise<JiraIssueResult> {
    const client = this.client(auth);
    try {
      const { data } = await client.post('/issue', this.buildCreatePayload(input, true));
      return { id: data.id, key: data.key, self: data.self };
    } catch (e) {
      const err = mapAxiosJiraError(e);
      if (includePriorityError(e)) {
        try {
          const { data } = await client.post(
            '/issue',
            this.buildCreatePayload(input, false),
          );
          return { id: data.id, key: data.key, self: data.self };
        } catch (retryErr) {
          throw mapAxiosJiraError(retryErr);
        }
      }
      throw err;
    }
  }

  async fetchIssue(auth: JiraAuth, issueKey: string): Promise<JiraIssueDetails> {
    const client = this.client(auth);
    const fields = [
      'summary',
      'description',
      'status',
      'priority',
      'assignee',
      'reporter',
      'labels',
      'issuetype',
      'project',
      'created',
      'updated',
    ].join(',');
    try {
      const { data } = await client.get(`/issue/${encodeURIComponent(issueKey)}`, {
        params: { fields },
      });
      const f = data.fields ?? {};
      const description = (() => {
        const text = normalizeJiraBody(f.description);
        return text.length > 0 ? text : null;
      })();
      return {
        summary: f.summary ?? '',
        description,
        status: f.status?.name ?? 'Unknown',
        priority: f.priority?.name ?? null,
        assignee: f.assignee?.accountId
          ? {
              accountId: f.assignee.accountId,
              displayName: f.assignee.displayName ?? 'Unknown',
            }
          : null,
        reporter: f.reporter?.displayName
          ? { displayName: f.reporter.displayName }
          : null,
        labels: Array.isArray(f.labels) ? f.labels : [],
        issueType: f.issuetype?.name ?? 'Task',
        projectKey: f.project?.key ?? issueKey.split('-')[0] ?? '',
        created: f.created ?? data.created ?? '',
        updated: f.updated ?? data.updated ?? '',
      };
    } catch (e) {
      throw mapAxiosJiraError(e);
    }
  }

  async listIssueComments(
    auth: JiraAuth,
    issueKey: string,
  ): Promise<JiraIssueComment[]> {
    const client = this.client(auth);
    const collected: JiraIssueComment[] = [];
    let startAt = 0;
    const maxResults = 50;

    try {
      for (;;) {
        const { data } = await client.get(
          `/issue/${encodeURIComponent(issueKey)}/comment`,
          {
            params: { startAt, maxResults, orderBy: 'created' },
          },
        );
        const page = (data.comments ?? []) as {
          id: string;
          author?: { displayName?: string };
          body?: unknown;
          created?: string;
          updated?: string;
        }[];
        for (const comment of page) {
          if (!comment.id) {
            continue;
          }
          collected.push({
            id: comment.id,
            authorDisplayName: comment.author?.displayName ?? 'Unknown',
            body: normalizeJiraBody(comment.body),
            created: comment.created ?? '',
            updated: comment.updated ?? comment.created ?? '',
          });
        }
        const total = typeof data.total === 'number' ? data.total : undefined;
        if (
          page.length === 0 ||
          page.length < maxResults ||
          (total !== undefined && startAt + page.length >= total)
        ) {
          break;
        }
        startAt += page.length;
        if (startAt >= 500) {
          break;
        }
      }
      return collected;
    } catch (e) {
      throw mapAxiosJiraError(e);
    }
  }

  async addIssueComment(
    auth: JiraAuth,
    issueKey: string,
    body: string,
  ): Promise<JiraIssueComment> {
    const client = this.client(auth);
    try {
      const { data } = await client.post(
        `/issue/${encodeURIComponent(issueKey)}/comment`,
        { body: plainTextToAdf(body) },
      );
      return {
        id: data.id,
        authorDisplayName: data.author?.displayName ?? 'Unknown',
        body: normalizeJiraBody(data.body) || body.trim(),
        created: data.created ?? new Date().toISOString(),
        updated: data.updated ?? data.created ?? new Date().toISOString(),
      };
    } catch (e) {
      throw mapAxiosJiraError(e);
    }
  }

  async fetchIssueStatuses(auth: JiraAuth, issues: IssueStatusLookup[]) {
    const uniqueKeys = [
      ...new Set(
        issues.map((i) => i.key).filter((k) => k.length > 0 && !k.startsWith('pending:')),
      ),
    ];
    if (!uniqueKeys.length) {
      return new Map<string, string>();
    }
    const client = this.client(auth);
    const map = new Map<string, string>();
    const reconcileIdByKey = new Map<string, number>();
    for (const issue of issues) {
      const reconcileId = this.parseReconcileIssueId(issue.jiraIssueId);
      if (reconcileId !== null) {
        reconcileIdByKey.set(issue.key, reconcileId);
      }
    }
    try {
      for (let i = 0; i < uniqueKeys.length; i += JIRA_STATUS_BATCH) {
        const batch = uniqueKeys.slice(i, i + JIRA_STATUS_BATCH);
        const reconcileIssues = batch
          .map((key) => reconcileIdByKey.get(key))
          .filter((id): id is number => id !== undefined);
        const jql = `issuekey in (${batch.map((k) => `"${k}"`).join(',')})`;
        const body: {
          jql: string;
          maxResults: number;
          fields: string[];
          reconcileIssues?: number[];
        } = {
          jql,
          maxResults: batch.length,
          fields: ['status'],
        };
        if (reconcileIssues.length > 0) {
          body.reconcileIssues = reconcileIssues;
        }
        const { data } = await client.post('/search/jql', body);
        for (const issue of data.issues ?? []) {
          map.set(issue.key, issue.fields?.status?.name ?? 'Unknown');
        }
      }
      const missingKeys = uniqueKeys.filter((key) => !map.has(key));
      for (const key of missingKeys) {
        try {
          const status = await this.fetchIssueStatusName(client, key);
          map.set(key, status);
        } catch {
          // Search + direct fetch both failed; caller marks row stale.
        }
      }
      return map;
    } catch (e) {
      throw mapAxiosJiraError(e);
    }
  }

  private parseReconcileIssueId(jiraIssueId?: string): number | null {
    if (!jiraIssueId || jiraIssueId.startsWith('pending:')) {
      return null;
    }
    const id = Number(jiraIssueId);
    if (!Number.isInteger(id) || id <= 0) {
      return null;
    }
    return id;
  }

  private async fetchIssueStatusName(
    client: AxiosInstance,
    issueKey: string,
  ): Promise<string> {
    const { data } = await client.get(`/issue/${encodeURIComponent(issueKey)}`, {
      params: { fields: 'status' },
    });
    return data.fields?.status?.name ?? 'Unknown';
  }

  buildIssueUrl(siteUrl: string, issueKey: string) {
    const base = siteUrl.replace(/\/$/, '');
    return `${base}/browse/${issueKey}`;
  }
}