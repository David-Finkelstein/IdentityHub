import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { Loader2, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import { api, type PaginatedTickets } from '../../api/client';
import { SeverityBadge } from './severity';

type SortBy = 'createdAt' | 'severity' | 'status';

type Props = {
  projectKey: string;
};

export function RecentTicketsTable({ projectKey }: Props) {
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<SortBy>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [staleError, setStaleError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const query = useQuery({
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

  const data = query.data;
  const isInitialLoading = query.isLoading && !data;

  const toggleSort = (col: SortBy) => {
    if (sortBy === col) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder(col === 'createdAt' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  if (!projectKey) {
    return (
      <p className="text-sm text-[var(--color-muted)]">Select a project to view recent tickets.</p>
    );
  }

  return (
    <section className="glass-panel p-6 lg:min-h-[28rem]">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="label-text">Pipeline</p>
          <h2 className="display-title mt-1 text-xl font-semibold text-white">
            Recent tickets · NHI Findings
          </h2>
        </div>
        <button type="button" onClick={() => query.refetch()} className="btn-ghost">
          <RefreshCw className={`h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {staleError && (
        <div className="alert-stale mt-4 flex flex-wrap items-center justify-between gap-2" role="alert">
          <span>Stale · Failed to refresh from Jira ({staleError})</span>
          <button type="button" className="link-accent font-medium" onClick={() => query.refetch()}>
            Retry
          </button>
        </div>
      )}

      <div className={`mt-4 overflow-x-auto ${staleError ? 'opacity-75' : ''}`}>
        <table className="data-table">
          <thead>
            <tr>
              <th>
                <SortHeader label="Severity" onClick={() => toggleSort('severity')} />
              </th>
              <th>Title</th>
              <th>
                <SortHeader label="Created" onClick={() => toggleSort('createdAt')} />
              </th>
              <th>
                <SortHeader label="Status" onClick={() => toggleSort('status')} />
              </th>
            </tr>
          </thead>
          <tbody>
            {isInitialLoading && <SkeletonRows />}
            {!isInitialLoading && !data?.items.length && (
              <tr>
                <td colSpan={4} className="py-12 text-center">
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
                <td>
                  <SeverityBadge severity={ticket.severity} />
                </td>
                <td className="font-medium text-white">
                  <a
                    href={ticket.jiraUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[var(--color-accent)]"
                  >
                    {ticket.title}
                  </a>
                </td>
                <td
                  className="text-[var(--color-muted)]"
                  title={new Date(ticket.createdAt).toLocaleString()}
                >
                  {formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}
                </td>
                <td>
                  <span className="pill-muted">{ticket.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {query.isFetching && data && (
          <div className="sr-only">
            <Loader2 data-testid="hidden-spinner" />
          </div>
        )}
      </div>

      {data && data.total > 0 && (
        <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--color-muted)]">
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
    </section>
  );
}

function SortHeader({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[var(--color-muted)] transition hover:text-white"
    >
      {label}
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
        </tr>
      ))}
    </>
  );
}