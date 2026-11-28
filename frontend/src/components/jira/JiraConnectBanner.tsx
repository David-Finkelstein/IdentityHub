import { ArrowRight, PlugZap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export function JiraConnectBanner() {
  const { user } = useAuth();

  if (user?.hasJiraIntegration) {
    return null;
  }

  return (
    <section className="glass-panel glass-panel-amber flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-2">
          <PlugZap className="h-5 w-5 text-amber-200" />
        </div>
        <div>
          <h2 className="display-title text-base font-semibold text-white">Jira not connected</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Link your Atlassian site to create and sync NHI findings.
          </p>
        </div>
      </div>
      <Link to="/integrations" className="btn-primary shrink-0">
        Set up integration
        <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}