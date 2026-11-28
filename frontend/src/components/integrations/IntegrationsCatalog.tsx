import { Blocks, KeyRound, PlugZap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useApiKeyCount } from '../api-keys/api-keys-query';

type Row = {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'inactive' | 'roadmap';
  statusLabel: string;
  href?: string;
  icon: typeof PlugZap;
};

export function IntegrationsCatalog() {
  const { user } = useAuth();
  const { data: keyCount } = useApiKeyCount();
  const jiraConnected = user?.hasJiraIntegration;

  const rows: Row[] = [
    {
      id: 'jira',
      name: 'Atlassian Jira',
      description: 'Create issues, sync status, store encrypted API tokens.',
      status: jiraConnected ? 'active' : 'inactive',
      statusLabel: jiraConnected ? 'Connected' : 'Not connected',
      href: '#jira',
      icon: PlugZap,
    },
    {
      id: 'api-keys',
      name: 'REST API keys',
      description: 'Programmatic ticket creation via X-API-Key for scanners and CI.',
      status: (keyCount ?? 0) > 0 ? 'active' : 'inactive',
      statusLabel:
        keyCount === undefined
          ? '—'
          : keyCount > 0
            ? `${keyCount} active key${keyCount === 1 ? '' : 's'}`
            : 'No keys',
      href: '#api-keys',
      icon: KeyRound,
    },
    {
      id: 'roadmap',
      name: 'ServiceNow & Slack',
      description: 'Notifications and ITSM connectors (roadmap).',
      status: 'roadmap',
      statusLabel: 'Coming soon',
      href: '#roadmap',
      icon: Blocks,
    },
  ];

  return (
    <nav
      className="glass-panel p-4"
      aria-label="Available integrations"
    >
      <p className="label-text px-1">Directory</p>
      <ul className="mt-3 space-y-1">
        {rows.map((row) => {
          const Icon = row.icon;
          const inner = (
            <div className="flex items-center gap-3 rounded-xl px-3 py-3 transition hover:bg-white/[0.04]">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                <Icon className="h-4 w-4 text-[var(--color-accent)]" />
              </span>
              <CatalogRowText row={row} />
              <StatusDot status={row.status} />
            </div>
          );

          return (
            <li key={row.id}>
              {row.href ? (
                <a href={row.href} className="block text-inherit no-underline">
                  {inner}
                </a>
              ) : (
                <div className="opacity-75">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 px-1 text-xs text-[var(--color-muted)]">
        Quick open:{' '}
        <Link to="/integrations#api-keys" className="link-accent">
          API keys
        </Link>
      </p>
    </nav>
  );
}

function StatusDot({ status }: { status: Row['status'] }) {
  const colors = {
    active: 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]',
    inactive: 'bg-amber-400/80',
    roadmap: 'bg-white/30',
  };
  return (
    <span
      className={`h-2 w-2 shrink-0 rounded-full ${colors[status]}`}
      title={status}
    />
  );
}

function CatalogRowText({ row }: { row: Row }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-medium text-white">{row.name}</p>
        <span
          className={`rounded-full px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-wide ${
            row.status === 'active'
              ? 'bg-emerald-500/15 text-emerald-200'
              : row.status === 'inactive'
                ? 'bg-amber-500/10 text-amber-200'
                : 'bg-white/5 text-[var(--color-muted)]'
          }`}
        >
          {row.statusLabel}
        </span>
      </div>
      <p className="mt-0.5 text-xs text-[var(--color-muted)]">{row.description}</p>
    </div>
  );
}