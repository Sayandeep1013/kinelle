import { createTheme, alpha } from '@mui/material/styles';

/**
 * Kinelle — clean modern dark theme.
 *
 * Glass surfaces with soft 1px edges, rounded corners, pill buttons, Inter
 * throughout. The era accent (ThemeModeProvider) still drives every glow,
 * ring and active state, over the MoltenMetal background.
 */

const PALETTE = {
  voidBlack: '#07070a',
  voidElevated: '#101016',
  noirRed: '#D72638',
  noirRedGlow: 'rgba(215, 38, 56, 0.4)',
  neonCrimson: '#FF0040',
  synthPurple: '#B829DD',
  synthPurpleGlow: 'rgba(184, 41, 221, 0.3)',
  radioGold: '#E0BE5A',
  radioGoldGlow: 'rgba(224, 190, 90, 0.28)',
  warmCream: '#ECEAE4',
  haloWhite: '#F7F7F8',
  haloGold: '#C9A227',
  haloGoldGlow: 'rgba(201, 162, 39, 0.25)',
  flameOrange: '#FF5A36',
};

const FONT = '"Inter", "Helvetica Neue", "Arial", sans-serif';
const RING = (c: string) => `0 0 0 1px ${c}`;
const SOFT = '0 10px 30px rgba(0, 0, 0, 0.35)';

