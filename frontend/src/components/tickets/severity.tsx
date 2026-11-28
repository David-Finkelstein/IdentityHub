import { Ticket } from '../../api/client';

export function SeverityBadge({ severity }: { severity: Ticket['severity'] }) {
  const styles: Record<Ticket['severity'], string> = {
    CRITICAL: 'bg-red-100 text-red-800',
    HIGH: 'bg-amber-100 text-amber-900',
    MEDIUM: 'bg-slate-200 text-slate-800',
    LOW: 'bg-sky-100 text-sky-900',
  };
  const label = severity.charAt(0) + severity.slice(1).toLowerCase();
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[severity]}`}>
      {label}
    </span>
  );
}