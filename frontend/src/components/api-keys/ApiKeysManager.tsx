import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiKeysListQueryKey, useApiKeysList } from './api-keys-query';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client';

export type ApiKeyRow = {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

const TTL_OPTIONS = [
  { label: 'No expiry', value: '' },
  { label: '30 days', value: '30' },
  { label: '90 days', value: '90' },
  { label: '1 year', value: '365' },
] as const;

export function ApiKeysManager({ enabled = true }: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [ttlDays, setTtlDays] = useState('');
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  const keys = useApiKeysList(enabled);

  const createKey = useMutation({
    mutationFn: async () => {
      const payload: { name: string; ttlDays?: number } = { name };
      if (ttlDays !== '') {
        payload.ttlDays = Number(ttlDays);
      }
      const { data } = await api.post<{ plaintextKey: string }>('/api-keys', payload);
      return data;
    },
    onSuccess: (data) => {
      setRevealedKey(data.plaintextKey);
      setName('');
      queryClient.invalidateQueries({ queryKey: apiKeysListQueryKey });
    },
  });

  const revoke = useMutation({
    mutationFn: (id: string) => api.delete(`/api-keys/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: apiKeysListQueryKey }),
  });

  return (
    <section id="api-keys" className="glass-panel scroll-mt-24 p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl border border-violet-400/25 bg-violet-400/10 p-2">
          <KeyRound className="h-5 w-5 text-violet-200" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="label-text">Automation</p>
          <h2 className="display-title text-lg font-semibold text-white">REST API keys</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Authenticate{' '}
            <code className="rounded bg-black/30 px-1 font-mono text-xs text-cyan-100">
              POST /api/v1/tickets
            </code>{' '}
            with the{' '}
            <code className="rounded bg-black/30 px-1 font-mono text-xs text-cyan-100">
              X-API-Key
            </code>{' '}
            header. Swagger:{' '}
            <a
              href={`${(import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '')}/api/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="link-accent"
            >
              /api/docs
            </a>
          </p>
        </div>
      </div>

      {revealedKey && (
        <div className="alert-success mt-5">
          <p className="font-medium">Copy your key now — it won’t show again.</p>
          <code className="mt-2 block break-all font-mono text-xs opacity-90">{revealedKey}</code>
        </div>
      )}

      <form
        className="mt-5 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          createKey.mutate();
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Key name (e.g. GitHub Actions scanner)"
          className="field-input flex-1"
          required
        />
        <select
          value={ttlDays}
          onChange={(e) => setTtlDays(e.target.value)}
          className="field-input shrink-0 sm:w-36"
          aria-label="Key TTL"
        >
          {TTL_OPTIONS.map((opt) => (
            <option key={opt.label} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <button type="submit" disabled={createKey.isPending} className="btn-primary shrink-0">
          {createKey.isPending ? 'Creating…' : 'Create key'}
        </button>
      </form>

      <ul className="mt-6 space-y-3 text-sm">
        {keys.isLoading && (
          <li className="text-[var(--color-muted)]">Loading keys…</li>
        )}
        {!keys.isLoading && (keys.data?.length ?? 0) === 0 && (
          <li className="rounded-xl border border-dashed border-white/10 p-4 text-center text-[var(--color-muted)]">
            No API keys yet. Create one for CI or scanner use.
          </li>
        )}
        {Array.isArray(keys.data) &&
          keys.data.map((k) => {
            const expired =
              k.expiresAt !== null && new Date(k.expiresAt).getTime() <= Date.now();
            return (
              <li
                key={k.id}
                className="rounded-xl border border-white/8 bg-white/[0.03] p-4"
              >
                <p className="font-medium text-white">
                  {k.name}
                  {expired && (
                    <span className="ml-2 rounded-md bg-red-500/20 px-1.5 py-0.5 text-xs font-normal text-red-200">
                      Expired
                    </span>
                  )}
                </p>
                <p className="mt-1 text-[var(--color-muted)]">
                  <span className="font-mono text-white/80">{k.keyPrefix}…</span>
                  {' · '}created {new Date(k.createdAt).toLocaleDateString()}
                  {k.expiresAt
                    ? expired
                      ? ` · expired ${new Date(k.expiresAt).toLocaleDateString()}`
                      : ` · expires ${new Date(k.expiresAt).toLocaleDateString()}`
                    : ' · no expiry'}
                  {k.lastUsedAt ? ` · last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : ''}
                </p>
                <button
                  type="button"
                  onClick={() => revoke.mutate(k.id)}
                  className="mt-2 text-xs text-red-300 underline-offset-2 hover:underline"
                >
                  Revoke
                </button>
              </li>
            );
          })}
      </ul>
    </section>
  );
}
