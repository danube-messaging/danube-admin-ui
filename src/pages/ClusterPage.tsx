import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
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
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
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
import ViewModuleIcon from '@mui/icons-material/ViewModuleOutlined';
import TableRowsIcon from '@mui/icons-material/TableRowsOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import StarIcon from '@mui/icons-material/Star';
import { useNavigate } from 'react-router-dom';
import { useClusterPage } from '../features/cluster/api';
import { useClusterActions } from '../features/cluster/ClusterActions';
import { useRaftStatus, useRaftAction } from '../features/cluster/raftApi';
import { useClusterBalance, useTriggerRebalance, type RebalanceResponse } from '../features/cluster/balanceApi';
import { useRefresh } from '../app/RefreshContext';
import { useToast } from '../components/common/ToastContext';
import { SkeletonClusterPage } from '../components/common/SkeletonLoader';
import { ErrorFallback } from '../components/common/ErrorFallback';
import { PageHeader } from '../components/common/PageHeader';
import { BrokerCard } from '../components/cluster/BrokerCard';
import { ClusterTopology } from '../components/cluster/ClusterTopology';
import { BrokerIdBadge } from '../components/common/BrokerIdBadge';
import { EmptyState } from '../components/common/EmptyState';
import { formatBytes, formatRate, formatShortId } from '../components/common/format';
import danubeLogo from '../assets/danube.png';

