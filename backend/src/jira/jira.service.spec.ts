import { Severity } from '@prisma/client';
import { AxiosError } from 'axios';
import { adfToPlainText, plainTextToAdf } from './jira.adf';
import { mapAxiosJiraError } from './jira.errors';
import { severityLabels, severityToPriority } from './jira-priority';
import { JiraHttpClient } from './jira-http.client';
import { JiraService } from './jira.service';

describe('JiraService', () => {
  const service = new JiraService(new JiraHttpClient());

  it('round-trips plain text through ADF', () => {
    const adf = plainTextToAdf('line one\nline two');
    expect(adfToPlainText(adf).trim()).toBe('line one\nline two');
  });

  it('builds ADF document from plain text', () => {
    const adf = plainTextToAdf('line one\nline two');
    expect(adf).toEqual({
      type: 'doc',
      version: 1,
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'line one' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'line two' }] },
      ],
    });
  });

  it('maps severity to priority', () => {
    expect(severityToPriority(Severity.CRITICAL)).toEqual({ name: 'Highest' });
    expect(severityToPriority(Severity.LOW)).toEqual({ name: 'Low' });
  });

  it('builds create payload with priority', () => {
    const payload = service.buildCreatePayload(
      {
        projectKey: 'SEC',
        title: 'Test',
        description: 'details',
        severity: Severity.HIGH,
      },
      true,
    );
    expect(payload.fields.priority).toEqual({ name: 'High' });
    expect(payload.fields.labels).toContain('severity-high');
  });

  it('omits priority when fallback requested', () => {
    const payload = service.buildCreatePayload(
      {
        projectKey: 'SEC',
        title: 'Test',
        description: 'details',
        severity: Severity.MEDIUM,
      },
      false,
    );
    expect(payload.fields.priority).toBeUndefined();
  });

  it('includes assignee when account id provided', () => {
    const payload = service.buildCreatePayload({
      projectKey: 'SEC',
      title: 'Test',
      description: 'details',
      severity: Severity.LOW,
      assigneeAccountId: 'acc-123',
    });
    expect(payload.fields.assignee).toEqual({ accountId: 'acc-123' });
  });

  it('builds browse URL without trailing slash on site', () => {
    expect(
      service.buildIssueUrl('https://example.atlassian.net/', 'SEC-42'),
    ).toBe('https://example.atlassian.net/browse/SEC-42');
  });

  it('adds severity labels on create payload', () => {
    const payload = service.buildCreatePayload(
      {
        projectKey: 'SEC',
        title: 'Test',
        description: 'details',
        severity: Severity.CRITICAL,
      },
      true,
    );
    expect(payload.fields.labels).toEqual(severityLabels(Severity.CRITICAL));
  });

  it.each([
    [401, 'Jira credentials are invalid'],
    [404, 'Jira resource not found'],
    [429, 'Jira rate limit exceeded'],
    [503, 'Jira API is unavailable'],
  ])('maps Jira HTTP %s', (status, message) => {
    const error = new AxiosError('fail', undefined, undefined, undefined, {
      status,
      data: {},
      statusText: '',
      headers: {},
      config: { headers: {} } as never,
    });
    expect(mapAxiosJiraError(error).message).toContain(message);
  });
});