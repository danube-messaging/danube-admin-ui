import React from 'react';
import { Box, Chip, Tooltip } from '@mui/material';
import { useHealth } from '../../features/health/api';

export const LiveIndicator: React.FC = () => {
  const { data, isError, isLoading } = useHealth();

  let label = 'Connecting…';
  let dotColor = 'text.disabled';
  let chipColor: 'default' | 'success' | 'warning' | 'error' = 'default';
  let tooltip = 'Checking console gateway health';

  if (isError) {
    label = 'Gateway Offline';
    dotColor = 'error.main';
    chipColor = 'error';
    tooltip = 'Cannot reach danube console HTTP gateway';
  } else if (data) {
    if (!data.leader_reachable) {
      label = 'Leader Unreachable';
      dotColor = 'warning.main';
      chipColor = 'warning';
      tooltip = `Gateway connected (${data.broker_endpoint}), but cluster leader is unreachable`;
    } else if (data.telemetry_source === 'prometheus') {
      label = 'Live · Prometheus';
      dotColor = 'success.main';
      chipColor = 'success';
      tooltip = `Connected to ${data.broker_endpoint} with Prometheus metrics`;
    } else {
      label = 'Live · Broker gRPC';
      dotColor = 'success.main';
      chipColor = 'success';
      tooltip = `Connected to ${data.broker_endpoint} using direct broker gRPC telemetry`;
    }
  } else if (!isLoading) {
    label = 'Live';
    dotColor = 'success.main';
    chipColor = 'success';
  }

  return (
    <Tooltip title={tooltip}>
      <Chip
        size="small"
        variant="outlined"
        color={chipColor}
        label={label}
        icon={
          <Box
            sx={{
              width: 8,
              height: 8,
              ml: 0.75,
              borderRadius: '50%',
              bgcolor: dotColor,
              animation: !isError ? 'pulse-glow 2s infinite ease-in-out' : 'none',
              '@keyframes pulse-glow': {
                '0%': { transform: 'scale(0.9)', opacity: 0.7 },
                '50%': { transform: 'scale(1.15)', opacity: 1 },
                '100%': { transform: 'scale(0.9)', opacity: 0.7 },
              },
            }}
          />
        }
        sx={{
          fontWeight: 600,
          fontSize: '0.75rem',
          height: 28,
          borderRadius: '8px',
        }}
      />
    </Tooltip>
  );
};
