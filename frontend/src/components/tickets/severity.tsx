import type { Ticket } from '../../api/client';

const SEVERITY_CLASS: Record<Ticket['severity'], string> = {
  CRITICAL: 'severity-pill-critical',
  HIGH: 'severity-pill-high',
  MEDIUM: 'severity-pill-medium',
  LOW: 'severity-pill-low',
};

export function SeverityBadge({ severity }: { severity: Ticket['severity'] }) {
  const label = severity.charAt(0) + severity.slice(1).toLowerCase();
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${SEVERITY_CLASS[severity]}`}
    >
      {label}
    </span>
  );
}