export const ClusterPage: React.FC = () => {
  const navigate = useNavigate();
  const { boostPolling } = useRefresh();
  const { showToast } = useToast();

  const { data, isLoading, error, refetch } = useClusterPage();
  const { data: raft, isLoading: isRaftLoading, error: raftError } = useRaftStatus();
  const { openUnloadDialog, openActivateDialog, Dialogs } = useClusterActions();
  const raftActionMutation = useRaftAction();
  const { data: balance, error: balanceError } = useClusterBalance();
  const rebalanceMutation = useTriggerRebalance();

  const [brokerView, setBrokerView] = useState<'cards' | 'table'>('cards');

  const [isRebalanceDialogOpen, setIsRebalanceDialogOpen] = useState(false);
  const [maxMoves, setMaxMoves] = useState<number | ''>('');
  const [rebalanceResult, setRebalanceResult] = useState<RebalanceResponse | null>(null);
  const [rebalanceMode, setRebalanceMode] = useState<'idle' | 'dry_run' | 'executed'>('idle');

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

  const activeCount = brokers.filter((b) => (b.broker_status || '').toLowerCase() === 'active').length;
  const canMultiBrokerOps = activeCount >= 2;

  const handlePromote = () => {
    if (!promoteId) return;
    raftActionMutation.mutate(
      { action: 'promote_node', node_id: promoteId },
      {
        onSuccess: (res) => {
          showToast(res.message || 'Node promoted to Voter', 'success');
          boostPolling(12000);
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
          showToast(res.message || 'Node removed from cluster', 'success');
          boostPolling(12000);
          setRemoveId(null);
        },
        onError: (err) => {
          showToast(`Error removing node: ${err.message}`, 'error');
          setRemoveId(null);
        },
      }
    );
  };

  const runRebalance = (dryRun: boolean) => {
    rebalanceMutation.mutate(
      {
        dry_run: dryRun,
        max_moves: maxMoves === '' ? undefined : Number(maxMoves),
      },
      {
        onSuccess: (res) => {
          setRebalanceResult(res);
          setRebalanceMode(dryRun ? 'dry_run' : 'executed');
          if (res.success) {
            if (!dryRun) {
              boostPolling(15000);
            }
            showToast(
              dryRun
                ? `Preview calculated: ${res.proposed_moves.length} proposed move(s)`
                : `Rebalance executed: ${res.moves_executed} topic move(s)`,
              dryRun ? 'info' : 'success'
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

  const openRebalanceModal = () => {
    setMaxMoves('');
    setRebalanceResult(null);
    setRebalanceMode('idle');
    setIsRebalanceDialogOpen(true);
  };

  const allNodeIds = Array.from(
    new Set([...brokers.map((b) => b.broker_id), ...(raft?.voters || []), ...(raft?.learners || [])])
  ).sort();

  const totalTopicLoad = Math.max(1, brokers.reduce((acc, b) => acc + (b.stats?.topics_owned ?? 0), 0));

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
        subtitle="Real-time broker health, Raft consensus quorum, and workload distribution"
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
          <Tooltip title={canMultiBrokerOps ? 'Preview and rebalance topic placement' : 'Requires at least 2 active brokers'}>
            <span>
              <Button
                variant="contained"
                startIcon={<SyncIcon />}
                disabled={!canMultiBrokerOps}
                onClick={openRebalanceModal}
              >
                Rebalance Cluster
              </Button>
            </span>
          </Tooltip>
        }
      />

      {/* Row 1: 4 KPI Cards */}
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
                Leader: <strong>{raft?.leader_id ? formatShortId(raft.leader_id) : '—'}</strong> · Term{' '}
                {raft?.current_term ?? 0}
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

      {/* Row 2: Topology (8) + Balance Health & Load Chart (4) */}
      <Grid container spacing={2.5} mb={4} alignItems="stretch">
        <Grid size={{ xs: 12, lg: 8 }}>
          <ClusterTopology
            nodeIds={allNodeIds}
            brokers={brokers}
            raft={raft}
            telemetrySource={telemetrySource}
            onSelectBroker={(id) => navigate(`/brokers/${id}`)}
          />
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column', '&:last-child': { pb: 2.5 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} mb={2}>
                <Stack direction="row" alignItems="center" gap={1}>
                  <EqualizerIcon color="primary" />
                  <Typography variant="h6" fontWeight={700}>
                    Workload Balance
                  </Typography>
                </Stack>
                {balance && (
                  <Chip
                    label={
                      balance.coefficient_of_variation < 0.15
                        ? 'Balanced'
                        : balance.coefficient_of_variation < 0.4
                          ? 'Moderate'
                          : 'Imbalanced'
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
                )}
              </Stack>

              {balanceError ? (
                <Alert severity="error">{balanceError.message}</Alert>
              ) : !balance ? (
                <Box sx={{ py: 5, textAlign: 'center', flexGrow: 1 }}>
                  <CircularProgress size={26} />
                </Box>
              ) : (
                <Stack spacing={1.5} sx={{ flexGrow: 1 }}>
                  <Box>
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
                      sx={{ height: 6, borderRadius: 3, bgcolor: 'action.hover' }}
                    />
                    <Stack direction="row" justifyContent="space-between" mt={0.75}>
                      <Typography variant="caption" color="text.secondary">
                        Strategy: <strong>{balance.assignment_strategy || 'Balanced'}</strong>
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Min/Max: <strong>{balance.min_load}/{balance.max_load}</strong>
                      </Typography>
                    </Stack>
                  </Box>

                  {balance.brokers.length > 0 ? (
                    <Box sx={{ width: '100%', height: 185, mt: 0.5 }}>
                      <BarChart
                        xAxis={[
                          {
                            scaleType: 'band',
                            data: balance.brokers.map((b) => formatShortId(b.broker_id)),
                          },
                        ]}
                        series={[
                          {
                            data: balance.brokers.map((b) => b.topic_count),
                            label: 'Topics',
                            color: 'var(--danube-palette-primary-main)',
                          },
                        ]}
                        height={180}
                        margin={{ top: 12, right: 12, bottom: 26, left: 32 }}
                      />
                    </Box>
                  ) : (
                    <EmptyState title="No load data" py={3} />
                  )}
                </Stack>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Row 3: Brokers (Cards | Table Toggle) */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        gap={1.5}
        mb={2}
      >
        <Box>
          <Typography variant="h5" fontWeight={700}>
            Brokers ({allNodeIds.length})
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Click a broker to inspect throughput charts, owned topics, and live logs
          </Typography>
        </Box>

        <ToggleButtonGroup
          exclusive
          size="small"
          value={brokerView}
          onChange={(_e, val: 'cards' | 'table' | null) => {
            if (val) setBrokerView(val);
          }}
        >
          <ToggleButton value="cards" aria-label="cards view">
            <ViewModuleIcon fontSize="small" sx={{ mr: 0.75 }} />
            Cards
          </ToggleButton>
          <ToggleButton value="table" aria-label="table view">
            <TableRowsIcon fontSize="small" sx={{ mr: 0.75 }} />
            Table
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {allNodeIds.length === 0 ? (
        <Card variant="outlined">
          <EmptyState
            icon={<DnsIcon />}
            title="No Brokers Found"
            description="Start a Danube broker node and connect danube console to inspect cluster members."
          />
        </Card>
      ) : brokerView === 'cards' ? (
        <Grid container spacing={2.5} mb={3}>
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
                  canUnloadCluster={canMultiBrokerOps}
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
      ) : (
        <Card variant="outlined" sx={{ mb: 3 }}>
          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: 'action.hover' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Broker</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Raft Role</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Address</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Topics</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Clients (P/C)</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Throughput (In/Out)</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">RPCs</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {allNodeIds.map((id) => {
                  const broker = brokers.find((b) => b.broker_id === id);
                  const isLeader = id === raft?.leader_id;
                  const raftRole = isLeader
                    ? 'Leader'
                    : raft?.voters.includes(id)
                      ? 'Voter'
                      : raft?.learners.includes(id)
                        ? 'Learner'
                        : 'None';
                  const statusLower = (broker?.broker_status || '').toLowerCase() || 'unregistered';
                  const canActivate = Boolean(broker && (statusLower === 'drained' || statusLower === 'draining'));
                  const canUnload = Boolean(broker && statusLower === 'active' && canMultiBrokerOps);

                  return (
                    <TableRow
                      key={id}
                      hover
                      sx={{ cursor: broker ? 'pointer' : 'default' }}
                      onClick={() => broker && navigate(`/brokers/${id}`)}
                    >
                      <TableCell>
                        <BrokerIdBadge
                          id={id}
                          showPrefix={false}
                          onClick={broker ? () => navigate(`/brokers/${id}`) : undefined}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={broker?.broker_status || 'Unregistered'}
                          color={
                            statusLower === 'active'
                              ? 'success'
                              : statusLower === 'draining'
                                ? 'warning'
                                : statusLower === 'drained'
                                  ? 'error'
                                  : 'default'
                          }
                          variant={statusLower === 'unregistered' ? 'outlined' : 'filled'}
                          sx={{ height: 22, fontSize: '0.72rem' }}
                        />
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          icon={isLeader ? <StarIcon sx={{ fontSize: '0.8rem !important', color: '#f59e0b' }} /> : undefined}
                          label={raftRole}
                          variant="outlined"
                          color={isLeader ? 'warning' : raftRole === 'Voter' ? 'primary' : 'default'}
                          sx={{ height: 22, fontSize: '0.72rem' }}
                        />
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem', color: 'text.secondary' }}>
                        {broker?.broker_addr || '—'}
                      </TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {broker?.stats?.topics_owned ?? 0}
                      </TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {broker ? `${broker.stats.producers} / ${broker.stats.consumers}` : '—'}
                      </TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {broker
                          ? `${formatRate(broker.stats.messages_in_rate, '')} / ${formatRate(broker.stats.messages_out_rate, '')} /s`
                          : '—'}
                      </TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                        {broker ? broker.stats.rpc_total.toLocaleString() : '—'}
                      </TableCell>
                      <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                        <Stack direction="row" justifyContent="flex-end" gap={0.75}>
                          {broker && (
                            <Button
                              size="small"
                              variant="outlined"
                              endIcon={<OpenInNewIcon sx={{ fontSize: '0.85rem !important' }} />}
                              onClick={() => navigate(`/brokers/${id}`)}
                            >
                              Inspect
                            </Button>
                          )}
                          {canActivate && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="success"
                              onClick={() => openActivateDialog(id)}
                            >
                              Activate
                            </Button>
                          )}
                          {statusLower === 'active' && (
                            <Tooltip title={canMultiBrokerOps ? 'Unload broker' : 'Requires 2+ active brokers'}>
                              <span>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="warning"
                                  disabled={!canUnload}
                                  onClick={() => openUnloadDialog(id, broker?.stats?.topics_owned)}
                                >
                                  Unload
                                </Button>
                              </span>
                            </Tooltip>
                          )}
                          {raftRole === 'Learner' && (
                            <Button size="small" variant="outlined" onClick={() => setPromoteId(id)}>
                              Promote
                            </Button>
                          )}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {/* Dialog: Promote */}
      <Dialog open={!!promoteId} onClose={() => setPromoteId(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CheckCircleIcon color="success" /> Promote Node to Voter
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Promote node <strong>{promoteId ? formatShortId(promoteId) : ''}</strong> from Learner to Voter?
          </DialogContentText>
          <DialogContentText mt={1.5} variant="body2" color="text.secondary">
            The node starts in the <strong>drained</strong> state and requires activation before accepting topics.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPromoteId(null)} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={handlePromote}
            variant="contained"
            disabled={raftActionMutation.isPending}
            startIcon={raftActionMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {raftActionMutation.isPending ? 'Promoting…' : 'Promote'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog: Remove */}
      <Dialog open={!!removeId} onClose={() => setRemoveId(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <WarningAmberIcon color="error" /> Remove Node from Cluster
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Permanently remove node <strong>{removeId ? formatShortId(removeId) : ''}</strong> from Raft consensus?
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
          <Button
            onClick={handleRemove}
            variant="contained"
            color="error"
            disabled={raftActionMutation.isPending}
            startIcon={raftActionMutation.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {raftActionMutation.isPending ? 'Removing…' : 'Remove Node'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Guided 2-step Rebalance Dialog */}
      <Dialog
        open={isRebalanceDialogOpen}
        onClose={() => !rebalanceMutation.isPending && setIsRebalanceDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SyncIcon color="primary" /> Rebalance Cluster Workload
        </DialogTitle>
        <DialogContent>
          {rebalanceMode === 'idle' ? (
            <Stack spacing={2.5} mt={0.5}>
              <DialogContentText>
                Calculate and preview topic migrations to equalize load across active brokers before applying changes.
              </DialogContentText>
              <TextField
                label="Max Topic Moves (optional)"
                type="number"
                value={maxMoves}
                onChange={(e) => {
                  const val = e.target.value;
                  setMaxMoves(val === '' ? '' : Number(val));
                }}
                helperText="Limit the number of topic migrations executed in a single rebalance"
                fullWidth
                size="small"
                slotProps={{ htmlInput: { min: 1 } }}
              />
            </Stack>
          ) : (
            <Box mt={0.5}>
              {rebalanceResult?.success ? (
                <Alert severity={rebalanceMode === 'dry_run' ? 'info' : 'success'} sx={{ mb: 2 }}>
                  {rebalanceMode === 'dry_run'
                    ? `Dry run preview: ${rebalanceResult.proposed_moves.length} move(s) proposed.`
                    : `Rebalance executed: ${rebalanceResult.moves_executed} move(s) completed.`}
                </Alert>
              ) : (
                <Alert severity="error" sx={{ mb: 2 }}>
                  Rebalance failed: {rebalanceResult?.error_message || 'Unknown error'}
                </Alert>
              )}

              {rebalanceResult && rebalanceResult.proposed_moves.length > 0 ? (
                <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '8px', maxHeight: 280 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell>Topic</TableCell>
                        <TableCell>From Broker</TableCell>
                        <TableCell>To Broker</TableCell>
                        <TableCell align="right">Est. Load</TableCell>
                        <TableCell>Reason</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rebalanceResult.proposed_moves.map((move, index) => (
                        <TableRow key={index}>
                          <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{move.topic_name}</TableCell>
                          <TableCell sx={{ fontFamily: 'monospace' }}>{formatShortId(move.from_broker)}</TableCell>
                          <TableCell sx={{ fontFamily: 'monospace' }}>{formatShortId(move.to_broker)}</TableCell>
                          <TableCell align="right">{move.estimated_load.toFixed(1)}</TableCell>
                          <TableCell sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>{move.reason}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <EmptyState
                  title="Cluster Already Balanced"
                  description="No beneficial topic moves were proposed by the Load Manager."
                  py={3}
                />
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setIsRebalanceDialogOpen(false)}
            color="inherit"
            disabled={rebalanceMutation.isPending}
          >
            Close
          </Button>
          {rebalanceMode === 'idle' && (
            <Button
              onClick={() => runRebalance(true)}
              variant="contained"
              disabled={rebalanceMutation.isPending}
              startIcon={rebalanceMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <SyncIcon />}
            >
              {rebalanceMutation.isPending ? 'Calculating…' : 'Preview Proposed Moves'}
            </Button>
          )}
          {rebalanceMode === 'dry_run' && rebalanceResult && rebalanceResult.proposed_moves.length > 0 && (
            <Button
              onClick={() => runRebalance(false)}
              variant="contained"
              color="warning"
              disabled={rebalanceMutation.isPending}
              startIcon={rebalanceMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <SyncIcon />}
            >
              {rebalanceMutation.isPending
                ? 'Executing…'
                : `Execute ${rebalanceResult.proposed_moves.length} Move(s)`}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {Dialogs}
    </Box>
  );
};
