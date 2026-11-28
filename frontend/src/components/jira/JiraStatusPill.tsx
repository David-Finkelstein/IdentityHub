import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../api/client';

type JiraStatusPillProps = {
  /** Tighter layout for the app header (truncates long site URLs). */
  compact?: boolean;
};

export function JiraStatusPill({ compact = false }: JiraStatusPillProps) {
  const { user, refetch } = useAuth();

  if (!user?.hasJiraIntegration) {
    return (
      <Link to="/integrations" className="pill-muted hover:border-cyan-400/30 hover:text-cyan-100">
        Jira not connected
      </Link>
    );
  }

  const disconnect = async () => {
    await api.delete('/jira/disconnect');
    await refetch();
  };

  const site =
    user.jiraSiteUrl?.replace(/^https?:\/\//, '').replace(/\/$/, '') ?? 'Jira';
  const compactLabel =
    site.length > 18 ? `Connected · ${site.slice(0, 15)}…` : `Connected · ${site}`;

  return (
    <div className={`flex items-center gap-2 ${compact ? 'min-w-0 max-w-full' : ''}`}>
      <span
        className={`pill-connected ${compact ? 'block max-w-[11rem] min-w-0 truncate sm:max-w-[14rem]' : ''}`}
        data-testid="jira-connected-pill"
        title={`Connected to ${site}`}
      >
        {compact ? compactLabel : `Connected to ${site}`}
      </span>
      <button
        type="button"
        onClick={disconnect}
        className="shrink-0 text-xs text-[var(--color-muted)] underline-offset-2 hover:text-white hover:underline"
      >
        Disconnect
      </button>
    </div>
  );
}