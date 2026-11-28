import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { Loader2, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { isAxiosError } from 'axios';
import { api, PaginatedTickets } from '../../api/client';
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
      <p className="text-sm text-slate-600">Select a project to view recent tickets.</p>
    );
  }

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Recent tickets · NHI Findings
        </h2>
        <button
          type="button"
          onClick={() => query.refetch()}
          className="inline-flex items-center gap-2 text-sm text-slate-700"
        >
          <RefreshCw
            className={`h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`}
          />
          Refresh
        </button>
      </div>

      {staleError && (
        <div
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          role="alert"
        >
          <span>Stale · Failed to refresh from Jira ({staleError})</span>
          <button type="button" className="underline" onClick={() => query.refetch()}>
            Retry
          </button>
        </div>
      )}

      <div className={`mt-4 overflow-x-auto ${staleError ? 'opacity-80' : ''}`}>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-slate-600">
              <th className="py-2">
                <SortHeader label="Severity" onClick={() => toggleSort('severity')} />
              </th>
              <th className="py-2">Title</th>
              <th className="py-2">
                <SortHeader label="Created" onClick={() => toggleSort('createdAt')} />
              </th>
              <th className="py-2">
                <SortHeader label="Status" onClick={() => toggleSort('status')} />
              </th>
            </tr>
          </thead>
          <tbody>
            {isInitialLoading && <SkeletonRows />}
            {!isInitialLoading && !data?.items.length && (
              <tr>
                <td colSpan={4} className="py-10 text-center text-slate-600">
                  <p>No tickets yet for this project</p>
                  <button
                    type="button"
                    className="mt-2 text-sm font-medium text-slate-900 underline"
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
              <tr key={ticket.id} className="border-b border-slate-100">
                <td className="py-3">
                  <SeverityBadge severity={ticket.severity} />
                </td>
                <td className="py-3 font-medium">
                  <a
                    href={ticket.jiraUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-900 hover:underline"
                  >
                    {ticket.title}
                  </a>
                </td>
                <td
                  className="py-3 text-slate-600"
                  title={new Date(ticket.createdAt).toLocaleString()}
                >
                  {formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}
                </td>
                <td className="py-3">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">
                    {ticket.status}
                  </span>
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
        <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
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
              className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page * data.limit >= data.total}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-slate-300 px-3 py-1 disabled:opacity-40"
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
    <button type="button" onClick={onClick} className="font-medium hover:text-slate-900">
      {label}
    </button>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <tr key={i} data-testid="skeleton-row">
          <td className="py-3">
            <div className="h-5 w-16 animate-pulse rounded-full bg-slate-200" />
          </td>
          <td className="py-3">
            <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
          </td>
          <td className="py-3">
            <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
          </td>
          <td className="py-3">
            <div className="h-5 w-20 animate-pulse rounded-full bg-slate-200" />
          </td>
        </tr>
      ))}
    </>
  );
}