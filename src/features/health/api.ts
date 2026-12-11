import { useQuery } from '@tanstack/react-query';
import { fetcher } from '../../lib/api';
import { useRefresh } from '../../app/RefreshContext';

export interface HealthStatus {
  status: string;
  leader_reachable: boolean;
  prometheus_reachable: boolean;
  telemetry_source: 'prometheus' | 'grpc' | 'none';
  broker_endpoint: string;
}

export const useHealth = () => {
  const { effectiveRefreshIntervalMs } = useRefresh();
  return useQuery<HealthStatus>({
    queryKey: ['health'],
    queryFn: () => fetcher<HealthStatus>('/ui/v1/health'),
    refetchInterval: effectiveRefreshIntervalMs === 0 ? false : Math.max(effectiveRefreshIntervalMs, 2000),
    retry: 1,
  });
};

