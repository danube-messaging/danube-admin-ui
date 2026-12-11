import { useQuery } from '@tanstack/react-query';
import { fetcher } from '../../lib/api';
import { useRefresh } from '../../app/RefreshContext';

export interface ClusterBrokerStats {
  topics_owned: number;
  rpc_total: number;
  rpc_rate_1m: number;
  active_connections: number;
  producers: number;
  consumers: number;
  messages_in_rate: number;
  messages_out_rate: number;
  bytes_in_rate: number;
  bytes_out_rate: number;
  bytes_in_total: number;
  bytes_out_total: number;
}

export interface ClusterBroker {
  broker_id: string;
  broker_addr: string;
  broker_role: string;
  broker_status?: string;
  admin_addr?: string;
  metrics_addr?: string;
  stats: ClusterBrokerStats;
}

export interface ClusterTotals {
  broker_count: number;
  topics_total: number;
  rpc_total: number;
  active_connections: number;
  producers_total: number;
  consumers_total: number;
  messages_in_rate: number;
  messages_out_rate: number;
  bytes_in_rate: number;
  bytes_out_rate: number;
}

export interface ClusterPageData {
  timestamp: string;
  telemetry_source: string;
  brokers: ClusterBroker[];
  totals: ClusterTotals;
  errors: string[];
}

export const CLUSTER_PAGE_KEY = 'clusterPage';

export const useClusterPage = () => {
  const { effectiveRefreshIntervalMs } = useRefresh();
  return useQuery<ClusterPageData>({
    queryKey: [CLUSTER_PAGE_KEY],
    queryFn: () => fetcher<ClusterPageData>('/ui/v1/cluster'),
    refetchInterval: effectiveRefreshIntervalMs === 0 ? false : effectiveRefreshIntervalMs,
    staleTime: 1000,
  });
};
