import {
  BadGatewayException,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AxiosError } from 'axios';
import { mapAxiosJiraError } from './jira.errors';

function axiosError(status: number, data: unknown = {}) {
  return new AxiosError('fail', undefined, undefined, undefined, {
    status,
    data,
    statusText: '',
    headers: {},
    config: { headers: {} } as never,
  });
}

describe('mapAxiosJiraError', () => {
  it('wraps non-Axios failures as bad gateway', () => {
    const err = mapAxiosJiraError(new Error('network'));
    expect(err).toBeInstanceOf(BadGatewayException);
    expect(err.message).toContain('Jira API request failed');
  });

  it('maps 403 to unauthorized', () => {
    expect(mapAxiosJiraError(axiosError(403))).toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('uses Jira errorMessages when present', () => {
    const err = mapAxiosJiraError(
      axiosError(400, { errorMessages: ['Project SEC is archived'] }),
    );
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.message).toContain('Project SEC is archived');
  });

  it('falls back to generic bad request', () => {
    const err = mapAxiosJiraError(axiosError(422, {}));
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.message).toContain('Jira request failed');
  });

  it('maps 404 to not found', () => {
    expect(mapAxiosJiraError(axiosError(404))).toBeInstanceOf(NotFoundException);
  });
});