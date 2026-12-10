import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import { Link as RouterLink, useParams } from 'react-router-dom';
import TopicIcon from '@mui/icons-material/TopicOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import DnsIcon from '@mui/icons-material/DnsOutlined';
import { fetcher } from '../lib/api';
import { useTopicPage } from '../features/topic/api';
import { TopicKpis, TopicSchemaAndSubscriptions } from './topic/TopicSections';
import { TopicCharts, type SeriesItem } from './topic/TopicCharts';
import { TopicReliable } from './topic/TopicReliable';
import { SkeletonTopicPage } from '../components/common/SkeletonLoader';
import { ErrorFallback } from '../components/common/ErrorFallback';
import { PageHeader } from '../components/common/PageHeader';

export const TopicPage: React.FC = () => {
  const { topic: topicName } = useParams<{ topic: string }>();
  const { data, isLoading, error, refetch } = useTopicPage(topicName);
  const [series, setSeries] = useState<SeriesItem[] | null>(null);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [range, setRange] = useState<{ from: number; to: number; step: string }>(() => {
    const to = Math.floor(Date.now() / 1000);
    return { from: to - 15 * 60, to, step: '15s' };
  });

  useEffect(() => {
    if (!topicName) return;
    const controller = new AbortController();
    const url = `/ui/v1/topics/${encodeURIComponent(topicName)}/series?from=${range.from}&to=${range.to}&step=${encodeURIComponent(range.step)}`;
    setSeriesError(null);
    fetcher<{ series: SeriesItem[] }>(url, controller.signal)
      .then((j) => setSeries(j.series))
      .catch((e) => {
        if (e instanceof Error && e.name !== 'AbortError') {
          setSeriesError(e.message);
        }
      });
    return () => controller.abort();
  }, [topicName, range]);

  if (isLoading) {
    return <SkeletonTopicPage />;
  }

  if (error) {
    return <ErrorFallback message={error.message} onRetry={refetch} />;
  }

  const topic = data?.topic;
  const metrics = data?.metrics;
  const errors = data?.errors || [];
  const isReliable = topic?.delivery === 'Reliable';

  const breadcrumbs = topic?.broker_id
    ? [
        { label: 'Cluster', to: '/cluster' },
        { label: `Broker ${topic.broker_id}`, to: `/brokers/${topic.broker_id}` },
        { label: topic.name },
      ]
    : [
        { label: 'Topics', to: '/topics' },
        { label: topic?.name || topicName || 'Topic' },
      ];

  return (
    <Box>
      {errors.length > 0 && (
        <Box mb={2}>
          {errors.map((e, i) => (
            <Alert severity="warning" key={i} sx={{ mb: 1 }}>
              {e}
            </Alert>
          ))}
        </Box>
      )}

      {data && (
        <>
          <PageHeader
            title={topic?.name || topicName || 'Topic'}
            icon={<TopicIcon />}
            breadcrumbs={breadcrumbs}
            badges={
              <>
                {topic?.delivery && (
                  <Chip
                    size="small"
                    variant="outlined"
                    color={isReliable ? 'success' : 'warning'}
                    icon={
                      isReliable ? (
                        <CheckCircleOutlinedIcon fontSize="small" />
                      ) : (
                        <WarningAmberOutlinedIcon fontSize="small" />
                      )
                    }
                    label={topic.delivery}
                  />
                )}
                {topic?.broker_id && (
                  <Chip
                    size="small"
                    variant="outlined"
                    color="primary"
                    icon={<DnsIcon fontSize="small" />}
                    label={`Broker ${topic.broker_id}`}
                    component={RouterLink}
                    to={`/brokers/${topic.broker_id}`}
                    clickable
                  />
                )}
                {topic?.intent && (
                  <Chip size="small" variant="outlined" label={`Intent: ${topic.intent}`} />
                )}
                {topic?.validation_policy && (
                  <Chip
                    size="small"
                    variant="outlined"
                    color="secondary"
                    label={`Validation: ${topic.validation_policy}`}
                  />
                )}
                <Chip
                  size="small"
                  variant="outlined"
                  label={`Telemetry: ${data.telemetry_source || 'none'}`}
                />
              </>
            }
            actions={
              <Stack direction="row" gap={1.5} alignItems="center">
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={range.to - range.from}
                  onChange={(_e: React.MouseEvent<HTMLElement>, val: number | null) => {
                    if (!val) return;
                    const now = Math.floor(Date.now() / 1000);
                    setRange({ from: now - val, to: now, step: range.step });
                  }}
                >
                  <ToggleButton value={15 * 60}>15m</ToggleButton>
                  <ToggleButton value={60 * 60}>1h</ToggleButton>
                  <ToggleButton value={6 * 60 * 60}>6h</ToggleButton>
                </ToggleButtonGroup>
                <FormControl size="small" sx={{ minWidth: 100 }}>
                  <InputLabel id="step-label">Step</InputLabel>
                  <Select
                    labelId="step-label"
                    label="Step"
                    value={range.step}
                    onChange={(e: SelectChangeEvent<string>) =>
                      setRange((r) => ({ ...r, step: e.target.value }))
                    }
                  >
                    <MenuItem value="15s">15s</MenuItem>
                    <MenuItem value="30s">30s</MenuItem>
                    <MenuItem value="1m">1m</MenuItem>
                  </Select>
                </FormControl>
              </Stack>
            }
          />

          <TopicKpis metrics={metrics} />
          <TopicSchemaAndSubscriptions topic={topic} />
          <TopicCharts series={series} error={seriesError} />
          {metrics?.reliable && <TopicReliable reliable={metrics.reliable} />}
        </>
      )}
    </Box>
  );
};