const theme = createTheme({
  cssVariables: true,
  defaultColorScheme: 'dark',
  breakpoints: {
    values: { xs: 0, sm: 600, md: 900, lg: 1200, xl: 1536, tv: 1920 },
  },
  colorSchemes: {
    dark: {
      palette: {
        primary: { main: PALETTE.noirRed, light: alpha(PALETTE.noirRed, 0.85), dark: alpha(PALETTE.noirRed, 0.7), contrastText: PALETTE.haloWhite },
        secondary: { main: PALETTE.neonCrimson, contrastText: PALETTE.haloWhite },
        error: { main: PALETTE.flameOrange },
        warning: { main: PALETTE.radioGold },
        info: { main: PALETTE.synthPurple },
        success: { main: PALETTE.haloGold },
        background: { default: PALETTE.voidBlack, paper: PALETTE.voidElevated },
        text: { primary: PALETTE.haloWhite, secondary: '#A3A3AD', disabled: '#62626b' },
        divider: 'rgba(255, 255, 255, 0.08)',
      },
    },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: FONT,
    h1: { fontSize: 'clamp(2.2rem, 6vw, 3.8rem)', fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.03em' },
    h2: { fontSize: 'clamp(1.8rem, 4.6vw, 3rem)', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.03em' },
    h3: { fontSize: 'clamp(1.5rem, 3.4vw, 2.3rem)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.025em' },
    h4: { fontSize: 'clamp(1.3rem, 2.8vw, 1.85rem)', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' },
    h5: { fontSize: 'clamp(1.1rem, 2.2vw, 1.35rem)', fontWeight: 700, letterSpacing: '-0.01em' },
    h6: { fontSize: '1.05rem', fontWeight: 700, letterSpacing: '-0.01em' },
    subtitle1: { fontWeight: 500 },
    subtitle2: { fontWeight: 600 },
    body1: { color: PALETTE.warmCream, lineHeight: 1.6 },
    body2: { lineHeight: 1.5 },
    button: { fontWeight: 600, letterSpacing: '0.005em', textTransform: 'none' },
    caption: { color: '#A3A3AD', letterSpacing: '0.01em' },
    overline: { fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', fontSize: '0.72rem' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': {
          '--void-black': PALETTE.voidBlack,
          '--void-elevated': PALETTE.voidElevated,
          '--glass-dark': 'rgba(16, 16, 22, 0.78)',
          '--panel': 'rgba(18, 18, 25, 0.72)',
          '--panel-solid': '#14141b',
          '--line': 'rgba(255, 255, 255, 0.09)',
          '--line-strong': 'rgba(255, 255, 255, 0.16)',
          '--px': '3px',
          '--r': '12px',
          '--r-lg': '18px',
          '--font-display': FONT,
          '--font-body': FONT,
          '--font-mono': FONT,
          '--noir-red': PALETTE.noirRed,
          '--noir-red-glow': PALETTE.noirRedGlow,
          '--neon-crimson': PALETTE.neonCrimson,
          '--synth-purple': PALETTE.synthPurple,
          '--synth-purple-glow': PALETTE.synthPurpleGlow,
          '--radio-gold': PALETTE.radioGold,
          '--radio-gold-glow': PALETTE.radioGoldGlow,
          '--warm-cream': PALETTE.warmCream,
          '--halo-white': PALETTE.haloWhite,
          '--halo-gold': PALETTE.haloGold,
          '--halo-gold-glow': PALETTE.haloGoldGlow,
          '--flame-orange': PALETTE.flameOrange,
          '--text-primary': PALETTE.haloWhite,
          '--text-secondary': '#A3A3AD',
          '--text-muted': '#62626b',
          '--border-subtle': 'rgba(255, 255, 255, 0.08)',
          '--border-glow': 'rgba(215, 38, 56, 0.3)',
          '--nav-h': '0px',
          '--accent': '#FF1E3C',
          '--accent-deep': '#D72638',
          '--button-from': '#D91A33',
          '--on-accent': '#FFFFFF',
          '--accent-rgb': '255, 30, 60',
          '--accent-glow': 'rgba(255, 30, 60, 0.4)',
          '--accent-dim': 'rgba(255, 30, 60, 0.14)',
        },
        // scrollbar-color is inherited: pages, panels and drawers all get it
        // (Windows draws grey bars otherwise)
        html: { backgroundColor: PALETTE.voidBlack, scrollbarColor: 'rgba(255,255,255,0.2) transparent', scrollbarWidth: 'thin' },
        'html, body, #root': { minHeight: '100vh', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' },
        body: {
          overflowX: 'hidden',
          color: PALETTE.haloWhite,
          backgroundColor: 'transparent',
          WebkitFontSmoothing: 'antialiased',
          scrollbarWidth: 'thin',
          scrollbarColor: 'rgba(255,255,255,0.18) transparent',
          '&::-webkit-scrollbar': { width: '10px', height: '10px' },
          '&::-webkit-scrollbar-track': { background: 'transparent' },
          '&::-webkit-scrollbar-thumb': { backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 10, border: `3px solid ${PALETTE.voidBlack}` },
        },
        ':focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
        'a:focus-visible, button:focus-visible, [role="button"]:focus-visible, [tabindex]:focus-visible': {
          outline: '2px solid var(--accent)',
          outlineOffset: '2px',
          boxShadow: '0 0 0 6px var(--accent-dim)',
        },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { transitionDuration: '0.01ms !important' },
        },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 999,
          minHeight: 44,
          padding: '0 22px',
          margin: 3,
          transition: 'background-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease, color 0.2s ease',
          '&:active': { transform: 'scale(0.98)' },
          '&.Mui-disabled': { opacity: 0.45 },
        },
        sizeSmall: { minHeight: 40, padding: '0 16px', fontSize: '0.85rem' },
        sizeLarge: { minHeight: 50, padding: '0 28px', fontSize: '1rem' },
        containedPrimary: {
          background: 'linear-gradient(135deg, var(--button-from), var(--accent-deep))',
          color: 'var(--on-accent)',
          boxShadow: '0 8px 24px -6px var(--accent-glow)',
          animation: 'heartbeat-pulse 4s ease-in-out infinite',
          '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          '&:hover': { boxShadow: '0 10px 30px -6px var(--accent-glow)', filter: 'brightness(1.08)' },
        },
        containedError: { background: '#c2342b', '&:hover': { background: '#d8433a' } },
        outlined: {
          border: 'none',
          backgroundColor: 'rgba(255, 255, 255, 0.06)',
          boxShadow: RING('rgba(255,255,255,0.14)'),
          color: PALETTE.haloWhite,
          backdropFilter: 'blur(10px)',
          '&:hover': { border: 'none', backgroundColor: 'rgba(var(--accent-rgb), 0.14)', boxShadow: RING('rgba(var(--accent-rgb), 0.55)') },
        },
        outlinedError: { boxShadow: RING('rgba(255, 90, 54, 0.55)'), color: '#ffb7a3', '&:hover': { backgroundColor: 'rgba(255, 90, 54, 0.12)' } },
        text: { color: PALETTE.radioGold, '&:hover': { backgroundColor: 'rgba(224, 190, 90, 0.1)' } },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { borderRadius: 999, minWidth: 44, minHeight: 44, transition: 'background-color 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease', '&:active': { transform: 'scale(0.95)' } },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          background: 'var(--panel)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: 'none',
          borderRadius: 14,
          overflow: 'hidden',
          margin: 3,
          boxShadow: RING('var(--line)'),
          transition: 'transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.25s ease',
          '&:hover, &:focus-within': {
            transform: 'translateY(-4px)',
            boxShadow: `${RING('rgba(var(--accent-rgb), 0.55)')}, 0 18px 40px -12px rgba(0,0,0,0.6), 0 0 30px -10px var(--accent-glow)`,
          },
          '@media (hover: none)': { '&:hover': { transform: 'none', boxShadow: RING('var(--line)') } },
        },
      },
    },
    MuiCardActionArea: {
      styleOverrides: { root: { '&.Mui-focusVisible': { outline: 'none' } }, focusHighlight: { background: 'var(--accent)' } },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none', backgroundColor: 'var(--panel-solid)', borderRadius: 16 },
        outlined: { border: 'none', boxShadow: RING('var(--line)') },
      },
    },
    MuiMenu: { styleOverrides: { paper: { borderRadius: 14, boxShadow: `${RING('var(--line-strong)')}, ${SOFT}`, marginTop: 6 } } },
    MuiPopover: { styleOverrides: { paper: { borderRadius: 16, boxShadow: `${RING('var(--line-strong)')}, ${SOFT}` } } },
    MuiDialog: { styleOverrides: { paper: { backgroundColor: 'var(--panel-solid)', borderRadius: 20, boxShadow: `${RING('var(--line-strong)')}, 0 30px 80px rgba(0,0,0,0.6)`, margin: 20 } } },
    MuiDialogTitle: { styleOverrides: { root: { fontWeight: 700, letterSpacing: '-0.01em' } } },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(8, 8, 11, 0.72)',
          backdropFilter: 'blur(20px) saturate(1.3)',
          WebkitBackdropFilter: 'blur(20px) saturate(1.3)',
          borderBottom: 'none',
          boxShadow: '0 1px 0 0 var(--line)',
          backgroundImage: 'none',
          paddingTop: 'env(safe-area-inset-top)',
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { height: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.1)' },
        bar: { borderRadius: 4, background: 'linear-gradient(90deg, var(--accent), var(--radio-gold))' },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { backgroundColor: 'rgba(255, 255, 255, 0.06)', border: 'none', boxShadow: RING('var(--line-strong)'), borderRadius: 999, fontWeight: 500, margin: 2 },
        outlined: { border: 'none' },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            backgroundColor: 'rgba(255, 255, 255, 0.05)',
            borderRadius: 12,
            boxShadow: RING('var(--line)'),
            transition: 'box-shadow 0.2s ease, background-color 0.2s ease',
            '& fieldset': { border: 'none' },
            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.07)' },
            '&.Mui-focused': { backgroundColor: 'rgba(255, 255, 255, 0.08)', boxShadow: `${RING('rgba(var(--accent-rgb), 0.7)')}, 0 0 0 4px var(--accent-dim)` },
          },
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundColor: 'rgba(255, 255, 255, 0.05)',
          boxShadow: RING('var(--line)'),
          '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
          '&.Mui-focused': { boxShadow: `${RING('rgba(var(--accent-rgb), 0.7)')}, 0 0 0 4px var(--accent-dim)` },
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          minHeight: 44,
          borderRadius: 10,
          margin: '2px 6px',
          '&.Mui-selected': { backgroundColor: 'var(--accent-dim)' },
          '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: -2 },
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: { minHeight: 44, borderRadius: 10, '&.Mui-selected': { backgroundColor: 'var(--accent-dim)' }, '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: -2 } },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: { backgroundColor: 'var(--panel-solid)', borderLeft: 'none', borderRadius: 0, boxShadow: '-1px 0 0 0 var(--line-strong), -20px 0 60px rgba(0,0,0,0.5)' },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        root: { width: 56, height: 34, padding: 7 },
        switchBase: {
          padding: 9,
          '&.Mui-checked': { transform: 'translateX(22px)', color: '#fff', '& + .MuiSwitch-track': { backgroundColor: 'var(--accent)', opacity: 1 } },
        },
        thumb: { width: 16, height: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.4)' },
        track: { borderRadius: 20, opacity: 1, backgroundColor: 'rgba(255,255,255,0.18)' },
      },
    },
    MuiSlider: {
      styleOverrides: {
        root: { height: 4 },
        rail: { opacity: 1, backgroundColor: 'rgba(255,255,255,0.18)' },
        track: { border: 'none', background: 'var(--accent)' },
        thumb: {
          width: 14,
          height: 14,
          backgroundColor: '#fff',
          boxShadow: '0 0 0 4px rgba(var(--accent-rgb), 0.25)',
          '&:hover, &.Mui-focusVisible': { boxShadow: '0 0 0 8px rgba(var(--accent-rgb), 0.25)' },
        },
        valueLabel: { borderRadius: 8, backgroundColor: 'var(--panel-solid)', boxShadow: RING('var(--line-strong)'), fontWeight: 600 },
        mark: { width: 2, height: 4, borderRadius: 1 },
      },
    },
    MuiTooltip: {
      defaultProps: { disableTouchListener: true, enterDelay: 500 },
      styleOverrides: { tooltip: { borderRadius: 8, fontSize: '0.8rem', fontWeight: 500, backgroundColor: 'rgba(20,20,26,0.95)', boxShadow: RING('var(--line-strong)') } },
    },
    MuiSkeleton: { styleOverrides: { root: { backgroundColor: 'rgba(255,255,255,0.07)' } } },
    MuiDivider: { styleOverrides: { root: { borderColor: 'rgba(255,255,255,0.08)' } } },
  },
});

declare module '@mui/material/styles' {
  interface BreakpointOverrides {
    tv: true;
  }
}

export default theme;
