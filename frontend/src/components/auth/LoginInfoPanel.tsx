import {
  GitBranch,
  KeyRound,
  LayoutDashboard,
  Plug,
  Shield,
  Ticket,
} from 'lucide-react';

const steps = [
  {
    icon: Plug,
    title: 'Connect Jira',
    body: 'Link your Atlassian site with email + API token on the Integrations page.',
  },
  {
    icon: Ticket,
    title: 'File findings',
    body: 'Create NHI tickets with severity → Jira priority and traceability labels.',
  },
  {
    icon: LayoutDashboard,
    title: 'Track status',
    body: 'Recent tickets refresh from Jira; stale data stays visible if sync fails.',
  },
  {
    icon: KeyRound,
    title: 'Automate via API',
    body: 'Issue API keys and call POST /api/v1/tickets from scanners or CI.',
  },
] as const;

export function LoginInfoPanel({ compact }: { compact?: boolean }) {
  return (
    <div className={compact ? 'space-y-5' : 'space-y-8'}>
      <header className={compact ? '' : ''}>
        <div className="flex items-center gap-2 text-sm text-[var(--color-muted)]">
          <Shield className="h-4 w-4 text-[var(--color-accent)]" strokeWidth={2} />
          <span className="tracking-wide">IdentityHub · NHI × Jira</span>
        </div>
        <h1
          className={`display-title font-semibold leading-tight text-white ${
            compact ? 'mt-3 text-2xl' : 'mt-16 max-w-md text-4xl'
          }`}
        >
          Non-human identity findings, filed where your team already works.
        </h1>
        <p
          className={`leading-relaxed text-[var(--color-muted)] ${
            compact ? 'mt-2 text-sm' : 'mt-4 max-w-sm text-sm'
          }`}
        >
          IdentityHub is a multi-tenant command surface: every ticket and Jira connection is scoped
          to your account. Sessions use HTTP-only cookies; Jira tokens are encrypted at rest.
        </p>
      </header>

      <ul className={`grid list-none gap-3 p-0 ${compact ? '' : 'max-w-md'}`}>
        {steps.map(({ icon: Icon, title, body }) => (
          <li
            key={title}
            className={`rounded-xl border border-white/8 bg-white/[0.03] ${
              compact ? 'p-3' : 'p-4'
            }`}
          >
            <div className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                <Icon className="h-4 w-4 text-[var(--color-accent)]" />
              </span>
              <div>
                <p className="text-sm font-medium text-white">{title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-muted)]">{body}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div
        className={`rounded-xl border border-cyan-400/20 bg-cyan-400/5 ${
          compact ? 'p-4' : 'p-5'
        }`}
      >
        <p className="label-text text-cyan-200/90">Try the demo</p>
        <p className="mt-2 text-xs leading-relaxed text-[var(--color-muted)]">
          After Postgres is up and seed completes (
          <code className="rounded bg-black/30 px-1 py-0.5 font-mono text-[0.7rem] text-cyan-100">
            npm run prisma:seed
          </code>
          ), sign in with:
        </p>
        <ul className="mt-3 space-y-2 font-mono text-xs text-white/90">
          <li className="flex flex-wrap gap-x-2 gap-y-1">
            <span className="text-[var(--color-muted)]">User A</span>
            <span>alice@demo.local</span>
          </li>
          <li className="flex flex-wrap gap-x-2 gap-y-1">
            <span className="text-[var(--color-muted)]">User B</span>
            <span>bob@demo.local</span>
          </li>
          <li className="flex flex-wrap gap-x-2 gap-y-1">
            <span className="text-[var(--color-muted)]">Password</span>
            <span>demo-password-123</span>
          </li>
        </ul>
      </div>

      <p className="text-xs text-[var(--color-muted)]">
        <GitBranch className="mr-1 inline h-3.5 w-3.5 opacity-70" />
        Production path: upgrade Jira auth to OAuth 2.0 (3LO) when you leave the POC phase.
      </p>
    </div>
  );
}