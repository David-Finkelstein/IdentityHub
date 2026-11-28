import { useState } from 'react';
import { JiraConnectBanner } from '../components/jira/JiraConnectBanner';
import { CreateTicketForm } from '../components/tickets/CreateTicketForm';
import { RecentTicketsTable } from '../components/tickets/RecentTicketsTable';

export function DashboardPage() {
  const [projectKey, setProjectKey] = useState('SEC');

  return (
    <div className="space-y-8">
      <header className="max-w-2xl">
        <p className="label-text">Operations</p>
        <h1 className="display-title mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          NHI Findings Command
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">
          File identity and service-account risks into Jira, then watch statuses refresh without
          leaving this surface.
        </p>
      </header>

      <JiraConnectBanner />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        <CreateTicketForm projectKey={projectKey} onProjectKeyChange={setProjectKey} />
        <RecentTicketsTable projectKey={projectKey} />
      </div>
    </div>
  );
}