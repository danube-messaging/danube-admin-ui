import { useQuery } from '@tanstack/react-query';
import { fetcher } from '../../lib/api';
import { useRefresh } from '../../app/RefreshContext';

export interface BrokerIdentity {
  broker_id: string;
  broker_addr: string;
  broker_role: string;
  broker_status: string;
  admin_addr?: string;
  metrics_addr?: string;
}

export interface BrokerMetrics {
  rpc_total: number;
  rpc_rate_1m: number;
  topics_owned: number;
  producers_connected: number;
  consumers_connected: number;
  subscriptions_total: number;
  messages_in_total: number;
  messages_out_total: number;
  messages_in_rate: number;
  messages_out_rate: number;
  inbound_bytes_total: number;
  outbound_bytes_total: number;
  bytes_in_rate: number;
  bytes_out_rate: number;
}

export interface BrokerTopic {
  name: string;
  delivery: string;
  producers_connected: number;
  consumers_connected: number;
  subscriptions: number;
}

export interface BrokerPageData {
  timestamp: string;
  telemetry_source: string;
  broker: BrokerIdentity;
  metrics: BrokerMetrics;
  topics: BrokerTopic[];
  errors: string[];
}

export interface BrokerSeriesItem {
  name: string;
  labels?: Record<string, string> | null;
  points: [number, number][];
}

export interface BrokerSeriesResponse {
  telemetry_source: string;
  series: BrokerSeriesItem[];
  errors: string[];
}

export interface BrokerLogEntry {
  timestamp_ms: number;
  level: string;
  target: string;
  message: string;
  fields: Record<string, string>;
}

export interface BrokerLogsResponse {
  broker_id: string;
  total_buffered: number;
  entries: BrokerLogEntry[];
}

export const useBrokerPage = (brokerId: string | undefined) => {
  const { effectiveRefreshIntervalMs } = useRefresh();
  return useQuery<BrokerPageData>({
    queryKey: ['broker', brokerId],
    queryFn: () => fetcher<BrokerPageData>(`/ui/v1/brokers/${encodeURIComponent(brokerId || '')}`),
    enabled: !!brokerId,
    refetchInterval: effectiveRefreshIntervalMs === 0 ? false : effectiveRefreshIntervalMs,
    staleTime: 1000,
  });
};

export const useBrokerSeries = (
  brokerId: string | undefined,
  range: { from: number; to: number; step: string }
) => {
  const { effectiveRefreshIntervalMs } = useRefresh();
  return useQuery<BrokerSeriesResponse>({
    queryKey: ['brokerSeries', brokerId, range.to - range.from, range.step],
    queryFn: () => {
      const now = Math.floor(Date.now() / 1000);
      const span = Math.max(60, range.to - range.from);
      const to = now;
      const from = to - span;
      return fetcher<BrokerSeriesResponse>(
        `/ui/v1/brokers/${encodeURIComponent(brokerId || '')}/series?from=${from}&to=${to}&step=${encodeURIComponent(range.step)}`
      );
    },
    enabled: !!brokerId,
    refetchInterval: effectiveRefreshIntervalMs === 0 ? false : Math.max(effectiveRefreshIntervalMs, 5000),
  });
};

export const useBrokerLogs = (
  brokerId: string | undefined,
  filters: { level: string; contains: string; limit: number }
) => {
  return useQuery<BrokerLogsResponse>({
    queryKey: ['brokerLogs', brokerId, filters.level, filters.contains, filters.limit],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters.level && filters.level !== 'ALL') params.set('level', filters.level);
      if (filters.contains.trim()) params.set('contains', filters.contains.trim());
      params.set('limit', String(filters.limit));
      return fetcher<BrokerLogsResponse>(
        `/ui/v1/brokers/${encodeURIComponent(brokerId || '')}/logs?${params.toString()}`
      );
    },
    enabled: !!brokerId,
    staleTime: 1000,
  });
};
