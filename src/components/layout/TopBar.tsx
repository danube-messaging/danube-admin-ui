import React, { useEffect, useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  MenuItem,
  Select,
  Stack,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material/Select';
import { Link as RouterLink } from 'react-router-dom';
import DarkModeIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeIcon from '@mui/icons-material/LightModeOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import RefreshIcon from '@mui/icons-material/Refresh';
import KeyIcon from '@mui/icons-material/VpnKeyOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { useThemeMode } from '../../app/themeMode';
import { useRefresh, type RefreshIntervalOption } from '../../app/RefreshContext';
import { clearAuthToken, getAuthToken, setAuthToken } from '../../lib/api';
import { useToast } from '../common/ToastContext';
import danubeLogo from '../../assets/danube.png';
import { LiveIndicator } from '../common/LiveIndicator';
import { QuickJumpDialog } from './QuickJumpDialog';

interface TopBarProps {
  onMenuClick?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onMenuClick }) => {
  const { mode, setMode } = useThemeMode();
  const { refreshIntervalMs, isTransitioning, setRefreshIntervalMs, refreshNow } = useRefresh();
  const { showToast } = useToast();

  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState(() => getAuthToken());
  const [hasToken, setHasToken] = useState(() => Boolean(getAuthToken()));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const resolvedMode = React.useMemo(() => {
    if (mode === 'system') {
      if (typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      return 'light';
    }
    return mode;
  }, [mode]);

  const handleToggle = () => {
    setMode(resolvedMode === 'dark' ? 'light' : 'dark');
  };

  const handleIntervalChange = (e: SelectChangeEvent<number>) => {
    setRefreshIntervalMs(Number(e.target.value) as RefreshIntervalOption);
  };

  const handleSaveToken = () => {
    if (tokenInput.trim()) {
      setAuthToken(tokenInput);
      setHasToken(true);
      showToast('Bearer token saved for console requests', 'success');
    } else {
      clearAuthToken();
      setHasToken(false);
      showToast('Bearer token cleared', 'info');
    }
    setTokenOpen(false);
    refreshNow();
  };

  const handleClearToken = () => {
    clearAuthToken();
    setTokenInput('');
    setHasToken(false);
    setTokenOpen(false);
    showToast('Bearer token cleared', 'info');
    refreshNow();
  };

  return (
    <>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: (t) => t.zIndex.drawer + 1,
          backgroundColor: 'background.paper',
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: 'divider',
          borderRadius: 0,
          displayPrint: 'none',
        }}
      >
        <Toolbar sx={{ gap: 1 }}>
          <IconButton
            color="inherit"
            edge="start"
            onClick={onMenuClick}
            aria-label="open navigation"
            sx={{ mr: 0.5 }}
          >
            <MenuIcon />
          </IconButton>

          <Stack
            direction="row"
            alignItems="center"
            component={RouterLink}
            to="/"
            sx={{
              textDecoration: 'none',
              color: 'inherit',
              cursor: 'pointer',
              mr: 1,
            }}
          >
            <Box
              component="img"
              src={danubeLogo}
              alt="Danube logo"
              sx={{ height: 26, width: 26, mr: 1, borderRadius: '6px' }}
            />
            <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: '-0.01em' }}>
              Danube Admin
            </Typography>
          </Stack>

          <Box sx={{ flexGrow: 1 }} />

          <Stack direction="row" alignItems="center" gap={1}>
            <Tooltip title="Quick Jump (Ctrl+K / Cmd+K)">
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<SearchIcon fontSize="small" />}
                onClick={() => setQuickJumpOpen(true)}
                sx={{
                  height: 30,
                  px: 1.5,
                  borderColor: 'divider',
                  color: 'text.secondary',
                  fontSize: '0.78rem',
                  fontWeight: 500,
                  display: { xs: 'none', sm: 'inline-flex' },
                }}
              >
                Quick jump…{' '}
                <Box
                  component="kbd"
                  sx={{
                    ml: 1,
                    px: 0.6,
                    py: 0.1,
                    borderRadius: 1,
                    border: '1px solid',
                    borderColor: 'divider',
                    fontSize: '0.68rem',
                    fontFamily: 'monospace',
                  }}
                >
                  ⌘K
                </Box>
              </Button>
            </Tooltip>

            {isTransitioning && (
              <Chip
                size="small"
                color="warning"
                variant="outlined"
                label="Syncing…"
                sx={{ height: 26, fontSize: '0.72rem' }}
              />
            )}

            <Box sx={{ display: { xs: 'none', md: 'block' } }}>
              <LiveIndicator />
            </Box>

            <Tooltip title="Auto-refresh interval">
              <Select
                size="small"
                value={refreshIntervalMs}
                onChange={handleIntervalChange}
                aria-label="auto refresh interval"
                sx={{
                  height: 30,
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  borderRadius: '8px',
                  '& .MuiSelect-select': { py: 0.5, px: 1.25 },
                }}
              >
                <MenuItem value={5000}>5s</MenuItem>
                <MenuItem value={15000}>15s</MenuItem>
                <MenuItem value={30000}>30s</MenuItem>
                <MenuItem value={0}>Paused</MenuItem>
              </Select>
            </Tooltip>

            <Tooltip title="Refresh now">
              <IconButton size="small" color="inherit" onClick={refreshNow} aria-label="refresh data">
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            <Tooltip title={hasToken ? 'API auth token configured' : 'Configure API bearer token'}>
              <IconButton
                size="small"
                color={hasToken ? 'primary' : 'inherit'}
                onClick={() => {
                  setTokenInput(getAuthToken());
                  setTokenOpen(true);
                }}
                aria-label="configure bearer token"
              >
                <KeyIcon fontSize="small" />
              </IconButton>
            </Tooltip>

            <Tooltip title={resolvedMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
              <IconButton size="small" color="inherit" onClick={handleToggle} aria-label="toggle theme mode">
                {resolvedMode === 'dark' ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
          </Stack>
        </Toolbar>
      </AppBar>

      <QuickJumpDialog open={quickJumpOpen} onClose={() => setQuickJumpOpen(false)} />

      <Dialog open={tokenOpen} onClose={() => setTokenOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Console Gateway Auth Token</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Optional Bearer token sent in the <code>Authorization</code> header when connecting to a{' '}
            <code>danube console --require-auth</code> backend.
          </DialogContentText>
          <TextField
            autoFocus
            label="Bearer Token"
            type="password"
            fullWidth
            size="small"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="Paste token or leave empty"
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {hasToken && (
            <Button color="error" onClick={handleClearToken} sx={{ mr: 'auto' }}>
              Clear
            </Button>
          )}
          <Button color="inherit" onClick={() => setTokenOpen(false)}>
            Cancel
          </Button>
          <Button variant="contained" onClick={handleSaveToken}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
