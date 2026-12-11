import React, { useEffect, useRef, useState } from 'react';
import { Box, CssBaseline, Toolbar, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Outlet } from 'react-router-dom';
import { TopBar } from './TopBar';
import { SideNav } from './SideNav';

export const AppLayout: React.FC = () => {
  const theme = useTheme();
  const isOverMd = useMediaQuery(theme.breakpoints.up('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopExpanded, setDesktopExpanded] = useState<boolean>(() => {
    const v = localStorage.getItem('nav.desktopExpanded');
    return v === null ? true : v === 'true';
  });
  const handleDrawerToggle = () => setMobileOpen((prev: boolean) => !prev);
  const handleMenuClick = () => {
    if (isOverMd) {
      setDesktopExpanded((prev: boolean) => !prev);
    } else {
      setMobileOpen((prev: boolean) => !prev);
    }
  };
  const isNavigationExpanded = isOverMd ? desktopExpanded : true;
  const layoutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('nav.desktopExpanded', String(desktopExpanded));
  }, [desktopExpanded]);

  return (
    <Box ref={layoutRef} sx={{ display: 'flex', position: 'relative', minHeight: '100vh', width: '100%' }}>
      <CssBaseline />
      <TopBar onMenuClick={handleMenuClick} />
      <SideNav
        mobileOpen={mobileOpen}
        onClose={handleDrawerToggle}
        expanded={isNavigationExpanded}
        container={layoutRef.current ?? undefined}
      />
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          bgcolor: 'background.default',
          minHeight: '100vh',
          px: { xs: 2, sm: 3, lg: 4 },
          py: 3,
        }}
      >
        <Toolbar />
        <Box sx={{ maxWidth: 1440, mx: 'auto', width: '100%' }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
};
