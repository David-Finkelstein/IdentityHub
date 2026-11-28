import { useState } from 'react';
import { JiraConnectForm } from '../components/jira/JiraConnectForm';
import { CreateTicketForm } from '../components/tickets/CreateTicketForm';
import { RecentTicketsTable } from '../components/tickets/RecentTicketsTable';

export function DashboardPage() {
  const [projectKey, setProjectKey] = useState('SEC');

  return (
    <>
      <JiraConnectForm />
      <CreateTicketForm projectKey={projectKey} onProjectKeyChange={setProjectKey} />
      <RecentTicketsTable projectKey={projectKey} />
    </>
  );
}