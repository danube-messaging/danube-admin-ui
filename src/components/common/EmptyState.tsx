import React from 'react';
import { Box, Stack, Typography } from '@mui/material';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  codeHint?: string;
  py?: number;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  codeHint,
  py = 5,
}) => {
  return (
    <Stack alignItems="center" justifyContent="center" textAlign="center" spacing={1.25} sx={{ py, px: 2 }}>
      {icon && (
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: 2.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'action.hover',
            border: '1px solid',
            borderColor: 'divider',
            color: 'text.secondary',
          }}
        >
          {icon}
        </Box>
      )}
      <Typography variant="subtitle1" fontWeight={700}>
        {title}
      </Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 460 }}>
          {description}
        </Typography>
      )}
      {codeHint && (
        <Box
          component="code"
          sx={{
            mt: 0.5,
            px: 1.5,
            py: 0.75,
            borderRadius: 1.5,
            bgcolor: 'action.hover',
            border: '1px solid',
            borderColor: 'divider',
            fontFamily: 'monospace',
            fontSize: '0.78rem',
            color: 'text.secondary',
          }}
        >
          {codeHint}
        </Box>
      )}
      {action && <Box pt={0.75}>{action}</Box>}
    </Stack>
  );
};

