import axios, { isAxiosError } from 'axios';

const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export const apiOrigin = baseURL.replace(/\/$/, '');
export const swaggerDocsUrl = `${apiOrigin}/api/docs`;

export const api = axios.create({
  baseURL: `${baseURL}/api`,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

export type MeResponse = {
  id: string;
  email: string;
  name: string | null;
  hasJiraIntegration: boolean;
  jiraSiteUrl?: string | null;
  jiraEmail?: string | null;
};

export type Ticket = {
  id: string;
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  status: string;
  jiraUrl: string;
  createdAt: string;
};

export const TICKET_SEVERITIES = [
  'CRITICAL',
  'HIGH',
  'MEDIUM',
  'LOW',
] as const satisfies readonly Ticket['severity'][];

export type PaginatedTickets = {
  items: Ticket[];
  total: number;
  page: number;
  limit: number;
  jiraStale?: boolean;
};

export function getApiErrorMessage(error: unknown, fallback = 'Request failed'): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string; errors?: Record<string, string> };
    if (data?.message) return data.message;
    const firstField = data?.errors && Object.values(data.errors)[0];
    if (firstField) return firstField;
  }
  return fallback;
}

export type TicketComment = {
  id: string;
  authorDisplayName: string;
  body: string;
  created: string;
  updated: string;
};

export type TicketDetail = Ticket & {
  jiraStale?: boolean;
  updatedAt: string;
  jiraIssueId: string;
  jiraIssueKey: string;
  jiraProjectKey: string;
  description: string | null;
  priority: string | null;
  assignee: { accountId: string; displayName: string } | null;
  reporter: { displayName: string } | null;
  labels: string[];
  issueType: string;
  jiraCreatedAt: string;
  jiraUpdatedAt: string;
};