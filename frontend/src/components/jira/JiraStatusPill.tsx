import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { api } from '../../api/client';

export function JiraStatusPill() {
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

  return (
    <div className="flex items-center gap-2">
      <span className="pill-connected" data-testid="jira-connected-pill">
        Connected to {site}
      </span>
      <button
        type="button"
        onClick={disconnect}
        className="text-xs text-[var(--color-muted)] underline-offset-2 hover:text-white hover:underline"
      >
        Disconnect
      </button>
    </div>
  );
}