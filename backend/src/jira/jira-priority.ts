import { Severity } from '@prisma/client';

const SEVERITY_PRIORITY: Record<Severity, { name: string }> = {
  CRITICAL: { name: 'Highest' },
  HIGH: { name: 'High' },
  MEDIUM: { name: 'Medium' },
  LOW: { name: 'Low' },
};

export function severityToPriority(severity: Severity) {
  return SEVERITY_PRIORITY[severity];
}

export function severityLabels(severity: Severity) {
  return ['identityhub', 'nhi-finding', `severity-${severity.toLowerCase()}`];
}