import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import MoveIcon from '@mui/icons-material/DriveFileMoveOutlined';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteIcon from '@mui/icons-material/DeleteOutlineOutlined';
import StarIcon from '@mui/icons-material/Star';
import HubIcon from '@mui/icons-material/Hub';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import type { ClusterBroker } from '../../features/cluster/api';
import { BrokerIdBadge } from '../common/BrokerIdBadge';
import { formatBytes, formatRate } from '../common/format';
import { useToast } from '../common/ToastContext';

interface BrokerCardProps {
  nodeId: string;
  broker?: ClusterBroker;
  isLeader: boolean;
  raftRole: 'voter' | 'learner' | 'none';
  loadPercentage?: number;
  canUnloadCluster: boolean;
  onActivate: (id: string) => void;
  onUnload: (id: string, topicsOwned?: number) => void;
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
  canUnloadCluster,
  onActivate,
  onUnload,
  onPromote,
  onRemove,
  onNavigate,
}) => {
  const { showToast } = useToast();
  const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);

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
  const canUnload = Boolean(broker && loadStatus === 'active' && canUnloadCluster);
  const unloadDisabledReason = !broker
    ? 'Broker not registered'
    : loadStatus !== 'active'
      ? 'Unload requires Active state'
      : !canUnloadCluster
        ? 'Requires at least 2 active brokers'
        : 'Migrate topics off this broker and drain it';

  const canPromote = raftRole === 'learner';
  const disableRemove = isBrokerActive || raftRole === 'none';

  const msgRateIn = broker?.stats?.messages_in_rate ?? 0;
  const msgRateOut = broker?.stats?.messages_out_rate ?? 0;
  const bytesRateTotal = (broker?.stats?.bytes_in_rate ?? 0) + (broker?.stats?.bytes_out_rate ?? 0);

  const handleCopyId = () => {
    setMenuAnchor(null);
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(nodeId);
      showToast(`Copied broker ID: ${nodeId}`, 'info');
    }
  };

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
        transition: 'border-color 150ms ease',
        '&:hover': broker ? { borderColor: 'primary.main', borderLeftColor: borderAccentColor } : undefined,
      }}
    >
      <CardContent sx={{ flexGrow: 1, pb: 2 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} mb={1}>
          <BrokerIdBadge
            id={nodeId}
            variant="subtitle1"
            onClick={broker && onNavigate ? () => onNavigate(nodeId) : undefined}
          />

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
                icon={<StarIcon sx={{ fontSize: '0.85rem !important', color: '#f59e0b' }} />}
                label="Leader"
                size="small"
                sx={{
                  height: 22,
                  fontSize: '0.72rem',
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  color: '#f59e0b',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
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
          mb={1.5}
          fontFamily="monospace"
        >
          <HubIcon sx={{ fontSize: 15, opacity: 0.7 }} />
          {broker ? broker.broker_addr : 'Raft node only (not registered as broker)'}
        </Typography>

        {loadStatus === 'draining' && (
          <Box sx={{ mb: 1.5, p: 1, borderRadius: 1.5, bgcolor: 'rgba(245, 158, 11, 0.08)' }}>
            <Typography variant="caption" color="warning.main" fontWeight={600} display="block" mb={0.5}>
              Draining · migrating topics to peer brokers…
            </Typography>
            <LinearProgress color="warning" sx={{ height: 4, borderRadius: 2 }} />
          </Box>
        )}

        {broker ? (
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
        ) : (
          <Box sx={{ py: 3, textAlign: 'center', border: '1px dashed', borderColor: 'divider', borderRadius: '8px' }}>
            <Typography variant="caption" color="text.secondary">
              No broker telemetry available
            </Typography>
          </Box>
        )}
      </CardContent>

      <Divider />

      <Box sx={{ p: 1.5, borderRadius: '0 0 12px 12px' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
          <Box>
            {broker && onNavigate && (
              <Button
                size="small"
                variant="contained"
                endIcon={<OpenInNewIcon sx={{ fontSize: '0.88rem !important' }} />}
                onClick={() => onNavigate(nodeId)}
              >
                Inspect
              </Button>
            )}
          </Box>

          <Stack direction="row" alignItems="center" gap={0.75}>
            {canActivate ? (
              <Button
                size="small"
                variant="outlined"
                color="success"
                startIcon={<CheckIcon />}
                onClick={() => onActivate(nodeId)}
              >
                Activate
              </Button>
            ) : canPromote ? (
              <Button
                size="small"
                variant="outlined"
                color="primary"
                startIcon={<ArrowUpwardIcon />}
                onClick={() => onPromote(nodeId)}
              >
                Promote
              </Button>
            ) : (
              <Tooltip title={unloadDisabledReason}>
                <span>
                  <Button
                    size="small"
                    variant="outlined"
                    color="warning"
                    startIcon={<MoveIcon />}
                    disabled={!canUnload}
                    onClick={() => onUnload(nodeId, broker?.stats?.topics_owned)}
                  >
                    Unload
                  </Button>
                </span>
              </Tooltip>
            )}

            <IconButton
              size="small"
              aria-label="more broker actions"
              onClick={(e) => setMenuAnchor(e.currentTarget)}
            >
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Stack>
        </Stack>
      </Box>

      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
        <MenuItem onClick={handleCopyId}>
          <ListItemIcon>
            <ContentCopyOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Copy Full Broker ID</ListItemText>
        </MenuItem>
        {broker && (
          <MenuItem
            disabled={!canActivate}
            onClick={() => {
              setMenuAnchor(null);
              onActivate(nodeId);
            }}
          >
            <ListItemIcon>
              <CheckIcon fontSize="small" color="success" />
            </ListItemIcon>
            <ListItemText>Activate Broker</ListItemText>
          </MenuItem>
        )}
        {broker && (
          <MenuItem
            disabled={!canUnload}
            onClick={() => {
              setMenuAnchor(null);
              onUnload(nodeId, broker?.stats?.topics_owned);
            }}
          >
            <ListItemIcon>
              <MoveIcon fontSize="small" color="warning" />
            </ListItemIcon>
            <ListItemText
              primary="Unload & Drain Broker"
              secondary={!canUnloadCluster ? 'Requires 2+ active brokers' : undefined}
            />
          </MenuItem>
        )}
        {raftRole === 'learner' && (
          <MenuItem
            onClick={() => {
              setMenuAnchor(null);
              onPromote(nodeId);
            }}
          >
            <ListItemIcon>
              <ArrowUpwardIcon fontSize="small" color="primary" />
            </ListItemIcon>
            <ListItemText>Promote Learner to Voter</ListItemText>
          </MenuItem>
        )}
        {raftRole !== 'none' && (
          <MenuItem
            disabled={disableRemove}
            onClick={() => {
              setMenuAnchor(null);
              onRemove(nodeId);
            }}
          >
            <ListItemIcon>
              <DeleteIcon fontSize="small" color="error" />
            </ListItemIcon>
            <ListItemText
              primary="Remove from Raft"
              secondary={isBrokerActive ? 'Unload active broker first' : undefined}
            />
          </MenuItem>
        )}
      </Menu>
    </Card>
  );
};
