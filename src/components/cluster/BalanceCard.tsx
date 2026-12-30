import React from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import { BarChart } from '@mui/x-charts';
import EqualizerIcon from '@mui/icons-material/Equalizer';
import {
  useCancelRebalance,
  useClusterBalance,
  useRebalanceStatus,
  type ClusterBalanceInfo,
  type RebalanceStatus,
} from '../../features/cluster/balanceApi';
import { useToast } from '../common/ToastContext';
import { EmptyState } from '../common/EmptyState';
import { formatShortId } from '../common/format';

/** The load of each broker, what the load manager advises, and the progress of a rebalance. */
export const BalanceCard: React.FC = () => {
  const { data: balance, error } = useClusterBalance();
  const { data: status } = useRebalanceStatus();

  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} mb={2}>
          <Stack direction="row" alignItems="center" gap={1}>
            <EqualizerIcon color="primary" />
            <Typography variant="h6" fontWeight={700}>
              Workload Balance
            </Typography>
          </Stack>
          {balance && (
            <Chip
              label={balance.balanced ? 'Balanced' : 'Not balanced'}
              color={balance.balanced ? 'success' : 'warning'}
              size="small"
              variant="outlined"
            />
          )}
        </Stack>

        {error ? (
          <Alert severity="error">{error.message}</Alert>
        ) : !balance ? (
          <Box sx={{ py: 5, textAlign: 'center' }}>
            <CircularProgress size={26} />
          </Box>
        ) : (
          <Stack spacing={1.5}>
            {status?.running ? <RebalanceProgress status={status} /> : <Advice balance={balance} />}
            <LoadChart balance={balance} />
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="caption" color="text.secondary">
                Mode: <strong>{balance.mode}</strong> · Pace: <strong>{balance.pace}</strong>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Load min/max:{' '}
                <strong>
                  {balance.min_load.toFixed(2)}/{balance.max_load.toFixed(2)}
                </strong>
              </Typography>
            </Stack>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
};

const Advice: React.FC<{ balance: ClusterBalanceInfo }> = ({ balance }) => {
  const [summary, ...details] = balance.advice;
  return (
    <Alert severity={balance.balanced && details.length === 0 ? 'success' : 'info'} sx={{ py: 0.5 }}>
      <Typography variant="body2">{summary}</Typography>
      {details.map((line) => (
        <Typography key={line} variant="caption" component="p" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>
          {line}
        </Typography>
      ))}
    </Alert>
  );
};

const RebalanceProgress: React.FC<{ status: RebalanceStatus }> = ({ status }) => {
  const cancel = useCancelRebalance();
  const { showToast } = useToast();
  const done = status.moved + status.skipped;

  return (
    <Box>
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={0.75}>
        <Typography variant="body2">
          Rebalance ({status.trigger}): {status.moved} of {status.planned} topics moved
          {status.skipped > 0 && `, ${status.skipped} skipped`}
        </Typography>
        <Button
          size="small"
          color="inherit"
          disabled={cancel.isPending}
          onClick={() =>
            cancel.mutate(undefined, {
              onSuccess: () => showToast('Cancelled. Moves that have started still finish', 'info'),
              onError: (err) => showToast(`Error cancelling: ${err.message}`, 'error'),
            })
          }
        >
          Cancel
        </Button>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={status.planned > 0 ? (100 * done) / status.planned : 0}
        sx={{ height: 6, borderRadius: 3 }}
      />
    </Box>
  );
};

const LoadChart: React.FC<{ balance: ClusterBalanceInfo }> = ({ balance }) => {
  if (balance.brokers.length === 0) {
    return <EmptyState title="No load data" py={3} />;
  }
  return (
    <Box sx={{ width: '100%', height: 185 }}>
      <BarChart
        xAxis={[{ scaleType: 'band', data: balance.brokers.map((b) => formatShortId(b.broker_id)) }]}
        series={[
          {
            data: balance.brokers.map((b) => b.load),
            label: 'Load (1.0 is about 1 MB/s)',
            color: 'var(--danube-palette-primary-main)',
            valueFormatter: (value, { dataIndex }) =>
              `${(value ?? 0).toFixed(2)}, ${balance.brokers[dataIndex].topic_count} topics`,
          },
        ]}
        height={180}
        margin={{ top: 12, right: 12, bottom: 26, left: 32 }}
      />
    </Box>
  );
};
