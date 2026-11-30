import { memo, useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import { CaretDown, Check, HardDrives, X } from '../icons';
import { Capacitor } from '@capacitor/core';
import { AD_LABELS, EMBED_SERVERS } from '../../lib/peachify';
import { isDesktopApp } from '../../lib/platform';
import { glassIconButton } from '../../lib/glass';
import type { ScoutAttempt } from '../../hooks/useServerScout';

interface ServerToggleProps {
  serverIndex: number;
  onSelect: (index: number) => void;
  /** What the scan found on each server so far */
  attempts: ScoutAttempt[];
  scanning: boolean;
  onRescan: () => void;
  /** Where the menu renders; the player root, so it shows in full screen */
  container?: HTMLElement | null;
  /** Icon only on phones (the name is in the menu) */
  compact?: boolean;
}

function ServerToggle({ serverIndex, onSelect, attempts, scanning, onRescan, container, compact }: ServerToggleProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const label = EMBED_SERVERS[serverIndex]?.label ?? 'Server';
  const close = () => setAnchorEl(null);
  const resultOf = (i: number) => attempts.find((a) => a.index === i);

  return (
    <>
      <ButtonBase
        onClick={(e) => setAnchorEl(e.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Server: ${label}`}
        className="liquid"
        sx={{
          ...glassIconButton,
          background: 'var(--glass-sheen), var(--glass-clear)',
          height: 44,
          minWidth: 44,
          px: compact ? { xs: 0, sm: 1.5 } : 1.5,
          gap: 0.75,
          maxWidth: { xs: 160, sm: 240 },
          fontWeight: 600,
          fontSize: { xs: '0.85rem', sm: '0.92rem' },
          '& svg': { fontSize: 18, flexShrink: 0 },
        }}
      >
        {scanning ? (
          <Box className="tune" aria-hidden sx={{ color: 'var(--accent)', height: 14, '& span': { width: '2.5px' } }}>
            <span /><span /><span />
          </Box>
        ) : (
          <HardDrives />
        )}
        <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: compact ? { xs: 'none', sm: 'inline' } : 'inline' }}>{label}</Box>
        <Box component="span" sx={{ display: compact ? { xs: 'none', sm: 'inline-flex' } : 'inline-flex', opacity: 0.7 }}>
          <CaretDown weight="bold" />
        </Box>
      </ButtonBase>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={close}
        container={container}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        slotProps={{ paper: { sx: { minWidth: 270, maxWidth: 'calc(100vw - 24px)', maxHeight: 'calc(100vh - 24px)' } } }}
      >
        <Typography sx={{ px: 1.5, pt: 1, pb: 0.5, fontWeight: 700, fontSize: '1rem', letterSpacing: '-0.01em' }}>
          Servers
        </Typography>
        {!Capacitor.isNativePlatform() && (
          <Typography variant="body2" sx={{ px: 1.5, pb: 1, color: 'text.secondary', maxWidth: 290, whiteSpace: 'normal', fontSize: '0.8rem' }}>
            {isDesktopApp()
              ? 'Ad popups are blocked. Ads inside a player may still show.'
              : "Players may open ad tabs. The web version can't block them; a browser ad blocker helps."}
          </Typography>
        )}
        {EMBED_SERVERS.map((server, index) => {
          const r = resultOf(index);
          const missing = r?.result === 'missing';
          return (
            <MenuItem
              key={server.id}
              selected={index === serverIndex}
              onClick={() => {
                onSelect(index);
                close();
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: index === serverIndex ? 600 : 400, color: missing ? 'text.secondary' : 'text.primary' }}>
                    {server.label}
                  </Typography>
                  {missing && r.reason && (
                    <Typography variant="caption" sx={{ display: 'block' }}>
                      {r.reason[0].toUpperCase() + r.reason.slice(1)}
                    </Typography>
                  )}
                </Box>
                {server.ads && (
                  <Typography
                    component="span"
                    variant="caption"
                    sx={{
                      px: 0.9,
                      py: '1px',
                      borderRadius: 999,
                      bgcolor: server.ads === 'heavy' ? 'rgba(255,69,58,0.18)' : 'rgba(255,255,255,0.08)',
                      color: server.ads === 'heavy' ? '#FF6961' : server.ads === 'low' ? 'text.secondary' : 'text.primary',
                      fontSize: '0.66rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {AD_LABELS[server.ads]}
                  </Typography>
                )}
                {r?.result === 'found' && <Box component="span" role="img" aria-label="Has it" sx={{ display: 'grid', color: '#30D158', fontSize: 18 }}><Check weight="bold" /></Box>}
                {missing && <Box component="span" role="img" aria-label="Didn't play" sx={{ display: 'grid', color: 'text.secondary', fontSize: 16 }}><X weight="bold" /></Box>}
              </Box>
            </MenuItem>
          );
        })}
        <Box sx={{ px: 0.5, pt: 1, pb: 0.5 }}>
          <ButtonBase
            onClick={() => {
              onRescan();
              close();
            }}
            sx={{ width: '100%', height: 44, fontWeight: 600, color: 'var(--on-accent)', borderRadius: 999, background: 'var(--glass-sheen), var(--button-from)', boxShadow: 'inset 6px 10px 18px -14px rgba(255,255,255,0.6)', '&:hover': { background: 'var(--glass-sheen), var(--accent)' }, '&:active': { transform: 'scale(0.97)' } }}
          >
            Find a working server
          </ButtonBase>
        </Box>
      </Menu>
    </>
  );
}

export default memo(ServerToggle);
