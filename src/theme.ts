import { createTheme } from '@mui/material/styles';

/**
 * Kinelle — Liquid Glass theme (the `modern` branch).
 *
 * Two layers, as Apple draws them: content (posters, lists, settings rows)
 * sits on the ambient background with no glass; controls (bars, menus,
 * sheets, the player's buttons) float above it in glass. The glass itself
 * comes from styles/liquid.css so its strength can drop on slow devices.
 * The era (ThemeModeProvider) sets the accent through --accent*.
 */

const INK = '#F5F5F7';
const INK_2 = 'rgba(235, 235, 245, 0.64)';
const INK_3 = 'rgba(235, 235, 245, 0.38)';
const FONT = '"Inter", -apple-system, "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif';

/** A glass surface as one style object, for MUI slots */
const GLASS = {
  background: 'var(--glass-sheen), var(--glass-tint-strong)',
  backdropFilter: 'var(--glass-filter)',
  WebkitBackdropFilter: 'var(--glass-filter)',
  boxShadow: 'var(--glass-rim), 0 24px 60px -12px rgba(0,0,0,0.6)',
  backgroundColor: 'transparent',
  // Never glass on glass: secondary buttons inside become plain fills
  '& .MuiButton-outlined': { background: 'rgba(255,255,255,0.1)', backdropFilter: 'none', WebkitBackdropFilter: 'none', boxShadow: 'none' },
  '& .MuiButton-outlined:hover': { background: 'rgba(255,255,255,0.16)' },
} as const;

