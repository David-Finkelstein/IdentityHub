import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  NotFoundException,
  PreconditionFailedException,
} from '@nestjs/common';
import axios, { AxiosError } from 'axios';

export class JiraNotConnectedException extends PreconditionFailedException {
  constructor() {
    super('Jira is not connected for this account');
  }
}

export class JiraCredentialsException extends BadGatewayException {
  constructor() {
    super({
      message: 'Jira credentials are invalid or expired',
      code: 'jira_auth_failed',
    });
  }
}

export function includePriorityError(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  const errors = error.response?.data?.errors;
  return (
    !!errors &&
    typeof errors === 'object' &&
    Object.keys(errors as Record<string, string>).some((k) =>
      k.toLowerCase().includes('priority'),
    )
  );
}

export function mapAxiosJiraError(error: unknown): HttpException {
  if (!(error instanceof AxiosError)) {
    return new BadGatewayException('Jira API request failed');
  }
  if (error.code === 'ERR_FR_TOO_MANY_REDIRECTS') {
    return new BadRequestException('Jira URL redirect is not allowed');
  }
  const status = error.response?.status;
  if (status === 401 || status === 403) {
    return new JiraCredentialsException();
  }
  if (status === 404) {
    return new NotFoundException('Jira resource not found');
  }
  if (status === 429) {
    return new BadGatewayException('Jira rate limit exceeded');
  }
  if (status && status >= 500) {
    return new BadGatewayException('Jira API is unavailable');
  }
  return new BadRequestException('Jira request failed');
}