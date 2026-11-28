import { Injectable } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';

export type JiraAuth = {
  siteUrl: string;
  email: string;
  apiToken: string;
};

@Injectable()
export class JiraHttpClient {
  create(auth: JiraAuth): AxiosInstance {
    const baseURL = auth.siteUrl.replace(/\/$/, '');
    return axios.create({
      baseURL: `${baseURL}/rest/api/3`,
      auth: { username: auth.email, password: auth.apiToken },
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      timeout: 15000,
    });
  }
}