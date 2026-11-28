import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useAuth } from './useAuth';

export function useJiraProjectsQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['jira', 'projects'],
    queryFn: async () => {
      const { data } = await api.get<{ key: string; name: string }[]>('/jira/projects');
      return data;
    },
    enabled: !!user?.hasJiraIntegration,
    staleTime: 60_000,
  });
}