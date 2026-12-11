import React from 'react';
import { IconButton, Link, Stack, Tooltip, Typography } from '@mui/material';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import { Link as RouterLink } from 'react-router-dom';
import { formatShortId } from './format';
import { useToast } from './ToastContext';

interface BrokerIdBadgeProps {
  id: string;
  showPrefix?: boolean;
  to?: string;
  onClick?: () => void;
  copyable?: boolean;
  variant?: 'body1' | 'body2' | 'subtitle1' | 'subtitle2' | 'caption';
}

export const BrokerIdBadge: React.FC<BrokerIdBadgeProps> = ({
  id,
  showPrefix = true,
  to,
  onClick,
  copyable = true,
  variant = 'subtitle2',
}) => {
  const { showToast } = useToast();
  const display = showPrefix ? `Broker ${formatShortId(id)}` : formatShortId(id);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(id);
      showToast(`Copied ID: ${id}`, 'info');
    }
  };

  const labelEl = to ? (
    <Link
      component={RouterLink}
      to={to}
      onClick={(e: React.MouseEvent) => e.stopPropagation()}
      underline="hover"
      sx={{
        fontFamily: 'monospace',
        fontWeight: 700,
        color: 'primary.main',
      }}
    >
      {display}
    </Link>
  ) : (
    <Typography
      variant={variant}
      onClick={
        onClick
          ? (e: React.MouseEvent) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
      sx={{
        fontFamily: 'monospace',
        fontWeight: 700,
        color: onClick ? 'primary.main' : 'inherit',
        cursor: onClick ? 'pointer' : 'inherit',
        '&:hover': onClick ? { textDecoration: 'underline' } : undefined,
      }}
    >
      {display}
    </Typography>
  );

  return (
    <Stack direction="row" alignItems="center" gap={0.25} sx={{ display: 'inline-flex', maxWidth: '100%' }}>
      <Tooltip title={`Full ID: ${id}`}>
        <span style={{ display: 'inline-flex', alignItems: 'center' }}>{labelEl}</span>
      </Tooltip>
      {copyable && id && (
        <Tooltip title="Copy full broker ID">
          <IconButton
            size="small"
            aria-label="copy broker id"
            onClick={handleCopy}
            sx={{
              p: 0.35,
              opacity: 0.6,
              '&:hover': { opacity: 1 },
            }}
          >
            <ContentCopyOutlinedIcon sx={{ fontSize: 13 }} />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
};

