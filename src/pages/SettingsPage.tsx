import { useEffect, useState } from 'react';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import { Capacitor } from '@capacitor/core';
import { clearWatchHistory } from '../lib/storage';
import { clearRecent } from '../lib/library';
import { EMBED_SERVERS } from '../lib/peachify';
import { pxFrame } from '../lib/pixel';
import ProfileSection from '../components/ProfileSection';
import UpdateCheckRow from '../components/UpdateCheckRow';
import AdBlockRow from '../components/AdBlockRow';
import PlaybackSettings from '../components/settings/PlaybackSettings';
import { Glyph, SettingRow, SettingsSection, type GlyphName } from '../components/settings/SettingsBits';
import { APP_VERSION } from '../lib/update';
import { useThemeMode } from '../components/ThemeModeProvider';

const SECTIONS: { id: string; label: string; glyph: GlyphName }[] = [
  { id: 'playback', label: 'Playback', glyph: 'playback' },
  { id: 'look', label: 'Look', glyph: 'look' },
  { id: 'privacy', label: 'Privacy & data', glyph: 'privacy' },
  { id: 'about', label: 'About', glyph: 'about' },
];

export default function SettingsPage() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [active, setActive] = useState(SECTIONS[0].id);
  const { mode, modes, setMode } = useThemeMode();

  // The menu follows the section in view
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-90px 0px -55% 0px', threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const goTo = (id: string) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };

  const handleClearHistory = () => {
    clearWatchHistory();
    clearRecent();
    setConfirmOpen(false);
    setCleared(true);
  };

  const aboutText = { fontSize: { xs: '0.9rem', tv: '1rem' }, mb: 1.25 };

  return (
    <Box sx={{ px: { xs: 1.5, sm: 3 }, pt: { xs: 2.5, sm: 4 }, maxWidth: 1100, mx: 'auto' }}>
      <div className="stained-glass" aria-hidden="true" />

      <Typography
        variant="h3"
        component="h1"
        className="px-cursor"
        sx={{
          mb: { xs: 2.5, md: 4 },
          ml: '3px',
          letterSpacing: '-0.01em',
          textTransform: 'none',
          fontSize: { xs: '1.9rem', sm: '2.4rem', tv: '2.8rem' },
          background: 'linear-gradient(90deg, var(--halo-white), var(--radio-gold) 75%)',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          textShadow: 'none',
        }}
      >
        Settings
      </Typography>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '220px minmax(0, 1fr)' }, gap: { xs: 0, md: 4 }, alignItems: 'start' }}>
        {/* Section menu: a row of chips on phones, a sticky column on wide screens */}
        <Box
          component="nav"
          aria-label="Settings sections"
          sx={{
            position: { md: 'sticky' },
            top: { md: 92 },
            display: 'flex',
            flexDirection: { xs: 'row', md: 'column' },
            gap: { xs: 0.75, md: 0.5 },
            // Phones: the four sections wrap onto two rows instead of hiding off the edge
            flexWrap: { xs: 'wrap', md: 'nowrap' },
            mb: { xs: 2.5, md: 0 },
            p: '6px',
            mx: { xs: '-6px', md: 0 },
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}
        >
          {SECTIONS.map((s) => {
            const on = active === s.id;
            return (
              <ButtonBase
                key={s.id}
                onClick={() => goTo(s.id)}
                aria-current={on ? 'true' : undefined}
                sx={{
                  flexShrink: 0,
                  justifyContent: 'flex-start',
                  gap: 1.25,
                  height: { xs: 40, md: 46 },
                  px: { xs: 1.5, md: 1.75 },
                  m: '3px',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 600,
                  fontSize: { xs: '0.88rem', md: '0.98rem' },
                  letterSpacing: '-0.01em',
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                  color: on ? 'var(--accent)' : 'var(--text-secondary)',
                  bgcolor: on ? 'var(--accent-dim)' : 'rgba(10, 9, 13, 0.7)',
                  borderRadius: 'var(--r)', boxShadow: `${pxFrame(on ? 'var(--accent)' : 'var(--line)', 2)}${on ? ', inset 4px 0 0 0 var(--accent)' : ''}`,
                  transition: 'color 0.15s ease, background-color 0.15s ease',
                  '&:hover': { color: on ? 'var(--accent)' : 'var(--halo-white)' },
                  '&.Mui-focusVisible': { outline: '3px solid var(--accent)', outlineOffset: '3px' },
                }}
              >
                <Glyph name={s.glyph} size={16} />
                {s.label}
              </ButtonBase>
            );
          })}
        </Box>

        <Box sx={{ minWidth: 0 }}>
          <PlaybackSettings />

          <SettingsSection id="look" glyph="look" title="Look" description="The era sets the accent, glows and background everywhere.">
            <SettingRow
              stacked
              label="Era"
              description={
                <>
                  Current era: <Box component="strong" sx={{ color: 'var(--accent)' }}>{mode.label}</Box>
                </>
              }
            >
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(auto-fill, minmax(96px, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }, gap: { xs: 1.5, tv: 2 }, mt: 1.5 }}>
                {modes.map((m) => {
                  const on = m.id === mode.id;
                  return (
                    <ButtonBase
                      key={m.id}
                      onClick={() => setMode(m.id)}
                      aria-label={m.label}
                      aria-pressed={on}
                      sx={{
                        flexDirection: 'column',
                        gap: 1,
                        pt: 1.25,
                        pb: 1,
                        px: 1,
                        m: '3px',
                        bgcolor: on ? 'var(--accent-dim)' : 'rgba(0,0,0,0.35)',
                        boxShadow: on ? `${pxFrame('var(--accent)')}, 0 0 18px var(--accent-glow)` : pxFrame('var(--line)'),
                        transition: 'box-shadow 0.15s ease, background-color 0.15s ease, transform 0.08s steps(2)',
                        '&:hover': { bgcolor: on ? 'var(--accent-dim)' : 'rgba(var(--accent-rgb), 0.1)' },
                        '&:active': { transform: 'translateY(2px)' },
                        '&.Mui-focusVisible': { outline: '3px solid var(--accent)', outlineOffset: '3px' },
                      }}
                    >
                      <Box
                        component="img"
                        src={m.icon}
                        alt=""
                        className="pixelated"
                        sx={{
                          width: { xs: 56, tv: 72 },
                          height: { xs: 56, tv: 72 },
                          objectFit: 'cover',
                          imageRendering: 'pixelated',
                          borderRadius: 'var(--r)', boxShadow: pxFrame(on ? m.accent : 'rgba(0,0,0,0.6)', 2),
                          filter: on ? 'none' : 'saturate(0.7) brightness(0.9)',
                          transition: 'filter 0.15s ease',
                        }}
                      />
                      <Typography
                        component="span"
                        sx={{
                          fontFamily: 'var(--font-display)',
                          fontWeight: 600,
                          fontSize: '0.78rem',
                          letterSpacing: '-0.01em',
                          textTransform: 'none',
                          maxWidth: '100%',
                          color: on ? 'var(--accent)' : 'text.secondary',
                          textAlign: 'center',
                          lineHeight: 1.15,
                        }}
                      >
                        {m.label}
                      </Typography>
                    </ButtonBase>
                  );
                })}
              </Box>
            </SettingRow>
            <ProfileSection />
          </SettingsSection>

          <SettingsSection id="privacy" glyph="privacy" title="Privacy & data" description="Everything is kept on this device only.">
            <AdBlockRow />
            <SettingRow
              label="Clear watch history"
              description={cleared ? 'Cleared. Progress and recently opened titles are gone.' : 'Delete all saved progress and recently opened titles. My List stays.'}
              control={
                <Button variant="outlined" color="error" startIcon={<DeleteSweepIcon />} onClick={() => setConfirmOpen(true)}>
                  Clear
                </Button>
              }
            />
          </SettingsSection>

          <SettingsSection id="about" glyph="about" title="About" description="Where everything comes from, and updates.">
            <Box sx={{ py: 1.75 }}>
              <Typography variant="body2" color="text.secondary" sx={aboutText}>
                Kinelle is a free streaming platform. All content is provided by third-party
                embed services. If one server doesn't work, try switching servers in the player.
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={aboutText}>
                {Capacitor.isNativePlatform()
                  ? 'This app blocks player popups, redirects and known ad hosts (EasyList by The EasyList authors, easylist.to, CC BY-SA 3.0). Some ads inside players may still appear.'
                  : "Embedded players may open ad tabs, which a web page can't block. A browser ad blocker such as uBlock Origin helps."}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={aboutText}>
                Voice search uses your browser's or Android's speech service, which may send audio to its provider.
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={aboutText}>
                Search is powered by IMDbOT, with Cinemeta as backup. Available servers: {EMBED_SERVERS.map((s) => s.label).join(', ')}.
              </Typography>
            </Box>
            <SettingRow label="Version" description={APP_VERSION} control={<UpdateCheckRow />} />
          </SettingsSection>
        </Box>
      </Box>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} aria-labelledby="clear-title">
        <DialogTitle id="clear-title">Clear Watch History?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This will permanently delete all your watch progress and history.
            This action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button onClick={handleClearHistory} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
