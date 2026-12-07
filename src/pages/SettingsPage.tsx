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
import { Capacitor } from '@capacitor/core';
import { clearWatchHistory } from '../lib/storage';
import { clearRecent } from '../lib/library';
import { EMBED_SERVERS } from '../lib/peachify';
import { Trash } from '../components/icons';
import BrandMark from '../components/BrandMark';
import { applyGlassTier, loadGlassSetting, resolveGlassTier, saveGlassSetting, type GlassSetting } from '../lib/glass';
import ProfileSection from '../components/ProfileSection';
import UpdatesSection from '../components/settings/UpdatesSection';
import AdBlockRow from '../components/AdBlockRow';
import PlaybackSettings from '../components/settings/PlaybackSettings';
import { Choice, Glyph, SettingRow, SettingsSection, type GlyphName } from '../components/settings/SettingsBits';
import { APP_VERSION, UPDATE_REPO } from '../lib/update';
import { useThemeMode } from '../components/ThemeModeProvider';

const SECTIONS: { id: string; label: string; glyph: GlyphName }[] = [
  { id: 'playback', label: 'Playback', glyph: 'playback' },
  { id: 'look', label: 'Look', glyph: 'look' },
  { id: 'privacy', label: 'Privacy & data', glyph: 'privacy' },
  ...(UPDATE_REPO ? [{ id: 'updates', label: 'Updates', glyph: 'updates' as const }] : []),
  { id: 'about', label: 'About', glyph: 'about' },
];

