import { BookOpen, KeyRound, LayoutDashboard, LogOut, Plug, Sparkles } from 'lucide-react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { JiraStatusPill } from '../jira/JiraStatusPill';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `btn-ghost shrink-0 ${isActive ? 'border-[var(--color-accent)]/40 bg-cyan-400/10 text-cyan-100' : ''}`;

export function AppLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="mesh-page min-h-screen">
      <header className="glass-header sticky top-0 z-40">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:py-4">
          <div className="flex w-full flex-col gap-3">
            <div className="flex w-full items-center justify-between gap-3">
              <Link
                to="/"
                className="display-title flex shrink-0 items-center gap-2 text-lg font-semibold text-white"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                  <Sparkles className="h-4 w-4 text-[var(--color-accent)]" />
                </span>
                IdentityHub
              </Link>
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <span className="hidden max-w-[10rem] truncate text-sm text-[var(--color-muted)] sm:inline md:max-w-[14rem]">
                  {user?.email}
                </span>
                <button
                  type="button"
                  onClick={() => logout().then(() => (window.location.href = '/login'))}
                  className="btn-ghost text-[var(--color-muted)]"
                  aria-label="Logout"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            </div>
            <div className="flex w-full items-center justify-between gap-3 border-t border-white/10 pt-3">
              <nav className="flex min-w-0 items-center gap-1" aria-label="Main">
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
              <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
                <JiraStatusPill compact />
                <Link to="/integrations#api-keys" className="btn-ghost shrink-0">
                  <KeyRound className="h-4 w-4" />
                  <span className="hidden sm:inline">API Keys</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </header>
      <main className="relative mx-auto max-w-6xl px-4 pb-16 pt-8">
        <Outlet />
      </main>
    </div>
  );
}