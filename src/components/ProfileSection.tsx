import { useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import Avatar from './avatars/avatars';
import { AVATARS, loadAvatarId, saveAvatarId } from './avatars/avatarData';

/** Pick a profile avatar; it greets you on the home screen. */
export default function ProfileSection() {
  const [selected, setSelected] = useState(loadAvatarId);
  const choose = (id: string) => {
    setSelected(id);
    saveAvatarId(id);
  };

  return (
    <Box component="section" aria-label="Profile" sx={{ py: 1.75, boxShadow: 'inset 0 0.5px 0 0 rgba(255,255,255,0.1)' }}>
      <Typography sx={{ fontWeight: 600, fontSize: { xs: '0.98rem', tv: '1.05rem' }, letterSpacing: '-0.01em' }}>Profile</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, mb: 1.75 }}>
        Your avatar on the home screen.
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: { xs: 1, tv: 2 } }}>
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
                gap: 0.75,
                py: 1,
                borderRadius: '18px',
                transition: 'background-color 160ms ease, transform 160ms var(--ease-out)',
                '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' },
                '&:active': { transform: 'scale(0.94)' },
                '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
              }}
            >
              <Box
                sx={{
                  borderRadius: '50%',
                  p: '3px',
                  boxShadow: active ? '0 0 0 2.5px var(--accent)' : '0 0 0 2.5px transparent',
                  transition: 'box-shadow 250ms var(--ease-out)',
                }}
              >
                <Avatar id={avatar.id} size={54} />
              </Box>
              <Typography component="span" sx={{ fontWeight: 500, fontSize: '0.78rem', color: active ? 'var(--halo-white)' : 'text.secondary', textAlign: 'center', lineHeight: 1.15 }}>
                {avatar.label}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}
