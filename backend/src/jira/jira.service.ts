import { Injectable } from '@nestjs/common';
import { Severity } from '@prisma/client';
import { AxiosInstance } from 'axios';
import { plainTextToAdf } from './jira.adf';
import { JiraHttpClient, JiraAuth } from './jira-http.client';
import { mapAxiosJiraError } from './jira.errors';
import { severityLabels, severityToPriority } from './jira-priority';

export type CreateJiraIssueInput = {
  projectKey: string;
  title: string;
  description: string;
  severity: Severity;
};

export type JiraIssueResult = {
  id: string;
  key: string;
  self: string;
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
      const { data } = await client.get('/project/search', {
        params: { maxResults: 100 },
      });
      return (data.values ?? []).map((p: { key: string; name: string }) => ({
        key: p.key,
        name: p.name,
      }));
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