import { useAuth } from '../../hooks/useAuth';
import { api } from '../../api/client';

export function JiraStatusPill() {
  const { user, refetch } = useAuth();

  if (!user?.hasJiraIntegration) {
    return (
      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
        Jira not connected
      </span>
    );
  }

  const disconnect = async () => {
    await api.delete('/jira/disconnect');
    await refetch();
  };

  return (
    <div className="flex items-center gap-2">
      <span
        className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800"
        data-testid="jira-connected-pill"
      >
        Connected to {user.jiraSiteUrl?.replace(/^https?:\/\//, '') ?? 'Jira'}
      </span>
      <button
        type="button"
        onClick={disconnect}
        className="text-xs text-slate-500 underline"
      >
        Disconnect
      </button>
    </div>
  );
}