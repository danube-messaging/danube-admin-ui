import { useQuery } from '@tanstack/react-query';
import { fetcher } from '../../lib/api';
import { useRefresh } from '../../app/RefreshContext';

export interface NamespaceInfo {
  name: string;
  topics: string[];
  policies: string; // JSON string
}

export interface NamespacesResponse {
  timestamp: string;
  namespaces: NamespaceInfo[];
  errors: string[];
}

const NAMESPACES_KEY = 'namespacesList';

export const useNamespaces = () => {
  const { effectiveRefreshIntervalMs } = useRefresh();
  return useQuery<NamespacesResponse>({
    queryKey: [NAMESPACES_KEY],
    queryFn: () => fetcher<NamespacesResponse>('/ui/v1/namespaces'),
    refetchInterval:
      effectiveRefreshIntervalMs === 0 ? false : effectiveRefreshIntervalMs === 1500 ? 1500 : Math.max(effectiveRefreshIntervalMs, 10000),
    staleTime: 2500,
  });
};