const theme = createTheme({
  cssVariables: true,
  defaultColorScheme: 'dark',
  breakpoints: {
    values: { xs: 0, sm: 600, md: 900, lg: 1200, xl: 1536, tv: 1920 },
  },
  colorSchemes: {
    dark: {
      palette: {
        primary: { main: '#FF1E3C', contrastText: '#fff' },
        secondary: { main: '#0A84FF', contrastText: '#fff' },
        error: { main: '#FF453A' },
        warning: { main: '#FFD60A' },
        info: { main: '#64D2FF' },
        success: { main: '#30D158' },
        background: { default: '#060609', paper: '#16161c' },
        text: { primary: INK, secondary: INK_2, disabled: INK_3 },
        divider: 'rgba(255, 255, 255, 0.08)',
      },
    },
  },
  shape: { borderRadius: 14 },
  typography: {
    fontFamily: FONT,
    h1: { fontSize: 'clamp(2.1rem, 6vw, 3.4rem)', fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.035em' },
    h2: { fontSize: 'clamp(1.9rem, 4.8vw, 2.8rem)', fontWeight: 700, lineHeight: 1.08, letterSpacing: '-0.03em' },
    h3: { fontSize: 'clamp(1.6rem, 3.6vw, 2.3rem)', fontWeight: 700, lineHeight: 1.12, letterSpacing: '-0.028em' },
    h4: { fontSize: 'clamp(1.45rem, 3vw, 1.9rem)', fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.025em' },
    h5: { fontSize: 'clamp(1.15rem, 2.2vw, 1.35rem)', fontWeight: 650, letterSpacing: '-0.02em' },
    h6: { fontSize: '1.05rem', fontWeight: 650, letterSpacing: '-0.015em' },
    subtitle1: { fontWeight: 500 },
    subtitle2: { fontWeight: 600, letterSpacing: '-0.01em' },
    body1: { lineHeight: 1.55, letterSpacing: '-0.005em' },
    body2: { lineHeight: 1.45 },
    button: { fontWeight: 600, letterSpacing: '-0.01em', textTransform: 'none' },
    caption: { color: INK_2, letterSpacing: 0 },
    overline: { fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', fontSize: '0.72rem', color: INK_2 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        ':root': {
          '--void-black': '#060609',
          '--void-elevated': '#121217',
          '--panel': 'rgba(255, 255, 255, 0.045)',
          '--panel-solid': '#17171d',
          '--line': 'rgba(255, 255, 255, 0.08)',
          '--line-strong': 'rgba(255, 255, 255, 0.16)',
          '--r': '14px',
          '--r-lg': '22px',
          '--font-display': FONT,
          '--font-body': FONT,
          '--font-mono': FONT,
          '--halo-white': INK,
          '--text-primary': INK,
          '--text-secondary': INK_2,
          '--text-muted': INK_3,
          '--nav-h': '0px',
          '--accent': '#FF1E3C',
          '--accent-deep': '#D72638',
          '--button-from': '#D91A33',
          '--on-accent': '#FFFFFF',
          '--accent-rgb': '255, 30, 60',
          '--accent-glow': 'rgba(255, 30, 60, 0.4)',
          '--accent-dim': 'rgba(255, 30, 60, 0.15)',
        },
        html: { backgroundColor: '#060609', colorScheme: 'dark', scrollbarColor: 'rgba(255,255,255,0.2) transparent', scrollbarWidth: 'thin' },
        'html, body, #root': { minHeight: '100vh', touchAction: 'manipulation', WebkitTapHighlightColor: 'transparent' },
        body: {
          overflowX: 'hidden',
          color: INK,
          backgroundColor: 'transparent',
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
          fontFeatureSettings: '"cv11", "ss01", "ss03"',
          '&::-webkit-scrollbar': { width: '10px', height: '10px' },
          '&::-webkit-scrollbar-track': { background: 'transparent' },
          '&::-webkit-scrollbar-thumb': { backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 10, border: '3px solid #060609' },
        },
        '::selection': { backgroundColor: 'rgba(var(--accent-rgb), 0.35)' },
        ':focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
        'a:focus-visible, button:focus-visible, [role="button"]:focus-visible, [tabindex]:focus-visible': {
          outline: '2px solid var(--accent)',
          outlineOffset: '2px',
        },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { transitionDuration: '0.01ms !important' },
        },
      },
    },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 999,
          minHeight: 44,
          padding: '0 20px',
          gap: 2,
          transition: 'transform 160ms var(--ease-out), background-color 200ms ease, box-shadow 200ms ease, filter 200ms ease',
          '&:active': { transform: 'scale(0.96)' },
          '&.Mui-disabled': { opacity: 0.4 },
        },
        startIcon: { marginRight: 6, '& > svg': { fontSize: '1.2em' } },
        endIcon: { marginLeft: 6, '& > svg': { fontSize: '1.2em' } },
        sizeSmall: { minHeight: 36, padding: '0 14px', fontSize: '0.85rem' },
        sizeLarge: { minHeight: 52, padding: '0 26px', fontSize: '1.02rem' },
        // The one tinted action on a screen: accent glass
        containedPrimary: {
          background: 'linear-gradient(180deg, rgba(255,255,255,0.2), rgba(255,255,255,0) 60%), var(--button-from)',
          color: 'var(--on-accent)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 0 0 1px rgba(255,255,255,0.12), 0 10px 28px -8px var(--accent-glow)',
          '&:hover': { background: 'linear-gradient(180deg, rgba(255,255,255,0.26), rgba(255,255,255,0) 60%), var(--accent)' },
        },
        containedError: {
          background: '#FF453A',
          color: '#fff',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.3)',
          '&:hover': { background: '#ff5c52' },
        },
        // Secondary actions: untinted glass capsules
        outlined: {
          border: 'none',
          color: INK,
          background: 'var(--glass-sheen), rgba(255,255,255,0.1)',
          backdropFilter: 'var(--glass-filter)',
          WebkitBackdropFilter: 'var(--glass-filter)',
          boxShadow: 'var(--glass-rim)',
          '&:hover': { border: 'none', background: 'var(--glass-sheen), rgba(255,255,255,0.16)' },
        },
        outlinedError: { color: '#FF6961', '&:hover': { background: 'var(--glass-sheen), rgba(255,69,58,0.16)' } },
        text: { color: 'var(--accent)', '&:hover': { backgroundColor: 'rgba(var(--accent-rgb), 0.1)' } },
        textInherit: { color: 'inherit' },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          minWidth: 44,
          minHeight: 44,
          transition: 'transform 160ms var(--ease-out), background-color 160ms ease',
          '&:active': { transform: 'scale(0.9)' },
          '& svg': { fontSize: 22 },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        // Content layer: no glass, no frame; the poster art carries the card
        root: { background: 'transparent', border: 'none', boxShadow: 'none', borderRadius: 0, overflow: 'visible' },
      },
    },
    MuiCardActionArea: {
      styleOverrides: { root: { borderRadius: 16, '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: 3 } }, focusHighlight: { display: 'none' } },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none', backgroundColor: '#17171d', borderRadius: 20 },
        outlined: { border: 'none', boxShadow: 'inset 0 0 0 1px var(--line)' },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { ...GLASS, borderRadius: 20, marginTop: 8, minWidth: 220 },
        list: { padding: 6 },
      },
    },
    MuiPopover: { styleOverrides: { paper: { ...GLASS, borderRadius: 24 } } },
    MuiBackdrop: { styleOverrides: { root: { backgroundColor: 'rgba(0,0,0,0.45)' }, invisible: { backgroundColor: 'transparent' } } },
    MuiDialog: {
      styleOverrides: {
        paper: { ...GLASS, borderRadius: 28, margin: 16, padding: 4 },
      },
    },
    MuiDialogTitle: { styleOverrides: { root: { fontWeight: 700, letterSpacing: '-0.02em', fontSize: '1.2rem', paddingBottom: 6 } } },
    MuiDialogContentText: { styleOverrides: { root: { color: INK_2 } } },
    MuiDialogActions: { styleOverrides: { root: { padding: '8px 20px 18px', gap: 8 } } },
    MuiAppBar: { styleOverrides: { root: { backgroundColor: 'transparent', backgroundImage: 'none', boxShadow: 'none' } } },
    MuiLinearProgress: {
      styleOverrides: {
        root: { height: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)' },
        bar: { borderRadius: 4, background: 'var(--accent)' },
      },
    },
    MuiCircularProgress: { defaultProps: { thickness: 4.5 }, styleOverrides: { root: { color: 'var(--accent)' } } },
    MuiChip: {
      styleOverrides: {
        root: { backgroundColor: 'rgba(255, 255, 255, 0.08)', border: 'none', borderRadius: 999, fontWeight: 500, color: INK },
        outlined: { border: 'none' },
      },
    },
    MuiInputBase: { styleOverrides: { input: { '&::placeholder': { color: INK_3, opacity: 1 } } } },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            backgroundColor: 'rgba(255, 255, 255, 0.08)',
            borderRadius: 999,
            transition: 'box-shadow 200ms ease, background-color 200ms ease',
            '& fieldset': { border: 'none' },
            '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.11)' },
            '&.Mui-focused': { backgroundColor: 'rgba(255, 255, 255, 0.12)', boxShadow: '0 0 0 2px rgba(var(--accent-rgb), 0.6)' },
          },
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          backgroundColor: 'rgba(255, 255, 255, 0.08)',
          '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
          '&.Mui-focused': { boxShadow: '0 0 0 2px rgba(var(--accent-rgb), 0.6)' },
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          minHeight: 44,
          borderRadius: 14,
          margin: '1px 0',
          '&:hover': { backgroundColor: 'rgba(255,255,255,0.08)' },
          '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: 'rgba(255,255,255,0.12)' },
          '&.Mui-focusVisible': { backgroundColor: 'rgba(255,255,255,0.12)', outline: '2px solid var(--accent)', outlineOffset: -2 },
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: { minHeight: 44, borderRadius: 14, '&.Mui-selected': { backgroundColor: 'rgba(255,255,255,0.1)' }, '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: -2 } },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        // A floating sheet, inset from the screen edge
        paper: {
          ...GLASS,
          border: 'none',
          borderRadius: 28,
          margin: 10,
          height: 'calc(100% - 20px)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        },
        paperAnchorBottom: { height: 'auto', maxHeight: '82vh', margin: '0 8px 8px', borderRadius: 30 },
      },
    },
    MuiSwitch: {
      // iOS proportions: 51×31 track, 27px knob
      styleOverrides: {
        root: { width: 51, height: 31, padding: 0, margin: 4, overflow: 'visible' },
        switchBase: {
          padding: 2,
          transitionDuration: '300ms',
          transitionTimingFunction: 'var(--spring)',
          '&.Mui-checked': { transform: 'translateX(20px)', color: '#fff', '& + .MuiSwitch-track': { backgroundColor: 'var(--accent)', opacity: 1 } },
          '&.Mui-focusVisible .MuiSwitch-thumb': { outline: '2px solid var(--accent)', outlineOffset: 2 },
        },
        thumb: { width: 27, height: 27, boxShadow: '0 3px 8px rgba(0,0,0,0.25), 0 1px 1px rgba(0,0,0,0.16)' },
        track: { borderRadius: 16, opacity: 1, backgroundColor: 'rgba(120,120,128,0.32)', transition: 'background-color 250ms ease' },
      },
    },
    MuiSlider: {
      styleOverrides: {
        root: { height: 5, padding: '14px 0' },
        rail: { opacity: 1, backgroundColor: 'rgba(255,255,255,0.2)' },
        track: { border: 'none', background: '#fff' },
        thumb: {
          width: 18,
          height: 18,
          backgroundColor: '#fff',
          boxShadow: '0 2px 8px rgba(0,0,0,0.35)',
          transition: 'width 160ms var(--ease-out), height 160ms var(--ease-out), box-shadow 160ms ease',
          '&:hover, &.Mui-focusVisible': { boxShadow: '0 0 0 6px rgba(255,255,255,0.16)' },
          '&.Mui-active': { width: 24, height: 24, boxShadow: '0 0 0 8px rgba(255,255,255,0.14)' },
          '&::before': { boxShadow: 'none' },
        },
        valueLabel: { borderRadius: 10, backgroundColor: 'rgba(30,30,36,0.92)', fontWeight: 600, fontFeatureSettings: '"tnum"' },
        mark: { width: 2, height: 5, borderRadius: 1 },
      },
    },
    MuiTooltip: {
      defaultProps: { disableTouchListener: true, enterDelay: 500 },
      styleOverrides: {
        tooltip: { borderRadius: 10, fontSize: '0.78rem', fontWeight: 500, padding: '6px 10px', background: 'rgba(30,30,36,0.92)', backdropFilter: 'blur(12px)', boxShadow: 'var(--glass-rim)' },
      },
    },
    MuiSkeleton: { defaultProps: { animation: 'wave' }, styleOverrides: { root: { backgroundColor: 'rgba(255,255,255,0.07)' } } },
    MuiDivider: { styleOverrides: { root: { borderColor: 'rgba(255,255,255,0.08)' } } },
  },
});

declare module '@mui/material/styles' {
  interface BreakpointOverrides {
    tv: true;
  }
}

export default theme;
