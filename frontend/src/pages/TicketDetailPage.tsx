import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import { ArrowLeft, ExternalLink, Loader2 } from 'lucide-react';
import { isAxiosError } from 'axios';
import { Link, useParams } from 'react-router-dom';
import { api, getApiErrorMessage, type TicketDetail } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { TicketComments } from '../components/tickets/TicketComments';
import { SeverityBadge } from '../components/tickets/severity';

function isSafeJiraBrowseUrl(url: string, userSiteUrl?: string | null) {
  if (!url || url.startsWith('pending:')) {
    return false;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    if (userSiteUrl) {
      const site = new URL(userSiteUrl);
      return parsed.hostname === site.hostname;
    }
    return parsed.hostname.endsWith('.atlassian.net') || parsed.hostname.endsWith('.jira.com');
  } catch {
    return false;
  }
}

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ['ticket', id],
    queryFn: async () => {
      const { data } = await api.get<TicketDetail>(`/tickets/${id}`);
      return data;
    },
    enabled: !!id,
    retry: false,
  });

  if (!id) {
    return (
      <p className="text-sm text-[var(--color-muted)]" role="alert">
        Missing ticket id.
      </p>
    );
  }

  if (query.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-[var(--color-muted)]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
        Loading ticket…
      </div>
    );
  }

  if (query.isError) {
    const message = getApiErrorMessage(query.error, 'Could not load ticket');
    const status = isAxiosError(query.error) ? query.error.response?.status : undefined;
    return (
      <div className="space-y-4">
        <BackLink />
        <div className="alert-stale" role="alert">
          <p className="font-medium text-white">
            {status === 404 ? 'Ticket not found' : 'Failed to load ticket'}
          </p>
          <p className="mt-1 text-sm">{message}</p>
          <button type="button" className="link-accent mt-3 text-sm font-medium" onClick={() => query.refetch()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const ticket = query.data;
  if (!ticket) {
    return null;
  }

  const showJiraLink = isSafeJiraBrowseUrl(ticket.jiraUrl, user?.jiraSiteUrl);

  return (
    <div className="space-y-6">
      <BackLink />

      {ticket.jiraStale && (
        <div className="alert-stale" role="status">
          Cached ticket snapshot · reconnect Jira or retry for live fields.
        </div>
      )}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="label-text">Jira ticket</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span className="pill-muted font-mono text-sm">{ticket.jiraIssueKey}</span>
            <SeverityBadge severity={ticket.severity} />
            <span className="pill-muted">{ticket.status}</span>
          </div>
          <h1 className="display-title mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {ticket.title}
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Project {ticket.jiraProjectKey} · {ticket.issueType}
          </p>
        </div>
        {showJiraLink ? (
          <a
            href={ticket.jiraUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary inline-flex shrink-0 items-center gap-2"
          >
            Open in Jira
            <ExternalLink className="h-4 w-4" />
          </a>
        ) : null}
      </header>

      <section className="glass-panel p-6">
        <h2 className="text-sm font-medium text-white">Description</h2>
        {ticket.description ? (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-muted)]">
            {ticket.description}
          </p>
        ) : (
          <p className="mt-3 text-sm text-[var(--color-muted)]">No description in Jira.</p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <DetailCard title="Assignment">
          <dl className="space-y-3 text-sm">
            <DetailRow label="Assignee" value={ticket.assignee?.displayName ?? 'Unassigned'} />
            <DetailRow label="Reporter" value={ticket.reporter?.displayName ?? '—'} />
            <DetailRow label="Priority" value={ticket.priority ?? '—'} />
          </dl>
        </DetailCard>

        <DetailCard title="Timestamps">
          <dl className="space-y-3 text-sm">
            <DetailRow
              label="Filed in IdentityHub"
              value={formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}
              title={format(new Date(ticket.createdAt), 'PPpp')}
            />
            <DetailRow
              label="Last updated in Jira"
              value={
                ticket.jiraUpdatedAt
                  ? formatDistanceToNow(new Date(ticket.jiraUpdatedAt), { addSuffix: true })
                  : '—'
              }
              title={ticket.jiraUpdatedAt ? format(new Date(ticket.jiraUpdatedAt), 'PPpp') : undefined}
            />
            <DetailRow
              label="Created in Jira"
              value={
                ticket.jiraCreatedAt
                  ? format(new Date(ticket.jiraCreatedAt), 'PPpp')
                  : '—'
              }
            />
          </dl>
        </DetailCard>
      </div>

      {ticket.labels.length > 0 && (
        <DetailCard title="Labels">
          <ul className="flex flex-wrap gap-2">
            {ticket.labels.map((label) => (
              <li key={label} className="pill-muted text-xs">
                {label}
              </li>
            ))}
          </ul>
        </DetailCard>
      )}

      <TicketComments ticketId={ticket.id} />
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/" className="btn-ghost inline-flex items-center gap-2 text-sm">
      <ArrowLeft className="h-4 w-4" />
      Back to dashboard
    </Link>
  );
}

function DetailCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="glass-panel p-6">
      <h2 className="text-sm font-medium text-white">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function DetailRow({
  label,
  value,
  title,
}: {
  label: string;
  value: string;
  title?: string;
}) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
      <dt className="text-[var(--color-muted)]">{label}</dt>
      <dd className="font-medium text-white" title={title}>
        {value}
      </dd>
    </div>
  );
}