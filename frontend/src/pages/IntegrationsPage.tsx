import { Blocks } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ApiKeysManager } from '../components/api-keys/ApiKeysManager';
import { IntegrationsCatalog } from '../components/integrations/IntegrationsCatalog';
import { JiraConnectForm } from '../components/jira/JiraConnectForm';

export function IntegrationsPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (!hash) return;
    const id = hash.replace('#', '');
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);

  return (
    <div className="space-y-8">
      <header className="max-w-2xl">
        <p className="label-text">Connections</p>
        <h1 className="display-title mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Integrations
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">
          All connections in one place — Jira for humans in the UI, API keys for automation.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,280px)_1fr] lg:items-start">
        <IntegrationsCatalog />

        <div className="flex flex-col gap-6">
          <JiraConnectForm mode="settings" />
          <ApiKeysManager />

          <section
            id="roadmap"
            className="glass-panel border-dashed border-white/10 p-6 opacity-80"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-xl border border-white/10 bg-white/5 p-2">
                <Blocks className="h-5 w-5 text-[var(--color-muted)]" />
              </div>
              <div>
                <h2 className="display-title text-lg font-semibold text-white">
                  More integrations
                </h2>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  ServiceNow, Slack alerts, and OAuth-based Jira (3LO) are on the roadmap.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}