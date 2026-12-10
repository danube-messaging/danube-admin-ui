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
import { formatRate } from '../common/format';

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

  const renderNodePill = (id: string, isLeaderNode: boolean) => {
    const broker = brokers.find((b) => b.broker_id === id);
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

    return (
      <Tooltip
        key={id}
        title={broker ? `Inspect Broker ${id} (${broker.broker_addr})` : `Raft node ${id} (not registered as broker)`}
      >
        <Box
          onClick={() => broker && onSelectBroker(id)}
          sx={{
            minWidth: isLeaderNode ? 250 : 210,
            maxWidth: 280,
            p: 1.75,
            borderRadius: '12px',
            border: '1px solid',
            borderColor: isLeaderNode ? 'rgba(255, 179, 0, 0.55)' : 'divider',
            bgcolor: isLeaderNode ? 'rgba(255, 179, 0, 0.05)' : 'action.hover',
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
                }}
              />
              <Typography variant="subtitle2" fontWeight={700} fontFamily="monospace">
                {id}
              </Typography>
            </Stack>
            <Chip
              size="small"
              icon={isLeaderNode ? <StarIcon sx={{ fontSize: '0.8rem !important', color: '#ffb300' }} /> : undefined}
              label={raftRole}
              variant="outlined"
              color={isLeaderNode ? 'warning' : raftRole === 'Voter' ? 'primary' : 'default'}
              sx={{ height: 20, fontSize: '0.7rem' }}
            />
          </Stack>

          <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1, fontFamily: 'monospace' }}>
            {broker?.broker_addr || 'raft-only node'}
          </Typography>

          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
            <Typography variant="caption" color="text.secondary">
              Topics: <strong>{topics}</strong> ({loadPct}%)
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {formatRate(msgRate)}
            </Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            value={Math.min(100, loadPct)}
            color={isLeaderNode ? 'warning' : 'primary'}
            sx={{ height: 4, borderRadius: 2, bgcolor: 'background.default' }}
          />
        </Box>
      </Tooltip>
    );
  };

  return (
    <Card variant="outlined" sx={{ mb: 3 }}>
      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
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
              label={`Metrics: ${telemetrySource === 'prometheus' ? 'Prometheus' : telemetrySource === 'grpc' ? 'Broker gRPC' : 'Unavailable'}`}
              size="small"
              variant="outlined"
              color={telemetrySource === 'none' ? 'warning' : 'success'}
            />
          </Stack>
        </Stack>

        {nodeIds.length === 0 ? (
          <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            <Typography variant="body2">No cluster nodes reported yet.</Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 1 }}>
            {/* Leader Node */}
            {leaderId && (leaderBroker || raft) && renderNodePill(leaderId, true)}

            {/* Visual Connector Lines when Followers Exist */}
            {leaderId && followers.length > 0 && (
              <Box sx={{ width: '100%', maxWidth: 680, height: 32, display: 'flex', justifyContent: 'center' }}>
                <svg width="100%" height="32" viewBox="0 0 600 32" preserveAspectRatio="none">
                  <line x1="300" y1="0" x2="300" y2="16" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
                  <line x1="100" y1="16" x2="500" y2="16" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
                  <line x1="100" y1="16" x2="100" y2="32" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
                  <line x1="300" y1="16" x2="300" y2="32" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
                  <line x1="500" y1="16" x2="500" y2="32" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
                </svg>
              </Box>
            )}

            {/* Follower / Learner Nodes */}
            {followers.length > 0 && (
              <Stack
                direction="row"
                flexWrap="wrap"
                justifyContent="center"
                gap={2}
                sx={{ width: '100%' }}
              >
                {followers.map((fid) => renderNodePill(fid, false))}
              </Stack>
            )}
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

