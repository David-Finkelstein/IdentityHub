import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchMe, login, logout, register } from '../api/auth';

export function useAuth() {
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: fetchMe,
    retry: false,
    staleTime: 60_000,
  });

  return {
    user: session.data,
    isLoading: session.isLoading,
    isAuthenticated: !!session.data,
    error: session.error,
    login: async (email: string, password: string) => {
      const user = await login(email, password);
      queryClient.setQueryData(['auth', 'me'], user);
      return user;
    },
    register: async (email: string, password: string, name?: string) => {
      const user = await register(email, password, name);
      queryClient.setQueryData(['auth', 'me'], user);
      return user;
    },
    logout: async () => {
      await logout();
      queryClient.setQueryData(['auth', 'me'], null);
      await queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
    refetch: session.refetch,
  };
}