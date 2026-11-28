import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { isAxiosError } from 'axios';
import { ArrowRight, ExternalLink, LayoutList, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type PaginatedTickets } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';
import { SeverityBadge } from './severity';

type SortBy = 'createdAt' | 'severity' | 'status';

type Props = {
  projectKey: string;
};

export function RecentTicketsTable({ projectKey }: Props) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<SortBy>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [staleError, setStaleError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const projects = useQuery({
    queryKey: ['jira', 'projects'],
    queryFn: async () => {
      const { data } = await api.get<{ key: string; name: string }[]>('/jira/projects');
      return data;
    },
    enabled: !!user?.hasJiraIntegration,
    staleTime: 60_000,
  });

  const projectLabel =
    projects.data?.find((p) => p.key === projectKey)?.name ?? null;

  useEffect(() => {
    setPage(1);
    setStaleError(null);
  }, [projectKey]);

  const ticketsQuery = useQuery({
    queryKey: ['tickets', projectKey, page, sortBy, sortOrder],
    queryFn: async () => {
      try {
        const { data } = await api.get<PaginatedTickets>('/tickets', {
          params: { projectKey, page, limit: 10, sortBy, sortOrder },
        });
        setStaleError(null);
        return data;
      } catch (e) {
        if (isAxiosError(e) && e.response?.status === 502) {
          const reason =
            (e.response?.data as { message?: string; reason?: string })?.reason ??
            (e.response?.data as { message?: string })?.message ??
            'Jira unavailable';
          setStaleError(reason);
          const cached = queryClient.getQueryData<PaginatedTickets>([
            'tickets',
            projectKey,
            page,
            sortBy,
            sortOrder,
          ]);
          if (cached) return cached;
        }
        throw e;
      }
    },
    enabled: !!projectKey,
    placeholderData: keepPreviousData,
    retry: false,
  });

  const data = ticketsQuery.data;
  const isInitialLoading = ticketsQuery.isLoading && !data;
  const loadFailed = ticketsQuery.isError && !data;

  const loadErrorMessage =
    ticketsQuery.error && isAxiosError(ticketsQuery.error)
      ? ((ticketsQuery.error.response?.data as { message?: string })?.message ??
        'Failed to load tickets')
      : 'Failed to load tickets';

  const toggleSort = (col: SortBy) => {
    if (sortBy === col) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder(col === 'createdAt' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const scopeHint = !projectKey
    ? 'Select a project in the form to load tickets for that Jira space.'
    : projectLabel
      ? `${projectLabel} (${projectKey}) — statuses refresh from Jira on load and when you click Refresh.`
      : `${projectKey} — statuses refresh from Jira on load and when you click Refresh.`;

  return (
    <section className="glass-panel flex h-full flex-col p-6 lg:min-h-[28rem]">
      <div className="flex items-start justify-between gap-4 border-b border-white/8 pb-5">
        <div className="flex min-w-0 items-start gap-3">
          <div className="shrink-0 rounded-xl border border-cyan-400/25 bg-cyan-400/10 p-2.5">
            <LayoutList className="h-5 w-5 text-cyan-200" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="label-text">Pipeline</p>
            <h2 className="display-title mt-0.5 text-xl font-semibold text-white">
              Recent tickets · NHI Findings
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted)]">{scopeHint}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => ticketsQuery.refetch()}
          disabled={!projectKey}
          className="btn-ghost shrink-0 disabled:opacity-40"
        >
          <RefreshCw
            className={`h-4 w-4 ${ticketsQuery.isFetching ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

      {staleError && (
        <div
          className="alert-stale mt-4 flex flex-wrap items-center justify-between gap-2"
          role="alert"
        >
          <span>Stale · Failed to refresh from Jira ({staleError})</span>
          <button
            type="button"
            className="link-accent font-medium"
            onClick={() => ticketsQuery.refetch()}
          >
            Retry
          </button>
        </div>
      )}

      {loadFailed && (
        <div className="alert-error mt-4 flex flex-wrap items-center justify-between gap-2" role="alert">
          <span>{loadErrorMessage}</span>
          <button
            type="button"
            className="link-accent font-medium"
            onClick={() => ticketsQuery.refetch()}
          >
            Retry
          </button>
        </div>
      )}

      {!projectKey ? (
        <div className="mt-8 flex flex-1 flex-col items-center justify-center py-12 text-center">
          <p className="text-[var(--color-muted)]">No project selected yet</p>
          <p className="mt-2 max-w-sm text-sm text-[var(--color-muted)]">
            Pick a project above to see findings filed through IdentityHub for that key.
          </p>
        </div>
      ) : (
        <>
          <div
            className={`mt-4 flex-1 overflow-x-auto ${staleError ? 'opacity-75' : ''}`}
          >
            <table className="data-table">
              <colgroup>
                <col className="w-28" />
                <col />
                <col className="w-32" />
                <col className="w-28" />
                <col className="w-36" />
              </colgroup>
              <thead>
                <tr>
                  <th className="whitespace-nowrap">
                    <SortHeader
                      label="Severity"
                      active={sortBy === 'severity'}
                      order={sortOrder}
                      onClick={() => toggleSort('severity')}
                    />
                  </th>
                  <th>
                    <span className="data-table__th-label">Title</span>
                  </th>
                  <th className="whitespace-nowrap">
                    <SortHeader
                      label="Created"
                      active={sortBy === 'createdAt'}
                      order={sortOrder}
                      onClick={() => toggleSort('createdAt')}
                    />
                  </th>
                  <th className="whitespace-nowrap">
                    <SortHeader
                      label="Status"
                      active={sortBy === 'status'}
                      order={sortOrder}
                      onClick={() => toggleSort('status')}
                    />
                  </th>
                  <th className="whitespace-nowrap text-right">
                    <span className="data-table__th-label">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {isInitialLoading && <SkeletonRows />}
                {!isInitialLoading && !loadFailed && !data?.items.length && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center">
                      <p className="text-[var(--color-muted)]">No tickets yet for this project</p>
                      <button
                        type="button"
                        className="link-accent mt-3 text-sm font-medium"
                        onClick={() =>
                          document.getElementById('ticket-title-input')?.focus()
                        }
                      >
                        Create your first finding →
                      </button>
                    </td>
                  </tr>
                )}
                {data?.items.map((ticket) => (
                  <tr key={ticket.id}>
                    <td className="whitespace-nowrap align-middle">
                      <SeverityBadge severity={ticket.severity} />
                    </td>
                    <td className="max-w-[14rem] font-medium text-white sm:max-w-xs">
                      <span className="line-clamp-2">{ticket.title}</span>
                    </td>
                    <td
                      className="whitespace-nowrap text-[var(--color-muted)]"
                      title={new Date(ticket.createdAt).toLocaleString()}
                    >
                      {formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}
                    </td>
                    <td className="whitespace-nowrap align-middle">
                      <span className="pill-muted">{ticket.status}</span>
                    </td>
                    <td className="whitespace-nowrap align-middle text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <Link
                          to={`/tickets/${ticket.id}`}
                          className="btn-ghost inline-flex items-center gap-1 px-2 py-1 text-xs"
                          aria-label={`View in IdentityHub: ${ticket.title}`}
                        >
                          View
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        </Link>
                        <a
                          href={ticket.jiraUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="link-accent inline-flex items-center gap-1 text-xs font-medium"
                          aria-label={`Open in Jira: ${ticket.title}`}
                        >
                          Jira
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ticketsQuery.isFetching && data && (
              <div className="sr-only">
                <Loader2 data-testid="hidden-spinner" />
              </div>
            )}
          </div>

          {data && data.total > 0 && (
            <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-5 text-sm text-[var(--color-muted)]">
              <span>
                Rows {(data.page - 1) * data.limit + 1}–
                {Math.min(data.page * data.limit, data.total)} of {data.total} · sorted by{' '}
                {sortBy === 'createdAt' ? 'Created' : sortBy.charAt(0).toUpperCase() + sortBy.slice(1)}
                , {sortOrder === 'desc' ? 'newest first' : 'oldest first'}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="btn-ghost disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * data.limit >= data.total}
                  onClick={() => setPage((p) => p + 1)}
                  className="btn-ghost disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </footer>
          )}
        </>
      )}
    </section>
  );
}

function SortHeader({
  label,
  active,
  order,
  onClick,
}: {
  label: string;
  active: boolean;
  order: 'asc' | 'desc';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`data-table__sort-btn ${active ? 'data-table__sort-btn--active' : ''}`}
    >
      {label}
      {active && (
        <span className="text-[0.625rem] normal-case opacity-80" aria-hidden>
          {order === 'desc' ? '↓' : '↑'}
        </span>
      )}
    </button>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <tr key={i} data-testid="skeleton-row">
          <td>
            <div className="h-5 w-16 rounded-full shimmer" />
          </td>
          <td>
            <div className="h-4 w-48 rounded shimmer" />
          </td>
          <td>
            <div className="h-4 w-24 rounded shimmer" />
          </td>
          <td>
            <div className="h-5 w-20 rounded-full shimmer" />
          </td>
          <td>
            <div className="ml-auto h-8 w-28 rounded shimmer" />
          </td>
        </tr>
      ))}
    </>
  );
}