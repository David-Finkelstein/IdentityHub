import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { isAxiosError } from 'axios';
import { Loader2, MessageSquarePlus } from 'lucide-react';
import { useState } from 'react';
import { api, type TicketComment } from '../../api/client';

type Props = {
  ticketId: string;
};

export function TicketComments({ ticketId }: Props) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const commentsQuery = useQuery({
    queryKey: ['ticket', ticketId, 'comments'],
    queryFn: async () => {
      const { data } = await api.get<{ comments: TicketComment[] }>(
        `/tickets/${ticketId}/comments`,
      );
      return data.comments;
    },
  });

  const addComment = useMutation({
    mutationFn: async (text: string) => {
      const { data } = await api.post<TicketComment>(`/tickets/${ticketId}/comments`, {
        body: text,
      });
      return data;
    },
    onSuccess: () => {
      setBody('');
      setSubmitError(null);
      void queryClient.invalidateQueries({ queryKey: ['ticket', ticketId, 'comments'] });
    },
    onError: (error) => {
      const message = isAxiosError(error)
        ? (error.response?.data as { message?: string })?.message ?? error.message
        : 'Failed to post comment';
      setSubmitError(message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || addComment.isPending) {
      return;
    }
    addComment.mutate(trimmed);
  };

  const comments = commentsQuery.data;
  const isInitialLoading = commentsQuery.isLoading && !comments;

  return (
    <section className="glass-panel p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-medium text-white">Comments</h2>
        {comments && (
          <span className="text-xs text-[var(--color-muted)]">
            {comments.length} {comments.length === 1 ? 'comment' : 'comments'}
          </span>
        )}
      </div>

      {commentsQuery.isError && (
        <div role="alert" className="alert-stale mt-4 text-sm">
          Failed to load comments.{' '}
          <button
            type="button"
            className="link-accent font-medium"
            onClick={() => commentsQuery.refetch()}
          >
            Retry
          </button>
        </div>
      )}

      <ul className="mt-4 max-h-[min(24rem,50vh)] space-y-4 overflow-y-auto overscroll-y-contain pr-1">
        {isInitialLoading && (
          <li className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Loading comments…
          </li>
        )}
        {!isInitialLoading && comments?.length === 0 && (
          <li className="text-sm text-[var(--color-muted)]">No comments yet.</li>
        )}
        {comments?.map((comment) => (
          <li
            key={comment.id}
            className="rounded-lg border border-white/10 bg-white/[0.03] p-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-white">{comment.authorDisplayName}</span>
              <time
                className="text-xs text-[var(--color-muted)]"
                dateTime={comment.created}
                title={comment.created}
              >
                {comment.created
                  ? formatDistanceToNow(new Date(comment.created), { addSuffix: true })
                  : '—'}
              </time>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-muted)]">
              {comment.body}
            </p>
          </li>
        ))}
      </ul>

      <form onSubmit={handleSubmit} className="mt-6 space-y-3 border-t border-white/10 pt-6">
        <label htmlFor="ticket-comment-input" className="label-text">
          Add a comment
        </label>
        <textarea
          id="ticket-comment-input"
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a comment (synced to Jira)…"
          className="field-input min-h-[5.5rem] w-full resize-y"
          disabled={addComment.isPending}
        />
        {submitError && (
          <p className="text-sm text-amber-200/90" role="alert">
            {submitError}
          </p>
        )}
        <button
          type="submit"
          disabled={!body.trim() || addComment.isPending}
          className="btn-primary inline-flex items-center gap-2 disabled:opacity-50"
        >
          {addComment.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <MessageSquarePlus className="h-4 w-4" aria-hidden />
          )}
          Post comment
        </button>
      </form>
    </section>
  );
}