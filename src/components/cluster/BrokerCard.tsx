import React from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import MoveIcon from '@mui/icons-material/DriveFileMoveOutlined';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteIcon from '@mui/icons-material/Delete';
import StarIcon from '@mui/icons-material/Star';
import HubIcon from '@mui/icons-material/Hub';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import type { ClusterBroker } from '../../features/cluster/api';
import { formatBytes, formatRate } from '../common/format';

interface BrokerCardProps {
  nodeId: string;
  broker?: ClusterBroker;
  isLeader: boolean;
  raftRole: 'voter' | 'learner' | 'none';
  loadPercentage?: number;
  onActivate: (id: string) => void;
  onUnload: (id: string) => void;
  onPromote: (id: string) => void;
  onRemove: (id: string) => void;
  onNavigate?: (id: string) => void;
}

export const BrokerCard: React.FC<BrokerCardProps> = ({
  nodeId,
  broker,
  isLeader,
  raftRole,
  loadPercentage,
  onActivate,
  onUnload,
  onPromote,
  onRemove,
  onNavigate,
}) => {
  const loadStatus = broker?.broker_status?.toLowerCase() || 'unregistered';
  const isBrokerActive = Boolean(broker && (loadStatus === 'active' || loadStatus === 'draining'));

  const borderAccentColor =
    loadStatus === 'active'
      ? 'success.main'
      : loadStatus === 'draining'
        ? 'warning.main'
        : loadStatus === 'drained'
          ? 'error.main'
          : 'divider';

  const canActivate = Boolean(broker && (loadStatus === 'drained' || loadStatus === 'draining'));
  const activateTooltip = !broker
    ? 'Cannot activate unregistered node'
    : loadStatus === 'active'
      ? 'Broker is already active'
      : 'Activate broker to receive topic assignments';

  const canDeactivate = Boolean(broker && loadStatus === 'active');
  const deactivateTooltip = !broker
    ? 'Cannot deactivate unregistered node'
    : loadStatus === 'active'
      ? 'Migrate topics off this broker and set state to drained'
      : 'Unload is only available for Active brokers';

  const canPromote = raftRole === 'learner';
  const promoteTooltip =
    raftRole === 'voter'
      ? 'Node is already a voting member'
      : raftRole === 'learner'
        ? 'Promote learner to a full voting member'
        : 'Node is not part of Raft consensus';

  const disableRemove = isBrokerActive || raftRole === 'none';
  const removeTooltip =
    raftRole === 'none'
      ? 'Node is not in Raft consensus'
      : isBrokerActive
        ? 'Unload an active broker before removing it'
        : isLeader
          ? 'Removing the Leader triggers a Raft election'
          : 'Remove node from Raft consensus';

  const msgRateIn = broker?.stats?.messages_in_rate ?? 0;
  const msgRateOut = broker?.stats?.messages_out_rate ?? 0;
  const bytesRateTotal = (broker?.stats?.bytes_in_rate ?? 0) + (broker?.stats?.bytes_out_rate ?? 0);

  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: '12px',
        borderLeft: '4px solid',
        borderLeftColor: borderAccentColor,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        transition: 'border-color 150ms ease, transform 150ms ease',
        '&:hover': broker ? { borderColor: 'primary.main', borderLeftColor: borderAccentColor } : undefined,
      }}
    >
      <CardContent sx={{ flexGrow: 1, pb: 2 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} mb={1}>
          <Typography
            variant="subtitle1"
            onClick={() => broker && onNavigate?.(nodeId)}
            sx={{
              fontWeight: 700,
              fontFamily: 'monospace',
              color: broker ? 'primary.main' : 'text.primary',
              cursor: broker ? 'pointer' : 'default',
              wordBreak: 'break-all',
              '&:hover': broker ? { textDecoration: 'underline' } : undefined,
            }}
          >
            Broker {nodeId}
          </Typography>

          <Stack direction="row" gap={0.5} flexWrap="wrap">
            {loadStatus === 'active' && (
              <Chip label="Active" color="success" size="small" sx={{ height: 22, fontSize: '0.72rem' }} />
            )}
            {loadStatus === 'draining' && (
              <Chip label="Draining" color="warning" size="small" sx={{ height: 22, fontSize: '0.72rem' }} />
            )}
            {loadStatus === 'drained' && (
              <Chip label="Drained" color="error" size="small" sx={{ height: 22, fontSize: '0.72rem' }} />
            )}
            {loadStatus === 'unregistered' && (
              <Chip label="Unregistered" variant="outlined" size="small" sx={{ height: 22, fontSize: '0.72rem' }} />
            )}

            {isLeader && (
              <Chip
                icon={<StarIcon sx={{ fontSize: '0.85rem !important', color: '#ffb300' }} />}
                label="Leader"
                size="small"
                sx={{
                  height: 22,
                  fontSize: '0.72rem',
                  backgroundColor: 'rgba(255, 179, 0, 0.12)',
                  color: '#ffb300',
                  border: '1px solid rgba(255, 179, 0, 0.25)',
                }}
              />
            )}
            {!isLeader && raftRole === 'voter' && (
              <Chip label="Voter" color="primary" variant="outlined" size="small" sx={{ height: 22, fontSize: '0.72rem' }} />
            )}
            {raftRole === 'learner' && (
              <Chip label="Learner" color="secondary" variant="outlined" size="small" sx={{ height: 22, fontSize: '0.72rem' }} />
            )}
          </Stack>
        </Stack>

        <Typography
          variant="caption"
          color="text.secondary"
          display="flex"
          alignItems="center"
          gap={0.5}
          mb={2}
          fontFamily="monospace"
        >
          <HubIcon sx={{ fontSize: 15, opacity: 0.7 }} />
          {broker ? broker.broker_addr : 'Raft node only (not registered as broker)'}
        </Typography>

        {broker ? (
          <Stack gap={1.5}>
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 6 }}>
                <Box sx={{ p: 1.25, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Topics Owned
                  </Typography>
                  <Typography variant="body1" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {broker.stats?.topics_owned ?? 0}
                  </Typography>
                  {typeof loadPercentage === 'number' && (
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(100, loadPercentage)}
                      sx={{ mt: 0.75, height: 4, borderRadius: 2 }}
                    />
                  )}
                </Box>
              </Grid>

              <Grid size={{ xs: 6 }}>
                <Box sx={{ p: 1.25, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Clients (P / C)
                  </Typography>
                  <Typography variant="body1" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {broker.stats?.producers ?? 0} / {broker.stats?.consumers ?? 0}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {broker.stats?.active_connections ?? 0} total active
                  </Typography>
                </Box>
              </Grid>

              <Grid size={{ xs: 6 }}>
                <Box sx={{ p: 1.25, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Msg Rate (In / Out)
                  </Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatRate(msgRateIn, '')} / {formatRate(msgRateOut, '')} /s
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatBytes(bytesRateTotal)}/s I/O
                  </Typography>
                </Box>
              </Grid>

              <Grid size={{ xs: 6 }}>
                <Box sx={{ p: 1.25, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Total RPCs
                  </Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {(broker.stats?.rpc_total ?? 0).toLocaleString()}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {(broker.stats?.rpc_rate_1m ?? 0).toFixed(1)} req/s
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </Stack>
        ) : (
          <Box sx={{ py: 3, textAlign: 'center', border: '1px dashed', borderColor: 'divider', borderRadius: '8px' }}>
            <Typography variant="caption" color="text.secondary">
              No broker telemetry available
            </Typography>
          </Box>
        )}
      </CardContent>

      <Divider />

      <Box sx={{ p: 1.5, bgcolor: 'background.paper', borderRadius: '0 0 12px 12px' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
          <Stack direction="row" gap={1}>
            {broker && onNavigate && (
              <Button
                size="small"
                variant="contained"
                endIcon={<OpenInNewIcon sx={{ fontSize: '0.9rem !important' }} />}
                onClick={() => onNavigate(nodeId)}
              >
                Inspect
              </Button>
            )}
            {canActivate && (
              <Tooltip title={activateTooltip}>
                <span>
                  <Button
                    size="small"
                    variant="outlined"
                    color="success"
                    startIcon={<CheckIcon />}
                    onClick={() => onActivate(nodeId)}
                  >
                    Activate
                  </Button>
                </span>
              </Tooltip>
            )}
            <Tooltip title={deactivateTooltip}>
              <span>
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  startIcon={<MoveIcon />}
                  disabled={!canDeactivate}
                  onClick={() => onUnload(nodeId)}
                >
                  Unload
                </Button>
              </span>
            </Tooltip>
          </Stack>

          <Stack direction="row" gap={1}>
            {raftRole === 'learner' && (
              <Tooltip title={promoteTooltip}>
                <span>
                  <Button
                    size="small"
                    variant="outlined"
                    color="primary"
                    startIcon={<ArrowUpwardIcon />}
                    disabled={!canPromote}
                    onClick={() => onPromote(nodeId)}
                  >
                    Promote
                  </Button>
                </span>
              </Tooltip>
            )}

            {raftRole !== 'none' && (
              <Tooltip title={removeTooltip}>
                <span>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<DeleteIcon />}
                    disabled={disableRemove}
                    onClick={() => onRemove(nodeId)}
                  >
                    Remove
                  </Button>
                </span>
              </Tooltip>
            )}
          </Stack>
        </Stack>
      </Box>
    </Card>
  );
};
