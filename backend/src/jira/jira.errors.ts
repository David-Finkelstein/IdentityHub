import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  NotFoundException,
  PreconditionFailedException,
  UnauthorizedException,
} from '@nestjs/common';
import { AxiosError } from 'axios';

export class JiraNotConnectedException extends PreconditionFailedException {
  constructor() {
    super('Jira is not connected for this account');
  }
}

export function mapAxiosJiraError(error: unknown): HttpException {
  if (!(error instanceof AxiosError)) {
    return new BadGatewayException('Jira API request failed');
  }
  const status = error.response?.status;
  if (status === 401 || status === 403) {
    return new UnauthorizedException('Invalid Jira credentials');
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
  return new BadRequestException(
    (error.response?.data as { errorMessages?: string[] })?.errorMessages?.[0] ??
      'Jira request failed',
  );
}