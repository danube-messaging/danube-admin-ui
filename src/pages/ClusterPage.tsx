import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Grid,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { BarChart } from '@mui/x-charts';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import SyncIcon from '@mui/icons-material/Sync';
import EqualizerIcon from '@mui/icons-material/Equalizer';
import TrafficIcon from '@mui/icons-material/SwapCallsOutlined';
import DnsIcon from '@mui/icons-material/DnsOutlined';
import TopicIcon from '@mui/icons-material/TopicOutlined';
import { useNavigate } from 'react-router-dom';
import { useClusterPage } from '../features/cluster/api';
import { useClusterActions } from '../features/cluster/ClusterActions';
import { useRaftStatus, useRaftAction } from '../features/cluster/raftApi';
import { useClusterBalance, useTriggerRebalance, type RebalanceResponse } from '../features/cluster/balanceApi';
import { useToast } from '../components/common/ToastContext';
import { SkeletonClusterPage } from '../components/common/SkeletonLoader';
import { ErrorFallback } from '../components/common/ErrorFallback';
import { PageHeader } from '../components/common/PageHeader';
import { BrokerCard } from '../components/cluster/BrokerCard';
import { ClusterTopology } from '../components/cluster/ClusterTopology';
import { formatBytes, formatRate } from '../components/common/format';
import danubeLogo from '../assets/danube.png';

