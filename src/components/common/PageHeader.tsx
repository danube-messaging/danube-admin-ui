import React from 'react';
import { Box, Breadcrumbs, Link, Stack, Typography } from '@mui/material';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import { Link as RouterLink } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  badges?: React.ReactNode;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  icon,
  breadcrumbs,
  badges,
  actions,
}) => {
  return (
    <Box mb={3}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumbs
          separator={<NavigateNextIcon fontSize="small" />}
          aria-label="breadcrumb"
          sx={{ mb: 1, '& .MuiBreadcrumbs-ol': { alignItems: 'center' } }}
        >
          {breadcrumbs.map((bc, idx) =>
            bc.to && idx < breadcrumbs.length - 1 ? (
              <Link
                key={bc.label}
                component={RouterLink}
                to={bc.to}
                underline="hover"
                color="text.secondary"
                variant="caption"
                sx={{ fontWeight: 500 }}
              >
                {bc.label}
              </Link>
            ) : (
              <Typography
                key={bc.label}
                variant="caption"
                color="text.primary"
                sx={{ fontWeight: 600 }}
              >
                {bc.label}
              </Typography>
            )
          )}
        </Breadcrumbs>
      )}

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', md: 'center' }}
        gap={2}
      >
        <Stack direction="row" alignItems="center" gap={1.5} flexWrap="wrap">
          {icon && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 42,
                height: 42,
                borderRadius: 2,
                bgcolor: 'action.hover',
                border: '1px solid',
                borderColor: 'divider',
                color: 'primary.main',
                flexShrink: 0,
              }}
            >
              {icon}
            </Box>
          )}
          <Box>
            <Stack direction="row" alignItems="center" gap={1.2} flexWrap="wrap">
              <Typography
                variant="h4"
                sx={{ fontWeight: 700, fontFamily: 'Outfit, sans-serif', wordBreak: 'break-word' }}
              >
                {title}
              </Typography>
              {badges}
            </Stack>
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                {subtitle}
              </Typography>
            )}
          </Box>
        </Stack>

        {actions && (
          <Stack direction="row" alignItems="center" gap={1.25} flexWrap="wrap">
            {actions}
          </Stack>
        )}
      </Stack>
    </Box>
  );
};

