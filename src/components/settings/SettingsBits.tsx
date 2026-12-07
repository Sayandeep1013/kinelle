import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { ArrowCircleDown, Info, Palette, Play, ShieldCheck } from '../icons';
import { pearl, surface } from '../../lib/glass';

/** Section glyphs: white symbols on coloured tiles, as in iOS Settings */
const GLYPHS = {
  playback: { Icon: Play, bg: 'linear-gradient(180deg, #ff5a6e, #e0213b)' },
  look: { Icon: Palette, bg: 'linear-gradient(180deg, #d27bff, #9b3de0)' },
  privacy: { Icon: ShieldCheck, bg: 'linear-gradient(180deg, #4aa8ff, #0a6ce0)' },
  updates: { Icon: ArrowCircleDown, bg: 'linear-gradient(180deg, #4cd964, #1fa83f)' },
  about: { Icon: Info, bg: 'linear-gradient(180deg, #9b9ba3, #636369)' },
} as const;

export type GlyphName = keyof typeof GLYPHS;

export function Glyph({ name, size = 30 }: { name: GlyphName; size?: number }) {
  const { Icon, bg } = GLYPHS[name];
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        width: size, height: size, flexShrink: 0, display: 'inline-grid', placeItems: 'center', borderRadius: `${size * 0.28}px`,
        background: bg, color: '#fff', fontSize: size * 0.58, boxShadow: 'inset 3px 5px 8px -5px rgba(255,255,255,0.45)',
      }}
    >
      <Icon weight="fill" />
    </Box>
  );
}

interface SectionProps {
  id: string;
  glyph: GlyphName;
  title: string;
  description: string;
  children: ReactNode;
}

/** A settings group: a heading with its tile, then rows on one rounded content panel. */
export function SettingsSection({ id, glyph, title, description, children }: SectionProps) {
  return (
    <Box component="section" id={id} aria-labelledby={`${id}-title`} sx={{ scrollMarginTop: { xs: 88, sm: 100 }, mb: { xs: 4, sm: 5 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5, px: 0.5 }}>
        <Glyph name={glyph} size={34} />
        <Box sx={{ minWidth: 0 }}>
          <Typography id={`${id}-title`} component="h2" sx={{ fontWeight: 700, fontSize: { xs: '1.2rem', tv: '1.35rem' }, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.35 }}>
            {description}
          </Typography>
        </Box>
      </Box>
      <Box sx={{ ...surface, px: { xs: 2, sm: 2.5 }, py: 0.5 }}>{children}</Box>
    </Box>
  );
}

interface RowProps {
  label: ReactNode;
  description?: ReactNode;
  /** The control: a switch, select, button group... */
  control?: ReactNode;
  /** Put the control under the text on every width (wide controls) */
  stacked?: boolean;
  /** id for the label, so a control can point at it with aria-labelledby */
  labelId?: string;
  children?: ReactNode;
}

/**
 * One setting: text on the left, control on the right. On narrow screens
 * the control wraps under the text instead of covering it. Rows are split
 * by hairlines, as in a grouped iOS list.
 */
export function SettingRow({ label, description, control, stacked, labelId, children }: RowProps) {
  return (
    <Box sx={{ py: 1.75, '& + &': { boxShadow: 'inset 0 0.5px 0 0 rgba(255,255,255,0.1)' } }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 1.25 }}>
        <Box sx={{ flex: stacked ? '1 1 100%' : '1 1 220px', minWidth: 0 }}>
          <Typography id={labelId} sx={{ fontWeight: 600, fontSize: { xs: '0.98rem', tv: '1.05rem' }, letterSpacing: '-0.01em', color: 'var(--halo-white)' }}>
            {label}
          </Typography>
          {description && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
              {description}
            </Typography>
          )}
        </Box>
        {control && (
          <Box sx={{ flex: stacked ? '1 1 100%' : '0 0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75, maxWidth: '100%' }}>{control}</Box>
        )}
      </Box>
      {children}
    </Box>
  );
}

/** An option pill; `on` marks the chosen one (aria-pressed). The chosen one is white, as in iOS segmented controls. */
export function Choice({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      sx={{
        minWidth: 52,
        height: 38,
        px: 1.5,
        borderRadius: 999,
        fontWeight: 600,
        fontSize: '0.9rem',
        fontFeatureSettings: '"tnum"',
        ...(on ? pearl : { color: 'var(--halo-white)', bgcolor: 'rgba(255,255,255,0.08)' }),
        transition: 'background-color 200ms ease, color 200ms ease, transform 160ms var(--ease-out)',
        '&:hover': on ? {} : { bgcolor: 'rgba(255,255,255,0.14)' },
        '&:active': { transform: 'scale(0.94)' },
        '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
      }}
    >
      {children}
    </ButtonBase>
  );
}
