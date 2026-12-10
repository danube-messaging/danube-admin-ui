import React from 'react';
import {
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/SpaceDashboardOutlined';
import StorageIcon from '@mui/icons-material/StorageOutlined';
import TopicIcon from '@mui/icons-material/TopicOutlined';
import SchemaIcon from '@mui/icons-material/SchemaOutlined';
import SecurityIcon from '@mui/icons-material/ShieldOutlined';
import { Link as RouterLink, useLocation } from 'react-router-dom';

export const collapsedWidth = 72;
export const expandedWidth = 228;

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  match: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Cluster',
    to: '/cluster',
    icon: <DashboardIcon fontSize="small" />,
    match: (p) => p === '/' || p.startsWith('/cluster') || p.startsWith('/brokers'),
  },
  {
    label: 'Topics',
    to: '/topics',
    icon: <TopicIcon fontSize="small" />,
    match: (p) => p.startsWith('/topics'),
  },
  {
    label: 'Namespaces',
    to: '/namespaces',
    icon: <StorageIcon fontSize="small" />,
    match: (p) => p.startsWith('/namespaces'),
  },
  {
    label: 'Schemas',
    to: '/schemas',
    icon: <SchemaIcon fontSize="small" />,
    match: (p) => p.startsWith('/schemas'),
  },
  {
    label: 'Security',
    to: '/security',
    icon: <SecurityIcon fontSize="small" />,
    match: (p) => p.startsWith('/security'),
  },
];

interface SideNavProps {
  mobileOpen: boolean;
  onClose: () => void;
  expanded: boolean;
  container?: HTMLElement | undefined;
}

export const SideNav: React.FC<SideNavProps> = ({ mobileOpen, onClose, expanded, container }) => {
  const { pathname } = useLocation();
  const width = expanded ? expandedWidth : collapsedWidth;

  const renderNavItems = (mini: boolean, closeOnClick: boolean) => (
    <List sx={{ px: mini ? 1 : 1.5, py: 1.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      {NAV_ITEMS.map((item) => {
        const selected = item.match(pathname);
        const button = (
          <ListItemButton
            key={item.to}
            component={RouterLink}
            to={item.to}
            selected={selected}
            onClick={closeOnClick ? onClose : undefined}
            sx={{
              position: 'relative',
              minHeight: 44,
              justifyContent: mini ? 'center' : 'flex-start',
              px: mini ? 1 : 1.5,
              borderRadius: '10px',
              color: selected ? 'primary.main' : 'text.secondary',
              transition: (t) => t.transitions.create(['background-color', 'color'], { duration: t.transitions.duration.shorter }),
              '&:hover': {
                backgroundColor: 'action.hover',
                color: 'text.primary',
              },
              '&.Mui-selected': {
                backgroundColor: 'action.selected',
                color: 'primary.main',
              },
              '&.Mui-selected:hover': {
                backgroundColor: 'action.selected',
              },
              '&.Mui-selected::before': {
                content: '""',
                position: 'absolute',
                left: 0,
                top: 8,
                bottom: 8,
                width: 3,
                bgcolor: 'primary.main',
                borderRadius: 2,
              },
            }}
          >
            <ListItemIcon
              sx={{
                minWidth: 0,
                mr: mini ? 0 : 1.5,
                justifyContent: 'center',
                color: 'inherit',
              }}
            >
              {item.icon}
            </ListItemIcon>
            {!mini && (
              <ListItemText
                primary={item.label}
                primaryTypographyProps={{
                  fontSize: '0.875rem',
                  fontWeight: selected ? 600 : 500,
                }}
              />
            )}
          </ListItemButton>
        );

        return mini ? (
          <Tooltip key={item.to} title={item.label} placement="right">
            {button}
          </Tooltip>
        ) : (
          button
        );
      })}
    </List>
  );

  return (
    <Box component="nav" sx={{ width: { md: width }, flexShrink: { md: 0 } }} aria-label="sidebar navigation">
      {/* Temporary drawer for mobile */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={onClose}
        container={container}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': {
            width: expandedWidth,
            boxSizing: 'border-box',
            bgcolor: 'background.default',
            color: 'text.primary',
            borderRight: '1px solid',
            borderColor: 'divider',
            borderRadius: 0,
          },
        }}
      >
        <Toolbar />
        {renderNavItems(false, true)}
      </Drawer>

      {/* Permanent drawer for desktop */}
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          '& .MuiDrawer-paper': {
            width,
            overflowX: 'hidden',
            boxSizing: 'border-box',
            bgcolor: 'background.default',
            color: 'text.primary',
            borderRight: '1px solid',
            borderColor: 'divider',
            borderRadius: 0,
            transition: (t) => t.transitions.create('width', { duration: t.transitions.duration.shorter }),
          },
        }}
        open
      >
        <Toolbar />
        <Box sx={{ flexGrow: 1 }}>{renderNavItems(!expanded, false)}</Box>
        {expanded && (
          <Box sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider' }}>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ fontWeight: 500 }}>
              Danube Console
            </Typography>
            <Typography variant="caption" color="text.disabled">
              Cluster Observability
            </Typography>
          </Box>
        )}
      </Drawer>
    </Box>
  );
};