export const ClusterPage: React.FC = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const { data, isLoading, error, refetch } = useClusterPage();
  const { data: raft, isLoading: isRaftLoading, error: raftError } = useRaftStatus();
  const { openUnloadDialog, openActivateDialog, Dialogs } = useClusterActions();
  const raftActionMutation = useRaftAction();
  const { data: balance, error: balanceError } = useClusterBalance();
  const rebalanceMutation = useTriggerRebalance();

  const [isRebalanceDialogOpen, setIsRebalanceDialogOpen] = useState(false);
  const [dryRun, setDryRun] = useState(true);
  const [maxMoves, setMaxMoves] = useState<number | ''>('');
  const [rebalanceResult, setRebalanceResult] = useState<RebalanceResponse | null>(null);
  const [isRebalanceExecuted, setIsRebalanceExecuted] = useState(false);

  const [promoteId, setPromoteId] = useState<string | null>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);

  if (isLoading || isRaftLoading) {
    return <SkeletonClusterPage />;
  }

  if (error || raftError) {
    const err = error || raftError;
    return <ErrorFallback message={err ? err.message : 'Error loading cluster state'} onRetry={refetch} />;
  }

  const totals = data?.totals;
  const brokers = data?.brokers || [];
  const errors = data?.errors || [];
  const telemetrySource = data?.telemetry_source || 'none';

  const handlePromote = () => {
    if (!promoteId) return;
    raftActionMutation.mutate(
      { action: 'promote_node', node_id: promoteId },
      {
        onSuccess: (res) => {
          showToast(res.message || 'Node promoted successfully', 'success');
          setPromoteId(null);
        },
        onError: (err) => {
          showToast(`Error promoting node: ${err.message}`, 'error');
          setPromoteId(null);
        },
      }
    );
  };

  const handleRemove = () => {
    if (!removeId) return;
    raftActionMutation.mutate(
      { action: 'remove_node', node_id: removeId },
      {
        onSuccess: (res) => {
          showToast(res.message || 'Node removed successfully', 'success');
          setRemoveId(null);
        },
        onError: (err) => {
          showToast(`Error removing node: ${err.message}`, 'error');
          setRemoveId(null);
        },
      }
    );
  };

  const handleRebalance = () => {
    setIsRebalanceExecuted(false);
    setRebalanceResult(null);
    rebalanceMutation.mutate(
      {
        dry_run: dryRun,
        max_moves: maxMoves === '' ? undefined : Number(maxMoves),
      },
      {
        onSuccess: (res) => {
          setRebalanceResult(res);
          setIsRebalanceExecuted(true);
          if (res.success) {
            showToast(
              dryRun
                ? 'Dry run rebalance calculated successfully'
                : `Cluster rebalanced successfully: ${res.moves_executed} moves executed`,
              'success'
            );
          } else {
            showToast(`Rebalance failed: ${res.error_message}`, 'error');
          }
        },
        onError: (err) => {
          showToast(`Error during rebalancing: ${err.message}`, 'error');
        },
      }
    );
  };

  const allNodeIds = Array.from(
    new Set([...brokers.map((b) => b.broker_id), ...(raft?.voters || []), ...(raft?.learners || [])])
  ).sort();

  const totalTopicLoad = Math.max(1, brokers.reduce((acc, b) => acc + (b.stats?.topics_owned ?? 0), 0));
  const activeCount = brokers.filter((b) => (b.broker_status || '').toLowerCase() === 'active').length;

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

      <PageHeader
        title="Danube Cluster"
        subtitle="Real-time broker health, Raft consensus quorum, and workload balance"
        icon={
          <Box
            component="img"
            src={danubeLogo}
            alt="Danube Logo"
            sx={{ height: 28, width: 28, borderRadius: '6px' }}
          />
        }
        badges={
          <Chip
            size="small"
            color={activeCount === brokers.length && brokers.length > 0 ? 'success' : 'warning'}
            variant="outlined"
            label={`${activeCount}/${brokers.length} Active Brokers`}
          />
        }
        actions={
          <Button
            variant="contained"
            startIcon={<SyncIcon />}
            onClick={() => {
              setDryRun(true);
              setMaxMoves('');
              setRebalanceResult(null);
              setIsRebalanceExecuted(false);
              setIsRebalanceDialogOpen(true);
            }}
          >
            Rebalance Cluster
          </Button>
        }
      />

      {/* Top KPI Cards */}
      <Grid container spacing={2.5} mb={3}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  CLUSTER NODES
                </Typography>
                <DnsIcon color="primary" fontSize="small" />
              </Stack>
              <Typography variant="h4" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {totals?.broker_count ?? 0}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Leader: <strong>{raft?.leader_id || '—'}</strong> · Term {raft?.current_term ?? 0}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  TOPICS & CLIENTS
                </Typography>
                <TopicIcon color="primary" fontSize="small" />
              </Stack>
              <Typography variant="h4" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {totals?.topics_total ?? 0}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {totals?.producers_total ?? 0} producers · {totals?.consumers_total ?? 0} consumers
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  THROUGHPUT (1M)
                </Typography>
                <TrafficIcon color="primary" fontSize="small" />
              </Stack>
              <Typography variant="h4" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatRate((totals?.messages_in_rate ?? 0) + (totals?.messages_out_rate ?? 0))}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                In {formatBytes(totals?.bytes_in_rate ?? 0)}/s · Out {formatBytes(totals?.bytes_out_rate ?? 0)}/s
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  BALANCE INDEX (CV)
                </Typography>
                <EqualizerIcon color="primary" fontSize="small" />
              </Stack>
              <Typography variant="h4" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {balance ? balance.coefficient_of_variation.toFixed(3) : '—'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {balance
                  ? balance.coefficient_of_variation < 0.15
                    ? 'Well balanced'
                    : balance.coefficient_of_variation < 0.4
                      ? 'Moderately imbalanced'
                      : 'Needs rebalancing'
                  : 'Loading balance stats…'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Interactive Cluster Topology */}
      <ClusterTopology
        nodeIds={allNodeIds}
        brokers={brokers}
        raft={raft}
        telemetrySource={telemetrySource}
        onSelectBroker={(id) => navigate(`/brokers/${id}`)}
      />

      {/* Broker Cards */}
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Typography variant="h5" fontWeight={700}>
          Brokers
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Click a broker card to inspect throughput charts, owned topics, and live logs
        </Typography>
      </Stack>

      <Grid container spacing={2.5} mb={4}>
        {allNodeIds.map((id) => {
          const broker = brokers.find((b) => b.broker_id === id);
          const isLeader = id === raft?.leader_id;
          const raftRole = raft?.voters.includes(id)
            ? 'voter'
            : raft?.learners.includes(id)
              ? 'learner'
              : 'none';
          const loadPct = broker ? Math.round(((broker.stats?.topics_owned ?? 0) / totalTopicLoad) * 100) : undefined;

          return (
            <Grid size={{ xs: 12, md: 6, xl: 4 }} key={id}>
              <BrokerCard
                nodeId={id}
                broker={broker}
                isLeader={isLeader}
                raftRole={raftRole}
                loadPercentage={loadPct}
                onActivate={openActivateDialog}
                onUnload={openUnloadDialog}
                onPromote={(nodeId) => setPromoteId(nodeId)}
                onRemove={(nodeId) => setRemoveId(nodeId)}
                onNavigate={(nodeId) => navigate(`/brokers/${nodeId}`)}
              />
            </Grid>
          );
        })}
      </Grid>

      {/* Load Distribution & Rebalancing Section */}
      <Typography variant="h5" fontWeight={700} mb={2}>
        Load Distribution & Rebalancing
      </Typography>

      {balanceError ? (
        <Alert severity="error" sx={{ mb: 3 }}>
          Error loading cluster balance metrics: {balanceError.message}
        </Alert>
      ) : !balance ? (
        <Card variant="outlined" sx={{ mb: 3 }}>
          <CardContent sx={{ p: 4, textAlign: 'center' }}>
            <CircularProgress size={28} sx={{ mb: 1.5 }} />
            <Typography variant="body2" color="text.secondary">
              Loading cluster balance metrics…
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Card variant="outlined" sx={{ mb: 3 }}>
          <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
            <Grid container spacing={3} alignItems="stretch">
              <Grid size={{ xs: 12, md: 5 }}>
                <Typography variant="subtitle1" fontWeight={700} mb={1.5} display="flex" alignItems="center" gap={1}>
                  <EqualizerIcon color="primary" /> Balance Health Score
                </Typography>

                <Box sx={{ mb: 2.5 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                    <Typography variant="body2" fontWeight={500}>
                      Coefficient of Variation (CV)
                    </Typography>
                    <Chip
                      label={
                        balance.coefficient_of_variation < 0.15
                          ? 'Well Balanced'
                          : balance.coefficient_of_variation < 0.4
                            ? 'Moderately Imbalanced'
                            : 'Highly Imbalanced'
                      }
                      color={
                        balance.coefficient_of_variation < 0.15
                          ? 'success'
                          : balance.coefficient_of_variation < 0.4
                            ? 'warning'
                            : 'error'
                      }
                      size="small"
                      variant="outlined"
                    />
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(100, balance.coefficient_of_variation * 100)}
                    color={
                      balance.coefficient_of_variation < 0.15
                        ? 'success'
                        : balance.coefficient_of_variation < 0.4
                          ? 'warning'
                          : 'error'
                    }
                    sx={{ height: 8, borderRadius: 4, bgcolor: 'action.hover' }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                    CV: <strong>{balance.coefficient_of_variation.toFixed(3)}</strong> (0.0 = perfect balance)
                  </Typography>
                </Box>

                <Stack spacing={1.25}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">Assignment Strategy</Typography>
                    <Typography variant="body2" fontWeight={700} sx={{ textTransform: 'capitalize' }}>
                      {balance.assignment_strategy || 'Balanced'}
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">Mean Load</Typography>
                    <Typography variant="body2" fontWeight={700}>{balance.mean_load.toFixed(1)} topics/broker</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">Min / Max Load</Typography>
                    <Typography variant="body2" fontWeight={700}>{balance.min_load} / {balance.max_load} topics</Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" color="text.secondary">Std Deviation</Typography>
                    <Typography variant="body2" fontWeight={700}>{balance.std_deviation.toFixed(2)}</Typography>
                  </Stack>
                </Stack>
              </Grid>

              <Grid size={{ xs: 12, md: 7 }}>
                <Typography variant="subtitle1" fontWeight={700} mb={1}>
                  Topics per Broker
                </Typography>
                {balance.brokers.length > 0 ? (
                  <Box sx={{ width: '100%', height: 220 }}>
                    <BarChart
                      xAxis={[
                        {
                          scaleType: 'band',
                          data: balance.brokers.map((b) => `Broker ${b.broker_id}`),
                        },
                      ]}
                      series={[
                        {
                          data: balance.brokers.map((b) => b.topic_count),
                          label: 'Topics Owned',
                          color: 'var(--danube-palette-primary-main)',
                        },
                      ]}
                      height={210}
                      margin={{ top: 16, right: 16, bottom: 28, left: 36 }}
                    />
                  </Box>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                    No broker load distribution data available.
                  </Typography>
                )}
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
        Tip: Promoted Raft nodes start in the <strong>drained</strong> state and must be manually activated before receiving topics.
      </Typography>

      {/* Dialogs */}
      <Dialog open={!!promoteId} onClose={() => setPromoteId(null)}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CheckCircleIcon color="success" /> Promote Node to Voter
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Promote node <strong style={{ fontFamily: 'monospace' }}>{promoteId}</strong> from Learner to Voter?
          </DialogContentText>
          <DialogContentText mt={1.5} variant="body2" color="text.secondary">
            The node enters the <strong>drained</strong> state and requires activation before accepting topics.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPromoteId(null)} color="inherit">
            Cancel
          </Button>
          <Button onClick={handlePromote} variant="contained" disabled={raftActionMutation.isPending}>
            {raftActionMutation.isPending ? 'Promoting...' : 'Promote'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!removeId} onClose={() => setRemoveId(null)}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WarningAmberIcon color="error" /> Remove Node from Cluster
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Permanently remove node <strong style={{ fontFamily: 'monospace' }}>{removeId}</strong> from Raft consensus?
          </DialogContentText>
          {removeId === raft?.leader_id && (
            <Alert severity="error" sx={{ mt: 2 }}>
              Removing the current Leader triggers an election restart.
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRemoveId(null)} color="inherit">
            Cancel
          </Button>
          <Button onClick={handleRemove} variant="contained" color="error" disabled={raftActionMutation.isPending}>
            {raftActionMutation.isPending ? 'Removing...' : 'Remove Node'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={isRebalanceDialogOpen} onClose={() => setIsRebalanceDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SyncIcon color="primary" /> Trigger Cluster Rebalance
        </DialogTitle>
        <DialogContent>
          {!isRebalanceExecuted ? (
            <>
              <DialogContentText>
                Rebalancing distributes topics across active brokers based on current load metrics.
              </DialogContentText>
              <Stack spacing={2} sx={{ mt: 2.5 }}>
                <FormControlLabel
                  control={<Checkbox checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} />}
                  label="Dry Run (preview proposed topic moves without executing)"
                />
                <TextField
                  label="Max Topic Moves (Optional)"
                  type="number"
                  value={maxMoves}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMaxMoves(val === '' ? '' : Number(val));
                  }}
                  fullWidth
                  size="small"
                  slotProps={{ htmlInput: { min: 1 } }}
                />
              </Stack>
            </>
          ) : (
            <Box>
              {rebalanceResult?.success ? (
                <Alert severity="success" sx={{ mb: 2 }}>
                  {dryRun
                    ? 'Dry run completed. Proposed topic moves:'
                    : `Rebalance executed: ${rebalanceResult.moves_executed} move(s) completed`}
                </Alert>
              ) : (
                <Alert severity="error" sx={{ mb: 2 }}>
                  Rebalance failed: {rebalanceResult?.error_message || 'Unknown error'}
                </Alert>
              )}

              {rebalanceResult && rebalanceResult.proposed_moves.length > 0 ? (
                <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', maxHeight: 260 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell>Topic</TableCell>
                        <TableCell>From</TableCell>
                        <TableCell>To</TableCell>
                        <TableCell align="right">Est. Load</TableCell>
                        <TableCell>Reason</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rebalanceResult.proposed_moves.map((move, index) => (
                        <TableRow key={index}>
                          <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{move.topic_name}</TableCell>
                          <TableCell sx={{ fontFamily: 'monospace' }}>{move.from_broker}</TableCell>
                          <TableCell sx={{ fontFamily: 'monospace' }}>{move.to_broker}</TableCell>
                          <TableCell align="right">{move.estimated_load.toFixed(1)}</TableCell>
                          <TableCell sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>{move.reason}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 3 }}>
                  No topic moves proposed. Cluster is already balanced.
                </Typography>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setIsRebalanceDialogOpen(false)} color="inherit">
            Close
          </Button>
          {!isRebalanceExecuted && (
            <Button
              onClick={handleRebalance}
              variant="contained"
              color={dryRun ? 'primary' : 'warning'}
              disabled={rebalanceMutation.isPending}
            >
              {rebalanceMutation.isPending
                ? 'Processing...'
                : dryRun
                  ? 'Calculate Proposed Moves'
                  : 'Execute Rebalance'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {Dialogs}
    </Box>
  );
};
