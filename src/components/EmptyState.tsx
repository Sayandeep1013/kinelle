import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

interface EmptyStateProps {
  icon: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  /** Buttons or suggestion chips */
  actions?: ReactNode;
  /** Shorter, for inside a page rather than a whole page */
  compact?: boolean;
  testId?: string;
}

/**
 * Nothing to show, or something went wrong: one glyph in a soft glass orb,
 * a plain sentence, and the way forward. Used for no results, errors,
 * an empty library and unknown pages.
 */
export default function EmptyState({ icon, title, body, actions, compact, testId }: EmptyStateProps) {
  return (
    <Box
      data-testid={testId}
      className="page-enter"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        minHeight: compact ? 'auto' : '58vh',
        py: compact ? 6 : 4,
        px: 3,
      }}
    >
      <Box
        aria-hidden
        className="glass"
        sx={{
          width: 76,
          height: 76,
          borderRadius: '26px',
          display: 'grid',
          placeItems: 'center',
          fontSize: 34,
          color: 'var(--accent)',
          mb: 2.5,
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: -18,
            zIndex: -1,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(var(--accent-rgb), 0.25), transparent 70%)',
          },
        }}
      >
        {icon}
      </Box>
      <Typography variant="h5" component="h1" sx={{ maxWidth: 520, overflowWrap: 'anywhere' }}>
        {title}
      </Typography>
      {body && (
        <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 440 }}>
          {body}
        </Typography>
      )}
      {actions && <Box sx={{ mt: 3, display: 'flex', gap: 1.25, flexWrap: 'wrap', justifyContent: 'center' }}>{actions}</Box>}
    </Box>
  );
}
