import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { EMBED_SERVERS } from '../../lib/peachify';
import { glassSurface } from '../../lib/glass';
import { WarningCircle } from '../icons';
import type { ServerScout } from '../../hooks/useServerScout';

/**
 * What the server scan is doing, under the top bar: tuning (with a way to
 * stop), asking whether this one plays, or saying none did. Kept off the
 * middle of the player, where its own play button usually is.
 */
interface ScanBannerProps {
  scout: ServerScout;
  serverIndex: number;
  /** The top bar is drawn over the video, so float below it */
  underBar: boolean;
  /** A strip in the page's flow (browser: never over the provider's player) */
  inline?: boolean;
  /** Out of the way while a panel is open */
  hidden?: boolean;
}

const pill = { minHeight: 36, flexShrink: 0, bgcolor: 'rgba(255,255,255,0.1)', '&:hover': { bgcolor: 'rgba(255,255,255,0.16)' } } as const;

export default function ScanBanner({ scout, serverIndex, underBar, inline, hidden }: ScanBannerProps) {
  const { mode, notice, attempts } = scout;
  const label = EMBED_SERVERS[serverIndex]?.label ?? 'this server';
  const tried = attempts.filter((a) => a.result === 'missing' || a.result === 'skipped').length;

  let body: React.ReactNode = null;
  if (mode === 'scanning') {
    body = (
      <>
        <Box className="tune" aria-hidden sx={{ color: 'var(--accent)', ml: 0.5 }}>
          <span /><span /><span /><span />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontWeight: 600, lineHeight: 1.25, fontSize: '0.92rem' }}>Finding a server · {label}</Typography>
          <Typography variant="caption" sx={{ display: 'block' }}>
            {notice ?? 'Looking for one that has this title'}
            {tried > 0 ? ` · ${tried} of ${EMBED_SERVERS.length} tried` : ''}
          </Typography>
          {/* Determinate: how far through the list the scan is */}
          <Box aria-hidden sx={{ mt: 0.75, height: 3, borderRadius: 3, bgcolor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
            <Box sx={{ height: '100%', width: `${Math.max(6, ((tried + 0.5) / EMBED_SERVERS.length) * 100)}%`, bgcolor: 'var(--accent)', borderRadius: 3, transition: 'width 400ms var(--ease-out)' }} />
          </Box>
        </Box>
        <Button size="small" color="inherit" onClick={scout.stay} sx={pill}>Stay here</Button>
        <Button size="small" color="inherit" onClick={scout.tryNext} sx={pill}>Skip</Button>
      </>
    );
  } else if (mode === 'asking') {
    body = (
      <>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontWeight: 600, lineHeight: 1.25, fontSize: '0.92rem' }}>Is it playing?</Typography>
          <Typography variant="caption" sx={{ display: 'block' }}>
            {notice ?? `Press play in the player. If ${label} won't play it, try the next one.`}
          </Typography>
        </Box>
        <Button size="small" color="inherit" onClick={scout.confirm} sx={pill}>Yes</Button>
        <Button size="small" variant="contained" onClick={scout.tryNext} data-testid="try-next-server" sx={{ minHeight: 36, flexShrink: 0 }}>
          Next server
        </Button>
      </>
    );
  } else if (mode === 'exhausted') {
    body = (
      <>
        <Box sx={{ color: '#FF9F0A', fontSize: 22, display: 'grid', ml: 0.25 }} aria-hidden>
          <WarningCircle weight="fill" />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontWeight: 600, lineHeight: 1.25, fontSize: '0.92rem' }}>No server has it right now</Typography>
          <Typography variant="caption" sx={{ display: 'block' }}>
            {notice ?? 'None of the servers played it. They change often; try again in a while.'}
          </Typography>
        </Box>
        <Button size="small" variant="contained" onClick={scout.rescan} sx={{ minHeight: 36, flexShrink: 0 }}>Scan again</Button>
      </>
    );
  } else if (notice) {
    body = (
      <Typography role="status" sx={{ fontWeight: 600, fontSize: '0.92rem', px: 0.5 }}>
        {notice}
      </Typography>
    );
  }

  if (!body || hidden) return null;
  if (inline) {
    return (
      <Box
        role={mode === 'found' || mode === 'manual' ? undefined : 'status'}
        aria-live="polite"
        sx={{
          display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.25, px: 2, py: 1,
          bgcolor: 'rgba(255,255,255,0.04)', boxShadow: 'inset 0 0.5px 0 rgba(255,255,255,0.1)',
          '& .MuiButton-root': { flexShrink: 0 },
        }}
      >
        {body}
      </Box>
    );
  }
  return (
    <Box
      role={mode === 'found' || mode === 'manual' ? undefined : 'status'}
      aria-live="polite"
      className="liquid"
      sx={{
        ...glassSurface,
        position: 'absolute',
        top: underBar ? 'calc(72px + env(safe-area-inset-top, 0px))' : 12,
        left: '50%',
        translate: '-50% 0',
        zIndex: 60,
        width: 'max-content',
        minWidth: { sm: 360 },
        maxWidth: 'min(560px, calc(100% - 24px))',
        display: 'flex',
        alignItems: 'center',
        flexWrap: { xs: 'wrap', sm: 'nowrap' },
        gap: 1.25,
        pl: 1.75,
        pr: 1,
        py: 1,
        borderRadius: '22px',
        animation: 'materialize 280ms var(--ease-out) both',
        '& .MuiButton-root': { flexShrink: 0 },
      }}
    >
      {body}
    </Box>
  );
}
