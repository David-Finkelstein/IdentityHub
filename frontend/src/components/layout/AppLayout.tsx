import { BookOpen, KeyRound, LayoutDashboard, LogOut, Plug, Sparkles } from 'lucide-react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { JiraStatusPill } from '../jira/JiraStatusPill';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `btn-ghost ${isActive ? 'border-[var(--color-accent)]/40 bg-cyan-400/10 text-cyan-100' : ''}`;

export function AppLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="mesh-page min-h-screen">
      <header className="glass-header sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/"
              className="display-title flex items-center gap-2 text-lg font-semibold text-white"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                <Sparkles className="h-4 w-4 text-[var(--color-accent)]" />
              </span>
              IdentityHub
            </Link>
            <nav className="flex items-center gap-1" aria-label="Main">
              <NavLink to="/" end className={navLinkClass}>
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </NavLink>
              <NavLink to="/integrations" className={navLinkClass}>
                <Plug className="h-4 w-4" />
                Integrations
              </NavLink>
              <NavLink to="/docs" className={navLinkClass}>
                <BookOpen className="h-4 w-4" />
                Docs
              </NavLink>
            </nav>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <JiraStatusPill />
            <Link to="/integrations#api-keys" className="btn-ghost">
              <KeyRound className="h-4 w-4" />
              API Keys
            </Link>
            <span className="hidden text-sm text-[var(--color-muted)] md:inline">
              {user?.email}
            </span>
            <button
              type="button"
              onClick={() => logout().then(() => (window.location.href = '/login'))}
              className="btn-ghost text-[var(--color-muted)]"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>
      <main className="relative mx-auto max-w-6xl px-4 pb-16 pt-8">
        <Outlet />
      </main>
    </div>
  );
}