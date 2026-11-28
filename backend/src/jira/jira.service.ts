import { Injectable } from '@nestjs/common';
import { Severity } from '@prisma/client';
import { AxiosInstance } from 'axios';
import { adfToPlainText, plainTextToAdf } from './jira.adf';
import { JiraHttpClient, JiraAuth } from './jira-http.client';
import { mapAxiosJiraError } from './jira.errors';
import { severityLabels, severityToPriority } from './jira-priority';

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
    const maxResults = 50;

    for (;;) {
      const { data } = await client.get('/project/search', {
        params: { startAt, maxResults, ...extraParams },
      });
      const page = (data.values ?? []) as { key: string; name: string }[];
      for (const project of page) {
        collected.push({ key: project.key, name: project.name });
      }
      const total = typeof data.total === 'number' ? data.total : undefined;
      if (
        page.length === 0 ||
        data.isLast === true ||
        (total !== undefined && startAt + page.length >= total)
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
      const description =
        f.description == null
          ? null
          : typeof f.description === 'string'
            ? f.description
            : adfToPlainText(f.description).trim() || null;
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
            body:
              comment.body == null
                ? ''
                : typeof comment.body === 'string'
                  ? comment.body
                  : adfToPlainText(comment.body).trim(),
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
        body:
          data.body == null
            ? body.trim()
            : typeof data.body === 'string'
              ? data.body
              : adfToPlainText(data.body).trim() || body.trim(),
        created: data.created ?? new Date().toISOString(),
        updated: data.updated ?? data.created ?? new Date().toISOString(),
      };
    } catch (e) {
      throw mapAxiosJiraError(e);
    }
  }

  async fetchIssueStatuses(auth: JiraAuth, issueKeys: string[]) {
    if (!issueKeys.length) {
      return new Map<string, string>();
    }
    const client = this.client(auth);
    const jql = `issuekey in (${issueKeys.map((k) => `"${k}"`).join(',')})`;
    try {
      const { data } = await client.post('/search/jql', {
        jql,
        maxResults: issueKeys.length,
        fields: ['status'],
      });
      const map = new Map<string, string>();
      for (const issue of data.issues ?? []) {
        map.set(issue.key, issue.fields?.status?.name ?? 'Unknown');
      }
      return map;
    } catch (e) {
      throw mapAxiosJiraError(e);
    }
  }

  buildIssueUrl(siteUrl: string, issueKey: string) {
    const base = siteUrl.replace(/\/$/, '');
    return `${base}/browse/${issueKey}`;
  }
}

function includePriorityError(error: unknown): boolean {
  if (!(error instanceof Object)) return false;
  const axiosErr = error as { response?: { data?: { errors?: Record<string, string> } } };
  const errors = axiosErr.response?.data?.errors;
  return !!errors && Object.keys(errors).some((k) => k.toLowerCase().includes('priority'));
}