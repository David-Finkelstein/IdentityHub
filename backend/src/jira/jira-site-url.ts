import { BadRequestException } from '@nestjs/common';
import { isIP } from 'net';

const DEFAULT_ALLOWED_HOST_SUFFIXES = ['.atlassian.net', '.jira.com'];

function allowedHostSuffixes(): string[] {
  const extra = process.env.JIRA_ALLOWED_HOST_SUFFIXES;
  const fromEnv = extra
    ? extra.split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  return [...DEFAULT_ALLOWED_HOST_SUFFIXES, ...fromEnv];
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  const ipVersion = isIP(hostname);
  if (ipVersion === 4) {
    const parts = hostname.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 0) return true;
  }
  if (ipVersion === 6) {
    const n = lower.replace(/^\[|\]$/g, '');
    if (n === '::1' || n.startsWith('fe80:') || n.startsWith('fc') || n.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

function hostAllowed(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  const suffixes = allowedHostSuffixes();
  return suffixes.some(
    (suffix) => lower === suffix.slice(1) || lower.endsWith(suffix),
  );
}

/** Normalize and validate a Jira Cloud / Server base URL (SSRF hardening). */
export function assertAllowedJiraSiteUrl(siteUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(siteUrl);
  } catch {
    throw new BadRequestException('Invalid Jira site URL');
  }
  if (parsed.username || parsed.password) {
    throw new BadRequestException('Jira site URL must not include credentials');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new BadRequestException('Jira site URL must use HTTP or HTTPS');
  }
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd && parsed.protocol !== 'https:') {
    throw new BadRequestException('Jira site URL must use HTTPS in production');
  }
  if (isPrivateOrLocalHost(parsed.hostname)) {
    throw new BadRequestException('Jira site URL host is not allowed');
  }
  if (!hostAllowed(parsed.hostname)) {
    throw new BadRequestException(
      'Jira site URL must be a recognized Atlassian host',
    );
  }
  return `${parsed.protocol}//${parsed.hostname}${parsed.port && parsed.port !== '443' && parsed.port !== '80' ? `:${parsed.port}` : ''}`;
}

export function isAllowedJiraBrowseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    assertAllowedJiraSiteUrl(`${parsed.protocol}//${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}`);
    return true;
  } catch {
    return false;
  }
}