import { createTheme, alpha } from '@mui/material/styles';
import { brand, gray, green, orange, red } from './themePrimitives';

// Layered surface theme with crisp 1px hairlines (MUI v7 CSS variables)
const theme = createTheme({
  cssVariables: {
    colorSchemeSelector: 'data-mui-color-scheme',
    cssVarPrefix: 'danube',
  },
  colorSchemes: {
    light: {
      palette: {
        primary: {
          light: '#818cf8',
          main: '#4f46e5',
          dark: '#3730a3',
          contrastText: '#ffffff',
        },
        info: {
          light: brand[100],
          main: brand[400],
          dark: brand[700],
          contrastText: '#ffffff',
        },
        warning: {
          light: orange[300],
          main: '#d97706',
          dark: orange[800],
        },
        error: {
          light: red[300],
          main: '#dc2626',
          dark: red[800],
        },
        success: {
          light: green[300],
          main: '#16a34a',
          dark: green[800],
        },
        grey: gray,
        divider: 'rgba(15, 23, 42, 0.09)',
        background: {
          default: '#f8fafc',
          paper: '#ffffff',
        },
        text: {
          primary: '#0f172a',
          secondary: '#475569',
        },
        action: {
          hover: alpha('#0f172a', 0.04),
          selected: alpha('#4f46e5', 0.08),
        },
      },
    },
    dark: {
      palette: {
        primary: {
          contrastText: '#ffffff',
          light: '#818cf8',
          main: '#6366f1',
          dark: '#4f46e5',
        },
        info: {
          contrastText: '#e0f2fe',
          light: '#38bdf8',
          main: '#0284c7',
          dark: '#0369a1',
        },
        warning: {
          light: orange[300],
          main: '#f59e0b',
          dark: orange[700],
        },
        error: {
          light: red[300],
          main: '#ef4444',
          dark: red[700],
        },
        success: {
          light: green[300],
          main: '#22c55e',
          dark: green[700],
        },
        grey: gray,
        divider: 'rgba(148, 163, 184, 0.14)',
        background: {
          default: '#090d16',
          paper: '#111827',
        },
        text: {
          primary: '#f8fafc',
          secondary: '#94a3b8',
        },
        action: {
          hover: alpha('#94a3b8', 0.08),
          selected: alpha('#6366f1', 0.14),
        },
      },
    },
  },
  typography: {
    fontFamily: 'Inter, sans-serif',
    h1: { fontFamily: 'Outfit, "Plus Jakarta Sans", sans-serif', fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2, letterSpacing: -0.5 },
    h2: { fontFamily: 'Outfit, "Plus Jakarta Sans", sans-serif', fontSize: '2rem', fontWeight: 700, lineHeight: 1.2 },
    h3: { fontFamily: 'Outfit, "Plus Jakarta Sans", sans-serif', fontSize: '1.65rem', fontWeight: 600, lineHeight: 1.25 },
    h4: { fontFamily: 'Outfit, "Plus Jakarta Sans", sans-serif', fontSize: '1.45rem', fontWeight: 700, lineHeight: 1.35 },
    h5: { fontFamily: 'Outfit, "Plus Jakarta Sans", sans-serif', fontSize: '1.15rem', fontWeight: 700 },
    h6: { fontFamily: 'Outfit, "Plus Jakarta Sans", sans-serif', fontSize: '1.02rem', fontWeight: 600 },
    button: { fontFamily: 'Outfit, "Plus Jakarta Sans", sans-serif', fontWeight: 600 },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundImage: 'none',
          borderRadius: 12,
          border: '1px solid',
          borderColor: theme.vars.palette.divider,
          backgroundColor: theme.vars.palette.background.paper,
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
          ...theme.applyStyles('dark', {
            boxShadow: 'none',
          }),
        }),
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          borderRadius: 12,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: ({ theme }) => ({
          borderRadius: 14,
          border: '1px solid',
          borderColor: theme.vars.palette.divider,
        }),
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          fontSize: '0.75rem',
          borderRadius: 8,
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 8,
          boxShadow: 'none',
          '&:hover': {
            boxShadow: 'none',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
        },
      },
    },
  },
});

export { theme };
