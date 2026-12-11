import { useQuery } from '@tanstack/react-query';
import { fetcher } from '../../lib/api';
import { useRefresh } from '../../app/RefreshContext';

export interface SubscriptionFailurePolicy {
  max_redelivery_count: number;
  ack_timeout_ms: number;
  base_redelivery_delay_ms: number;
  max_redelivery_delay_ms: number;
  backoff_strategy: string; // "fixed" | "exponential"
  dead_letter_topic?: string;
  poison_policy: string; // "dead_letter" | "block" | "drop"
}

export interface SubscriptionDetail {
  name: string;
  subscription_type: string;
  failure_policy?: SubscriptionFailurePolicy | null;
}

export interface Topic {
  name: string;
  broker_id: string;
  delivery: string;
  schema_subject?: string;
  schema_id?: number;
  schema_version?: number;
  schema_type?: string;
  compatibility_mode?: string;
  intent?: string;
  validation_policy?: string;
  payload_validation?: boolean;
  subscriptions: SubscriptionDetail[];
}

export interface ReliableTopicMetrics {
  wal_append_total: number;
  wal_append_bytes_total: number;
  wal_flush_total: number;
  wal_flush_latency_ms_p50: number;
  wal_flush_latency_ms_p95: number;
  wal_flush_latency_ms_p99: number;
  cloud_upload_bytes_total: number;
  cloud_upload_objects_total: number;
}

export interface TopicMetrics {
  core: {
    msg_in_total: number;
    msg_out_total: number;
    bytes_in_total: number;
    bytes_out_total: number;
  };
  active: {
    producers: number;
    consumers: number;
    subscriptions: number;
  };
  rates: {
    publish_rate_1m: number;
    dispatch_rate_1m: number;
  };
  quality: {
    send_ok_total: number;
    send_error_total: number;
    send_error_by_code: [string, number][];
  };
  latency_size: {
    send_latency_ms_p50: number;
    send_latency_ms_p95: number;
    send_latency_ms_p99: number;
    msg_size_bytes_avg: number;
  };
  reliable?: ReliableTopicMetrics | null;
}

export interface TopicPageData {
  timestamp: string;
  telemetry_source: string;
  topic: Topic;
  metrics: TopicMetrics;
  errors: string[];
}

export const useTopicPage = (topicName: string | undefined) => {
  const { effectiveRefreshIntervalMs } = useRefresh();
  return useQuery<TopicPageData>({
    queryKey: ['topic', topicName],
    queryFn: () => {
      if (!topicName) {
        return Promise.reject(new Error('Topic name is required'));
      }
      return fetcher<TopicPageData>(`/ui/v1/topics/${encodeURIComponent(topicName)}`);
    },
    enabled: !!topicName,
    refetchInterval: effectiveRefreshIntervalMs === 0 ? false : effectiveRefreshIntervalMs,
    staleTime: 1000,
  });
};
