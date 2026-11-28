import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LoginInfoPanel } from '../auth/LoginInfoPanel';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  informative = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Rich product info on login (desktop sidebar + mobile block). */
  informative?: boolean;
}) {
  return (
    <div className="mesh-page relative flex min-h-screen flex-col lg:flex-row">
      {informative ? (
        <>
          <aside className="relative hidden flex-1 flex-col justify-center p-10 lg:flex">
            <LoginInfoPanel />
          </aside>
          <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-8 lg:max-w-xl lg:px-12 lg:py-12">
            <div className="mb-6 w-full max-w-md lg:hidden">
              <LoginInfoPanel compact />
            </div>
            <AuthFormCard title={title} subtitle={subtitle} footer={footer}>
              {children}
            </AuthFormCard>
          </div>
        </>
      ) : (
        <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-12 lg:px-12">
          <div className="mb-8 text-center">
            <Link to="/" className="display-title text-2xl font-semibold text-white">
              IdentityHub
            </Link>
          </div>
          <AuthFormCard title={title} subtitle={subtitle} footer={footer}>
            {children}
          </AuthFormCard>
        </div>
      )}
    </div>
  );
}

function AuthFormCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="glass-panel w-full max-w-md p-8">
      <h2 className="display-title text-2xl font-semibold text-white">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-[var(--color-muted)]">{subtitle}</p>}
      <div className="mt-6 space-y-4">
        {children}
        {footer}
      </div>
    </div>
  );
}