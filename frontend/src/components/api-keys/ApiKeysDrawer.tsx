import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/client';

type ApiKeyRow = {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
};

export function ApiKeysDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [revealedKey, setRevealedKey] = useState<string | null>(null);

  const keys = useQuery({
    queryKey: ['api-keys'],
    queryFn: async () => {
      const { data } = await api.get<ApiKeyRow[]>('/api-keys');
      return data;
    },
    enabled: open,
  });

  const createKey = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<{ plaintextKey: string }>('/api-keys', { name });
      return data;
    },
    onSuccess: (data) => {
      setRevealedKey(data.plaintextKey);
      setName('');
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    },
  });

  const revoke = useMutation({
    mutationFn: (id: string) => api.delete(`/api-keys/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['api-keys'] }),
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" role="dialog">
      <div className="h-full w-full max-w-md bg-white p-6 shadow-xl">
        <motionHeader onClose={onClose} />
        {revealedKey && (
          <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm">
            <p className="font-medium text-emerald-900">Copy your key now — it won’t show again.</p>
            <code className="mt-2 block break-all text-xs">{revealedKey}</code>
          </div>
        )}
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            createKey.mutate();
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Key name"
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            required
          />
          <button
            type="submit"
            disabled={createKey.isPending}
            className="rounded-md bg-slate-900 px-3 py-2 text-sm text-white"
          >
            Create
          </button>
        </form>
        <ul className="mt-6 space-y-3 text-sm">
          {keys.data?.map((k) => (
            <li key={k.id} className="rounded-md border border-slate-200 p-3">
              <motionKeyRow {...k} onRevoke={() => revoke.mutate(k.id)} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function motionHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-lg font-semibold">API Keys</h2>
      <button type="button" onClick={onClose} className="text-sm text-slate-600">
        Close
      </button>
    </div>
  );
}

function motionKeyRow({
  name,
  keyPrefix,
  lastUsedAt,
  createdAt,
  onRevoke,
}: ApiKeyRow & { onRevoke: () => void }) {
  return (
    <motionKeyRowInner
      name={name}
      keyPrefix={keyPrefix}
      lastUsedAt={lastUsedAt}
      createdAt={createdAt}
      onRevoke={onRevoke}
    />
  );
}

function motionKeyRowInner({
  name,
  keyPrefix,
  lastUsedAt,
  createdAt,
  onRevoke,
}: {
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
  onRevoke: () => void;
}) {
  return (
    <>
      <p className="font-medium text-slate-900">{name}</p>
      <p className="text-slate-600">
        {keyPrefix}… · created {new Date(createdAt).toLocaleDateString()}
        {lastUsedAt ? ` · last used ${new Date(lastUsedAt).toLocaleDateString()}` : ''}
      </p>
      <button type="button" onClick={onRevoke} className="mt-2 text-xs text-red-700 underline">
        Revoke
      </button>
    </>
  );
}