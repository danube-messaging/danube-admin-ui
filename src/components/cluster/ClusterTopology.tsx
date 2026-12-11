import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import StarIcon from '@mui/icons-material/Star';
import HubIcon from '@mui/icons-material/Hub';
import SyncIcon from '@mui/icons-material/Sync';
import type { ClusterBroker } from '../../features/cluster/api';
import type { RaftStatus } from '../../features/cluster/raftApi';
import { formatRate, formatShortId } from '../common/format';
import { EmptyState } from '../common/EmptyState';

interface ClusterTopologyProps {
  nodeIds: string[];
  brokers: ClusterBroker[];
  raft?: RaftStatus;
  telemetrySource: string;
  onSelectBroker: (id: string) => void;
}

function statusDotColor(status?: string): string {
  const s = (status || '').toLowerCase();
  if (s === 'active') return 'success.main';
  if (s === 'draining') return 'warning.main';
  if (s === 'drained') return 'error.main';
  return 'text.disabled';
}

export const ClusterTopology: React.FC<ClusterTopologyProps> = ({
  nodeIds,
  brokers,
  raft,
  telemetrySource,
  onSelectBroker,
}) => {
  const totalTopics = Math.max(
    1,
    brokers.reduce((acc, b) => acc + (b.stats?.topics_owned ?? 0), 0)
  );

  const leaderId = raft?.leader_id;
  const followers = nodeIds.filter((id) => id !== leaderId);
  const leaderBroker = leaderId ? brokers.find((b) => b.broker_id === leaderId) : undefined;

  const renderNodePill = (id: string, isLeaderNode: boolean, centeredSingle = false) => {
    const broker = brokers.find((b) => b.broker_id === id);
    const statusLower = (broker?.broker_status || '').toLowerCase();
    const raftRole = isLeaderNode
      ? 'Leader'
      : raft?.voters.includes(id)
        ? 'Voter'
        : raft?.learners.includes(id)
          ? 'Learner'
          : 'Standalone';
    const topics = broker?.stats?.topics_owned ?? 0;
    const msgRate = (broker?.stats?.messages_in_rate ?? 0) + (broker?.stats?.messages_out_rate ?? 0);
    const loadPct = broker ? Math.round((topics / totalTopics) * 100) : 0;
    const isPulsing = statusLower === 'active' || statusLower === 'draining';

    return (
      <Tooltip
        key={id}
        title={
          broker
            ? `Broker ${id} (${broker.broker_addr}) — click to inspect`
            : `Raft node ${id} (not registered as broker)`
        }
      >
        <Box
          onClick={() => broker && onSelectBroker(id)}
          sx={{
            minWidth: centeredSingle ? 300 : isLeaderNode ? 250 : 205,
            maxWidth: centeredSingle ? 380 : 265,
            p: 1.75,
            borderRadius: '12px',
            border: '1px solid',
            borderColor:
              statusLower === 'draining'
                ? 'warning.main'
                : isLeaderNode
                  ? 'rgba(245, 158, 11, 0.55)'
                  : 'divider',
            bgcolor: isLeaderNode ? 'rgba(245, 158, 11, 0.05)' : 'action.hover',
            cursor: broker ? 'pointer' : 'default',
            transition: 'transform 150ms ease, border-color 150ms ease',
            '&:hover': broker
              ? {
                  transform: 'translateY(-2px)',
                  borderColor: 'primary.main',
                }
              : undefined,
          }}
        >
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} mb={0.75}>
            <Stack direction="row" alignItems="center" gap={1}>
              <Box
                sx={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  bgcolor: statusDotColor(broker?.broker_status),
                  flexShrink: 0,
                  animation: isPulsing ? 'topo-pulse 2s infinite ease-in-out' : 'none',
                  '@keyframes topo-pulse': {
                    '0%': { opacity: 0.7, transform: 'scale(0.95)' },
                    '50%': { opacity: 1, transform: 'scale(1.15)' },
                    '100%': { opacity: 0.7, transform: 'scale(0.95)' },
                  },
                }}
              />
              <Typography variant="subtitle2" fontWeight={700} fontFamily="monospace">
                {formatShortId(id)}
              </Typography>
            </Stack>
            <Stack direction="row" gap={0.5} alignItems="center">
              {statusLower === 'draining' && (
                <Chip size="small" color="warning" label="Draining" sx={{ height: 20, fontSize: '0.68rem' }} />
              )}
              <Chip
                size="small"
                icon={isLeaderNode ? <StarIcon sx={{ fontSize: '0.8rem !important', color: '#f59e0b' }} /> : undefined}
                label={raftRole}
                variant="outlined"
                color={isLeaderNode ? 'warning' : raftRole === 'Voter' ? 'primary' : 'default'}
                sx={{ height: 20, fontSize: '0.7rem' }}
              />
            </Stack>
          </Stack>

          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1, fontFamily: 'monospace' }}>
            {broker?.broker_addr || 'raft-only node'}
          </Typography>

          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
            <Typography variant="caption" color="text.secondary">
              Topics: <strong>{topics}</strong> ({loadPct}%)
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatRate(msgRate)}
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={Math.min(100, loadPct)}
            color={statusLower === 'draining' ? 'warning' : isLeaderNode ? 'warning' : 'primary'}
            sx={{ height: 4, borderRadius: 2, bgcolor: 'background.default' }}
          />
        </Box>
      </Tooltip>
    );
  };

  const renderDynamicConnectors = () => {
    const count = followers.length;
    if (count === 0) return null;
    if (count === 1) {
      return (
        <Box sx={{ width: 40, height: 28, display: 'flex', justifyContent: 'center' }}>
          <svg width="40" height="28" viewBox="0 0 40 28">
            <line x1="20" y1="0" x2="20" y2="28" stroke="currentColor" strokeOpacity="0.28" strokeWidth="2" />
          </svg>
        </Box>
      );
    }

    const width = 600;
    const positions = followers.map((fid, i) => ({
      fid,
      x: ((i + 0.5) / count) * width,
      isLearner: Boolean(raft?.learners.includes(fid)),
    }));
    const minX = positions[0].x;
    const maxX = positions[positions.length - 1].x;

    return (
      <Box sx={{ width: '100%', maxWidth: 680, height: 32, display: 'flex', justifyContent: 'center' }}>
        <svg width="100%" height="32" viewBox={`0 0 ${width} 32`} preserveAspectRatio="none">
          <line x1={width / 2} y1="0" x2={width / 2} y2="16" stroke="currentColor" strokeOpacity="0.28" strokeWidth="2" />
          <line x1={minX} y1="16" x2={maxX} y2="16" stroke="currentColor" strokeOpacity="0.28" strokeWidth="2" />
          {positions.map((pos) => (
            <line
              key={pos.fid}
              x1={pos.x}
              y1="16"
              x2={pos.x}
              y2="32"
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeWidth="2"
              strokeDasharray={pos.isLearner ? '4 4' : undefined}
            />
          ))}
        </svg>
      </Box>
    );
  };

  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column', '&:last-child': { pb: 2.5 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          gap={1.5}
          mb={2.5}
        >
          <Stack direction="row" alignItems="center" gap={1}>
            <HubIcon color="primary" />
            <Typography variant="h6" fontWeight={700}>
              Cluster & Raft Topology
            </Typography>
          </Stack>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Chip
              icon={<SyncIcon sx={{ fontSize: '0.9rem !important' }} />}
              label={`Term ${raft?.current_term ?? 0} · Applied #${raft?.last_applied ?? 0}`}
              size="small"
              variant="outlined"
            />
            <Chip
              label={`${raft?.voters.length ?? 0} Voters · ${raft?.learners.length ?? 0} Learners`}
              size="small"
              variant="outlined"
              color="primary"
            />
            <Chip
              label={
                telemetrySource === 'prometheus'
                  ? 'Metrics: Prometheus'
                  : telemetrySource === 'grpc'
                    ? 'Metrics: Broker gRPC'
                    : 'Metrics: Unavailable'
              }
              size="small"
              variant="outlined"
              color={telemetrySource === 'none' ? 'warning' : 'success'}
            />
          </Stack>
        </Stack>

        {nodeIds.length === 0 ? (
          <EmptyState
            icon={<HubIcon />}
            title="No Cluster Nodes Discovered"
            description="Waiting for Danube brokers to register in Raft consensus."
            py={4}
          />
        ) : (
          <Box
            sx={{
              flexGrow: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              py: 1,
            }}
          >
            {leaderId && (leaderBroker || raft) && renderNodePill(leaderId, true, followers.length === 0)}
            {leaderId && renderDynamicConnectors()}
            {followers.length > 0 && (
              <Stack direction="row" flexWrap="wrap" justifyContent="center" gap={2} sx={{ width: '100%' }}>
                {followers.map((fid) => renderNodePill(fid, false))}
              </Stack>
            )}
          </Box>
        )}
      </CardContent>
    </Card>
  );
};
