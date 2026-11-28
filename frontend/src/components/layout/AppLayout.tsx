import { LogOut, KeyRound } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { JiraStatusPill } from '../jira/JiraStatusPill';
import { ApiKeysDrawer } from '../api-keys/ApiKeysDrawer';

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [apiKeysOpen, setApiKeysOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="text-lg font-semibold text-slate-900">
            IdentityHub
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <JiraStatusPill />
            <button
              type="button"
              onClick={() => setApiKeysOpen(true)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              <KeyRound className="h-4 w-4" />
              API Keys
            </button>
            <span className="text-sm text-slate-600">{user?.email}</span>
            <button
              type="button"
              onClick={() => logout().then(() => (window.location.href = '/login'))}
              className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      <ApiKeysDrawer open={apiKeysOpen} onClose={() => setApiKeysOpen(false)} />
    </div>
  );
}