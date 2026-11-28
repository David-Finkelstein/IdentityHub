import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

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

export type PaginatedTickets = {
  items: Ticket[];
  total: number;
  page: number;
  limit: number;
};