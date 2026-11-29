import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

interface RailProps {
  heading: string;
  /** Right side of the heading row: "See all", "Clear" */
  action?: ReactNode;
  children: ReactNode;
  /** Card width per breakpoint */
  cardWidth?: { xs: number; sm?: number; md?: number };
}

/**
 * A labelled row of cards. Scrolls sideways (with snap) instead of wrapping,
 * so a long list never pushes the rest of the page down; D-pad focus scrolls
 * it into view by itself.
 */
export function Rail({ heading, action, children, cardWidth = { xs: 128, sm: 150, md: 168 } }: RailProps) {
  return (
    <Box component="section" aria-label={heading} sx={{ mb: { xs: 3, sm: 4 } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 1.25 }}>
        <Typography variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', gap: 1, textTransform: 'none', letterSpacing: '-0.01em', fontSize: { xs: '1rem', sm: '1.1rem' } }}>
          <Box component="span" aria-hidden sx={{ width: 4, height: 18, borderRadius: 2, bgcolor: 'var(--accent)', boxShadow: '0 0 8px var(--accent-glow)' }} />
          {heading}
        </Typography>
        {action}
      </Box>
      <Box
        className="px-rail"
        role="list"
        sx={{ gridAutoColumns: { xs: `${cardWidth.xs}px`, sm: `${cardWidth.sm ?? cardWidth.xs}px`, md: `${cardWidth.md ?? cardWidth.sm ?? cardWidth.xs}px` } }}
      >
        {children}
      </Box>
    </Box>
  );
}

/** One item of a Rail */
export function RailItem({ children }: { children: ReactNode }) {
  return (
    <Box role="listitem" sx={{ minWidth: 0 }}>
      {children}
    </Box>
  );
}
