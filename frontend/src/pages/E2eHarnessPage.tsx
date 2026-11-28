import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiKeysDrawer } from '../components/api-keys/ApiKeysDrawer';

const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

/** Dev/e2e-only mounts for components not wired into main navigation. */
export function E2eHarnessPage({ variant }: { variant: 'api-keys-drawer' }) {
  const [open, setOpen] = useState(true);

  if (variant === 'api-keys-drawer') {
    return (
      <QueryClientProvider client={client}>
        <div className="mesh-page min-h-screen p-8">
          <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
            Open API keys drawer
          </button>
          <ApiKeysDrawer open={open} onClose={() => setOpen(false)} />
        </div>
      </QueryClientProvider>
    );
  }

  return null;
}