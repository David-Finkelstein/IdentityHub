import type { ReactNode } from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';

const apiOrigin = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const sections = [
  { id: 'overview', title: 'Overview' },
  { id: 'browser-api', title: 'Browser session API' },
  { id: 'public-api', title: 'Public REST API' },
  { id: 'errors', title: 'Error codes' },
  { id: 'jira', title: 'Jira connection' },
] as const;

const curlExample = `curl -sS -X POST "${apiOrigin}/api/v1/tickets" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: YOUR_API_KEY" \\
  -d '{
    "projectKey": "SEC",
    "title": "Stale service account on build agent",
    "description": "Account last used 400d ago; rotate or remove.",
    "severity": "HIGH"
  }'`;

export function DocsPage() {
  return (
    <div className="space-y-8">
      <header className="max-w-2xl">
        <p className="label-text">Reference</p>
        <h1 className="display-title mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Documentation
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">
          How the dashboard talks to the API, how automation uses API keys, and where to find the
          full OpenAPI spec.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,220px)_1fr] lg:items-start">
        <nav className="glass-panel p-4 lg:sticky lg:top-24" aria-label="Documentation sections">
          <p className="label-text px-1">On this page</p>
          <ul className="mt-3 space-y-1">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="block rounded-lg px-3 py-2 text-sm text-[var(--color-muted)] transition hover:bg-white/[0.04] hover:text-white"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-white/10 px-1 pt-4 text-xs text-[var(--color-muted)]">
            Interactive API explorer:{' '}
            <a
              href={`${apiOrigin}/api/docs`}
              target="_blank"
              rel="noopener noreferrer"
              className="link-accent inline-flex items-center gap-1"
            >
              Swagger UI
              <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          </p>
        </nav>

        <div className="flex flex-col gap-6">
          <DocSection id="overview" title="Overview">
            <p className="text-sm leading-relaxed text-[var(--color-muted)]">
              IdentityHub is a multi-tenant NestJS API with a React dashboard. Every data access is
              scoped to the authenticated user from a JWT cookie (browser) or from the user bound to
              an API key (automation). Clients must not send a user id to select a tenant.
            </p>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-[var(--color-muted)]">
              <li>
                Base URL:{' '}
                <code className="rounded bg-black/30 px-1 font-mono text-xs text-cyan-100">
                  {apiOrigin}/api
                </code>
              </li>
              <li>
                Demo login: <code className="font-mono text-xs text-cyan-100">alice@demo.local</code>{' '}
                / <code className="font-mono text-xs text-cyan-100">demo-password-123</code>
              </li>
            </ul>
          </DocSection>

          <DocSection id="browser-api" title="Browser session API">
            <p className="text-sm leading-relaxed text-[var(--color-muted)]">
              The dashboard uses cookie-based JWT auth (<code className="text-xs">withCredentials</code>
              ). Typical flows: register/login, connect Jira under{' '}
              <Link to="/integrations" className="link-accent">
                Integrations
              </Link>
              , create tickets from the dashboard, and list or refresh ticket status.
            </p>
            <p className="mt-3 text-sm text-[var(--color-muted)]">
              Issue creation from the UI posts to the authenticated tickets endpoints (not{' '}
              <code className="font-mono text-xs text-cyan-100">/api/v1/tickets</code>). Use the
              public API below for CI and scanners.
            </p>
          </DocSection>

          <DocSection id="public-api" title="Public REST API">
            <div className="flex items-start gap-3">
              <div className="rounded-xl border border-white/10 bg-white/5 p-2">
                <BookOpen className="h-5 w-5 text-[var(--color-accent)]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[var(--color-muted)]">
                  Create API keys on the{' '}
                  <Link to="/integrations#api-keys" className="link-accent">
                    Integrations
                  </Link>{' '}
                  page, then call:
                </p>
                <p className="mt-2 font-mono text-sm text-cyan-100">
                  POST /api/v1/tickets
                </p>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  Header: <code className="text-cyan-100">X-API-Key</code>
                </p>
              </div>
            </div>

            <h3 className="mt-5 text-sm font-medium text-white">Request body</h3>
            <ul className="mt-2 space-y-1 text-sm text-[var(--color-muted)]">
              <li>
                <code className="text-xs text-cyan-100">projectKey</code> — Jira project key (required)
              </li>
              <li>
                <code className="text-xs text-cyan-100">title</code>,{' '}
                <code className="text-xs text-cyan-100">description</code> — non-empty strings
                (required)
              </li>
              <li>
                <code className="text-xs text-cyan-100">severity</code> — optional{' '}
                <code className="text-xs">CRITICAL</code> | <code className="text-xs">HIGH</code> |{' '}
                <code className="text-xs">MEDIUM</code> | <code className="text-xs">LOW</code>{' '}
                (defaults to <code className="text-xs">MEDIUM</code>)
              </li>
              <li>
                <code className="text-xs text-cyan-100">assigneeAccountId</code> — optional Jira
                account id
              </li>
            </ul>

            <h3 className="mt-5 text-sm font-medium text-white">201 response</h3>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              <code className="font-mono text-xs text-cyan-100">
                id, jiraIssueKey, jiraUrl, title, severity, status, createdAt
              </code>
            </p>

            <h3 className="mt-5 text-sm font-medium text-white">Example</h3>
            <pre className="mt-2 overflow-x-auto rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-[var(--color-fg)]">
              {curlExample}
            </pre>
          </DocSection>

          <DocSection id="errors" title="Error codes">
            <p className="text-sm text-[var(--color-muted)]">
              Common responses for <code className="text-xs text-cyan-100">POST /api/v1/tickets</code>:
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-[var(--color-muted)]">
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 font-medium">Meaning</th>
                  </tr>
                </thead>
                <tbody className="text-[var(--color-muted)]">
                  <ErrorRow code="401" text="Missing, invalid, or revoked API key" />
                  <ErrorRow code="400" text="Validation failed on request body" />
                  <ErrorRow code="412" text="API key owner has no Jira integration configured" />
                  <ErrorRow code="404" text="Jira project not found for the connected site" />
                  <ErrorRow code="502" text="Jira API error while creating the issue" />
                </tbody>
              </table>
            </div>
          </DocSection>

          <DocSection id="jira" title="Jira connection">
            <p className="text-sm leading-relaxed text-[var(--color-muted)]">
              Connect with Atlassian <strong className="font-medium text-white">site URL</strong>,{' '}
              <strong className="font-medium text-white">email</strong>, and an{' '}
              <strong className="font-medium text-white">API token</strong>. Tokens are stored
              encrypted (AES-256-GCM). Descriptions are sent to Jira as Atlassian Document Format;
              severity maps to Jira priority when the project supports it.
            </p>
            <p className="mt-3 text-sm text-[var(--color-muted)]">
              For production, prefer OAuth 2.0 (3LO) over long-lived API tokens. The UI uses API
              tokens today so reviewers can connect without registering an OAuth app.
            </p>
          </DocSection>
        </div>
      </div>
    </div>
  );
}

function DocSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="glass-panel scroll-mt-28 p-6">
      <h2 className="display-title text-lg font-semibold text-white">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function ErrorRow({ code, text }: { code: string; text: string }) {
  return (
    <tr className="border-b border-white/5">
      <td className="py-2.5 pr-4 font-mono text-cyan-100">{code}</td>
      <td className="py-2.5">{text}</td>
    </tr>
  );
}