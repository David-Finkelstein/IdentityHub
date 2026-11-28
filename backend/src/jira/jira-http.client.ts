import { Injectable } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { assertAllowedJiraSiteUrl } from './jira-site-url';

export type JiraAuth = {
  siteUrl: string;
  email: string;
  apiToken: string;
};

@Injectable()
export class JiraHttpClient {
  private readonly clients = new Map<string, AxiosInstance>();

  create(auth: JiraAuth): AxiosInstance {
    const safeBase = assertAllowedJiraSiteUrl(auth.siteUrl);
    const cacheKey = `${safeBase}|${auth.email}|${auth.apiToken}`;
    const existing = this.clients.get(cacheKey);
    if (existing) {
      return existing;
    }
    const baseURL = safeBase.replace(/\/$/, '');
    const client = axios.create({
      baseURL: `${baseURL}/rest/api/3`,
      auth: { username: auth.email, password: auth.apiToken },
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      timeout: 15000,
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 300,
    });
    this.clients.set(cacheKey, client);
    return client;
  }
}