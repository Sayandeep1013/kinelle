import { useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import Avatar from './avatars/avatars';
import { AVATARS, loadAvatarId, saveAvatarId } from './avatars/avatarData';
import { pxFrame } from '../lib/pixel';

/** Pick one of the pixel avatars; it also walks across the splash screen. */
export default function ProfileSection() {
  const [selected, setSelected] = useState(loadAvatarId);
  const choose = (id: string) => {
    setSelected(id);
    saveAvatarId(id);
  };

  return (
    <Box component="section" aria-label="Profile" sx={{ py: 1.75 }}>
      <Typography sx={{ fontWeight: 600, fontSize: { xs: '0.95rem', tv: '1.05rem' }, color: 'var(--halo-white)' }}>Profile</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, mb: 1.5 }}>
        Your pixel stand-in. It walks across the screen when Kinelle starts.
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: { xs: 1.5, tv: 2 } }}>
        {AVATARS.map((avatar) => {
          const active = avatar.id === selected;
          return (
            <ButtonBase
              key={avatar.id}
              onClick={() => choose(avatar.id)}
              aria-pressed={active}
              aria-label={avatar.label}
              sx={{
                flexDirection: 'column',
                gap: 1,
                py: 1.5,
                px: 1,
                m: '3px',
                bgcolor: active ? 'var(--accent-dim)' : 'rgba(0,0,0,0.35)',
                boxShadow: active ? `${pxFrame('var(--accent)')}, 0 0 18px var(--accent-glow)` : pxFrame('var(--line)'),
                transition: 'box-shadow 0.15s ease, background-color 0.15s ease, transform 0.08s steps(2)',
                '&:hover': { bgcolor: active ? 'var(--accent-dim)' : 'rgba(var(--accent-rgb), 0.1)' },
                '&:active': { transform: 'translateY(2px)' },
                '&.Mui-focusVisible': { outline: '3px solid var(--accent)', outlineOffset: '3px' },
              }}
            >
              <Box className="pixelated" sx={{ width: 56, height: 56, display: 'grid', placeItems: 'center' }}>
                <Avatar id={avatar.id} size={52} />
              </Box>
              <Typography
                component="span"
                sx={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  letterSpacing: '-0.01em',
                  textTransform: 'none',
                  color: active ? 'var(--accent)' : 'text.secondary',
                  textAlign: 'center',
                  lineHeight: 1.15,
                }}
              >
                {avatar.label}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}
