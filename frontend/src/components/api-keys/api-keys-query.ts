import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import type { ApiKeyRow } from './ApiKeysManager';

export const apiKeysListQueryKey = ['api-keys', 'list'] as const;

export async function fetchApiKeysList(): Promise<ApiKeyRow[]> {
  const { data } = await api.get<ApiKeyRow[]>('/api-keys');
  return Array.isArray(data) ? data : [];
}

export function useApiKeysList(enabled = true) {
  return useQuery({
    queryKey: apiKeysListQueryKey,
    queryFn: fetchApiKeysList,
    enabled,
  });
}

export function useApiKeyCount() {
  return useQuery({
    queryKey: apiKeysListQueryKey,
    queryFn: fetchApiKeysList,
    select: (keys) => keys.length,
  });
}