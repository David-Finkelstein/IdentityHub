import { isAxiosError } from 'axios';
import { useState } from 'react';
import { api } from '../../api/client';
import { useAuth } from '../../hooks/useAuth';

export function JiraConnectForm() {
  const { refetch, user } = useAuth();
  const [siteUrl, setSiteUrl] = useState('');
  const [jiraEmail, setJiraEmail] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user?.hasJiraIntegration) {
    return null;
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api.post('/jira/connect', { siteUrl, jiraEmail, apiToken });
      await refetch();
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

  return (
    <section className="mb-8 rounded-xl border border-amber-200 bg-amber-50 p-5">
      <h2 className="font-semibold text-slate-900">Connect Jira</h2>
      <p className="mt-1 text-sm text-slate-600">
        Use your Atlassian site URL, email, and an API token.{' '}
        <a
          href="https://id.atlassian.com/manage-profile/security/api-tokens"
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          Create a token
        </a>
      </p>
      {error && (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <form onSubmit={onSubmit} className="mt-4 grid gap-3 md:grid-cols-3">
        <input
          placeholder="https://your-domain.atlassian.net"
          value={siteUrl}
          onChange={(e) => setSiteUrl(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          required
        />
        <input
          placeholder="Atlassian email"
          type="email"
          value={jiraEmail}
          onChange={(e) => setJiraEmail(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          required
        />
        <input
          placeholder="API token"
          type="password"
          value={apiToken}
          onChange={(e) => setApiToken(e.target.value)}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          required
        />
        <button
          type="submit"
          disabled={loading}
          className="md:col-span-3 rounded-md bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-60"
        >
          {loading ? 'Verifying…' : 'Connect Jira'}
        </button>
      </form>
    </section>
  );
}