export default function SettingsPage() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [active, setActive] = useState(SECTIONS[0].id);
  const { mode, modes, setMode } = useThemeMode();
  const [glass, setGlass] = useState<GlassSetting>(loadGlassSetting);
  const pickGlass = (g: GlassSetting) => {
    setGlass(g);
    saveGlassSetting(g);
    applyGlassTier(g);
  };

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
    <Box sx={{ px: { xs: 2, sm: 3 }, pt: { xs: 1.5, sm: 3 }, maxWidth: 1100, mx: 'auto' }}>
      <Typography variant="h2" component="h1" sx={{ mb: { xs: 2.5, md: 4 }, px: 0.5 }}>
        Settings
      </Typography>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '220px minmax(0, 1fr)' }, gap: { xs: 0, md: 4 }, alignItems: 'start' }}>
        {/* Section menu: a row of chips on phones, a sticky column on wide screens */}
        <Box
          component="nav"
          aria-label="Settings sections"
          sx={{
            position: { md: 'sticky' },
            top: { md: 100 },
            display: 'flex',
            flexDirection: { xs: 'row', md: 'column' },
            gap: { xs: 0.75, md: 0.5 },
            // Phones: the sections wrap onto two rows instead of hiding off the edge
            flexWrap: { xs: 'wrap', md: 'nowrap' },
            mb: { xs: 2.5, md: 0 },
            p: { xs: 0, md: 0.75 },
            borderRadius: '22px',
            bgcolor: { md: 'var(--surface)' },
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
                  height: { xs: 40, md: 48 },
                  pl: { xs: 0.75, md: 1 },
                  pr: { xs: 1.5, md: 1.5 },
                  fontWeight: 600,
                  fontSize: { xs: '0.88rem', md: '0.95rem' },
                  letterSpacing: '-0.01em',
                  whiteSpace: 'nowrap',
                  borderRadius: { xs: 999, md: '14px' },
                  color: on ? 'var(--halo-white)' : 'var(--text-secondary)',
                  bgcolor: on ? 'rgba(255,255,255,0.1)' : { xs: 'rgba(255,255,255,0.04)', md: 'transparent' },
                  transition: 'color 160ms ease, background-color 160ms ease',
                  '&:hover': { color: 'var(--halo-white)', bgcolor: 'rgba(255,255,255,0.07)' },
                  '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
                }}
              >
                <Glyph name={s.glyph} size={26} />
                {s.label}
              </ButtonBase>
            );
          })}
        </Box>

        <Box sx={{ minWidth: 0 }}>
          <PlaybackSettings />

          <SettingsSection id="look" glyph="look" title="Look" description="The era sets the accent colour and the light behind every screen.">
            <SettingRow
              stacked
              label="Era"
              description={
                <>
                  Now: <Box component="strong" sx={{ color: 'var(--halo-white)', fontWeight: 600 }}>{mode.label}</Box>
                </>
              }
            >
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(4, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(88px, 1fr))' }, gap: { xs: 1, tv: 2 }, mt: 1.75 }}>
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
                        gap: 0.9,
                        py: 1,
                        borderRadius: '18px',
                        transition: 'background-color 160ms ease, transform 160ms var(--ease-out)',
                        '&:hover': { bgcolor: 'rgba(255,255,255,0.05)' },
                        '&:active': { transform: 'scale(0.94)' },
                        '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
                      }}
                    >
                      {/* A lit glass orb in the era's colours */}
                      <Box
                        aria-hidden
                        sx={{
                          width: { xs: 50, tv: 64 },
                          height: { xs: 50, tv: 64 },
                          borderRadius: '50%',
                          background: `radial-gradient(circle at 32% 26%, rgba(255,255,255,0.55), transparent 42%), radial-gradient(circle at 70% 80%, ${m.molten.c3}55, transparent 55%), linear-gradient(145deg, ${m.accent}, ${m.molten.c2} 70%, ${m.molten.c1})`,
                          boxShadow: on ? `0 0 0 2px #0b0b10, 0 0 0 4px ${m.accent}` : 'inset 0 0 0 1px rgba(255,255,255,0.15), 0 6px 18px -8px rgba(0,0,0,0.8)',
                          transition: 'box-shadow 250ms var(--ease-out)',
                        }}
                      />
                      <Typography component="span" sx={{ fontWeight: 500, fontSize: '0.78rem', maxWidth: '100%', color: on ? 'var(--halo-white)' : 'text.secondary', textAlign: 'center', lineHeight: 1.15 }}>
                        {m.label}
                      </Typography>
                    </ButtonBase>
                  );
                })}
              </Box>
            </SettingRow>
            <SettingRow
              stacked
              label="Glass"
              description={`How see-through bars and menus are. Auto picks for this device (now ${resolveGlassTier(glass) === 'full' ? 'Full' : resolveGlassTier(glass) === 'lite' ? 'Light' : 'Solid'}). Solid is the fastest on older phones.`}
              control={(
                [
                  ['auto', 'Auto'],
                  ['full', 'Full'],
                  ['lite', 'Light'],
                  ['solid', 'Solid'],
                ] as const
              ).map(([v, label]) => (
                <Choice key={v} on={glass === v} onClick={() => pickGlass(v)} label={`Glass ${label}`}>
                  {label}
                </Choice>
              ))}
            />
            <ProfileSection />
          </SettingsSection>

          <SettingsSection id="privacy" glyph="privacy" title="Privacy & data" description="Everything is kept on this device only.">
            <AdBlockRow />
            <SettingRow
              label="Clear watch history"
              description={cleared ? 'Cleared. Progress and recently opened titles are gone.' : 'Delete all saved progress and recently opened titles. My List stays.'}
              control={
                <Button variant="outlined" color="error" startIcon={<Trash />} onClick={() => setConfirmOpen(true)}>
                  Clear
                </Button>
              }
            />
          </SettingsSection>

          <UpdatesSection />

          <SettingsSection id="about" glyph="about" title="About" description="Who made it, where everything comes from, and updates.">
            {/* Who made this edition, and the original it builds on */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75, py: 2, boxShadow: 'inset 0 -0.5px 0 0 rgba(255,255,255,0.1)' }}>
              <BrandMark size={52} />
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '1.1rem', letterSpacing: '-0.02em' }}>Kinelle · Liquid Glass edition</Typography>
                <Typography variant="body2" color="text.secondary">
                  By Sayandeep1013 · <Box component="span" sx={{ color: 'var(--halo-white)', userSelect: 'all', overflowWrap: 'anywhere' }}>github.com/Sayandeep1013/kinelle</Box>
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Based on Kinelle by Raito03 · <Box component="span" sx={{ color: 'var(--halo-white)', userSelect: 'all', overflowWrap: 'anywhere' }}>github.com/Raito03/kinelle</Box>
                </Typography>
              </Box>
            </Box>
            <Box sx={{ py: 1.75 }}>
              <Typography variant="body2" color="text.secondary" sx={aboutText}>
                Kinelle is a free streaming app. All content is provided by third-party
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
            <SettingRow label="Version" description={APP_VERSION} />
          </SettingsSection>
        </Box>
      </Box>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} aria-labelledby="clear-title">
        <DialogTitle id="clear-title">Clear watch history?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Progress and recently opened titles will be deleted from this device. My List stays. This can't be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button variant="outlined" onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button onClick={handleClearHistory} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
