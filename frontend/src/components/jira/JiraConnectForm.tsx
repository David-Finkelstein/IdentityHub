import { isAxiosError } from 'axios';
import { PlugZap } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';

type Props = {
  /** Hide when already connected (dashboard onboarding). */
  mode?: 'onboarding' | 'settings';
};

export function JiraConnectForm({ mode = 'onboarding' }: Props) {
  const { refetch, user } = useAuth();
  const [siteUrl, setSiteUrl] = useState(user?.jiraSiteUrl ?? '');
  const [jiraEmail, setJiraEmail] = useState(user?.jiraEmail ?? '');
  const [apiToken, setApiToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(mode === 'onboarding');

  if (mode === 'onboarding' && user?.hasJiraIntegration) {
    return null;
  }

  const connected = user?.hasJiraIntegration;
  const formVisible = mode === 'onboarding' || showForm || !connected;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post('/jira/connect', { siteUrl, jiraEmail, apiToken });
      setApiToken('');
      await refetch();
      if (mode === 'settings') {
        setShowForm(false);
      }
    } catch (err) {
      if (isAxiosError(err)) {
        setError(
          (err.response?.data as { message?: string })?.message ??
            'Could not verify Jira credentials',
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const onDisconnect = async () => {
    if (!window.confirm('Disconnect Jira for this account?')) return;
    await api.delete('/jira/disconnect');
    setSiteUrl('');
    setJiraEmail('');
    setApiToken('');
    await refetch();
    setShowForm(true);
  };

  return (
    <section id="jira" className="glass-panel scroll-mt-24 p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 p-2">
          <PlugZap className="h-5 w-5 text-cyan-200" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="display-title text-lg font-semibold text-white">Atlassian Jira</h2>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            API token authentication. OAuth 2.0 (3LO) is the recommended production upgrade.
          </p>
        </div>
      </div>

      {connected && mode === 'settings' && (
        <div className="mt-5 rounded-xl border border-emerald-400/25 bg-emerald-400/5 p-4">
          <p className="label-text text-emerald-200/80">Connected</p>
          <dl className="mt-2 space-y-2 text-sm">
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-[var(--color-muted)]">Site</dt>
              <dd className="font-medium text-white">{user?.jiraSiteUrl}</dd>
            </div>
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-[var(--color-muted)]">Account</dt>
              <dd className="text-white">{user?.jiraEmail}</dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" onClick={() => setShowForm((v) => !v)}>
              {showForm ? 'Cancel update' : 'Update credentials'}
            </button>
            <button
              type="button"
              className="btn-ghost border-red-400/30 text-red-200"
              onClick={onDisconnect}
            >
              Disconnect
            </button>
          </div>
        </div>
      )}

      {formVisible && (
        <>
          <p className="mt-5 text-sm text-[var(--color-muted)]">
            {connected
              ? 'Submit new credentials to replace the stored token.'
              : 'Use your Atlassian site URL, email, and an API token.'}{' '}
            <a
              href="https://id.atlassian.com/manage-profile/security/api-tokens"
              target="_blank"
              rel="noopener noreferrer"
              className="link-accent"
            >
              Create a token
            </a>
          </p>
          {error && (
            <p className="alert-error mt-4" role="alert">
              {error}
            </p>
          )}
          <form onSubmit={onSubmit} className="mt-4 grid gap-3">
            <input
              placeholder="https://your-domain.atlassian.net"
              value={siteUrl}
              onChange={(e) => setSiteUrl(e.target.value)}
              className="field-input"
              required
            />
            <input
              placeholder="Atlassian email"
              type="email"
              value={jiraEmail}
              onChange={(e) => setJiraEmail(e.target.value)}
              className="field-input"
              required
            />
            <input
              placeholder={connected ? 'New API token' : 'API token'}
              type="password"
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
              className="field-input"
              required
            />
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? 'Verifying…' : connected ? 'Save connection' : 'Connect Jira'}
            </button>
          </form>
        </>
      )}
    </section>
  );
}