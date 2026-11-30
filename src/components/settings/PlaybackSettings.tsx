import { useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Slider from '@mui/material/Slider';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { Capacitor } from '@capacitor/core';
import { EMBED_SERVERS } from '../../lib/peachify';
import { getServerPreference, setServerPreference } from '../../lib/storage';
import { getAutoScan, setAutoScan } from '../../lib/serverScout';
import { SUB_COLOR_NAMES, loadPrefs, qualityLabel, savePrefs, SKIPS, SPEEDS, SUB_COLORS, type PlayerPrefs } from '../../lib/playerPrefs';
import { isDesktopApp } from '../../lib/platform';
import { Info } from '../icons';
import { Choice, SettingRow, SettingsSection } from './SettingsBits';

const QUALITIES = [0, 1080, 720, 480, 360];

/** Defaults for the player: server, scan, skip, speed, quality, subtitles. */
export default function PlaybackSettings() {
  const [serverIndex, setServerIndex] = useState<number>(() => getServerPreference());
  const [autoScan, setAutoScanState] = useState(getAutoScan);
  const [prefs, setPrefsState] = useState<PlayerPrefs>(loadPrefs);
  const webOnly = !Capacitor.isNativePlatform() && !isDesktopApp();

  const setPrefs = (p: PlayerPrefs) => {
    setPrefsState(p);
    savePrefs(p);
  };
  const sub = prefs.subtitle;

  return (
    <SettingsSection id="playback" glyph="playback" title="Playback" description="How the player starts, finds a server and shows subtitles.">
      {webOnly && (
        <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start', my: 1.5, px: 1.75, py: 1.5, bgcolor: 'rgba(10, 132, 255, 0.12)', borderRadius: '16px', color: '#64D2FF', '& > svg': { flexShrink: 0, mt: '2px', fontSize: 18 } }}>
          <Info weight="fill" />
          <Typography variant="body2" sx={{ color: 'var(--halo-white)' }}>
            Seek, speed, subtitle and quality controls work in the Kinelle app for Android and desktop, which can reach inside the player.
            In a browser, the player's own controls are used.
          </Typography>
        </Box>
      )}

      <SettingRow
        labelId="set-server"
        label="Default server"
        description="Where the player starts when a title has no server of its own yet."
        control={
          <Select
            value={serverIndex}
            onChange={(e) => {
              const i = Number(e.target.value);
              setServerIndex(i);
              setServerPreference(i);
            }}
            inputProps={{ 'aria-labelledby': 'set-server' }}
            size="small"
            sx={{ minWidth: 220, maxWidth: '100%' }}
          >
            {EMBED_SERVERS.map((server, i) => (
              <MenuItem key={server.id} value={i}>
                {server.label}
              </MenuItem>
            ))}
          </Select>
        }
      />

      <SettingRow
        labelId="set-scan"
        label="Find a working server automatically"
        description="Tries the servers one by one until one has the title, then stays there and remembers it."
        control={
          <Switch
            checked={autoScan}
            onChange={(e) => {
              setAutoScanState(e.target.checked);
              setAutoScan(e.target.checked);
            }}
            slotProps={{ input: { 'aria-labelledby': 'set-scan' } }}
          />
        }
      />

      <SettingRow
        labelId="set-next"
        label="Play the next episode automatically"
        description="When an episode ends, the next one starts (the season finale leads into the next season)."
        control={<Switch checked={prefs.autoNext} onChange={(e) => setPrefs({ ...prefs, autoNext: e.target.checked })} slotProps={{ input: { 'aria-labelledby': 'set-next' } }} />}
      />

      <SettingRow
        labelId="set-native"
        label="Use the player's own controls"
        description="Off: Kinelle's controls replace each server's own. On: the server's controls stay, for players that need their own menus."
        control={<Switch checked={prefs.nativeControls} onChange={(e) => setPrefs({ ...prefs, nativeControls: e.target.checked })} slotProps={{ input: { 'aria-labelledby': 'set-native' } }} />}
      />

      <SettingRow
        stacked
        label="Skip step"
        description="How far the back and forward buttons (and ← →) jump."
        control={SKIPS.map((s) => (
          <Choice key={s} on={prefs.skip === s} onClick={() => setPrefs({ ...prefs, skip: s })} label={`Skip ${s} seconds`}>
            {s}s
          </Choice>
        ))}
      />

      <SettingRow
        stacked
        label="Starting speed"
        description="Every title starts at this speed; change it any time in the player."
        control={SPEEDS.map((s) => (
          <Choice key={s} on={Math.abs(prefs.speed - s) < 0.001} onClick={() => setPrefs({ ...prefs, speed: s })} label={`Speed ${s}x`}>
            {s}x
          </Choice>
        ))}
      />

      <SettingRow
        stacked
        label="Preferred quality"
        description="Where a server offers several, the player starts at this height. Auto lets the player choose."
        control={QUALITIES.map((q) => (
          <Choice key={q} on={prefs.quality === q} onClick={() => setPrefs({ ...prefs, quality: q })} label={q ? `Quality ${qualityLabel(q)}` : 'Quality automatic'}>
            {q ? qualityLabel(q) : 'Auto'}
          </Choice>
        ))}
      />

      <SettingRow stacked label="Subtitle style" description="Used for subtitles Kinelle draws: a player's tracks or a file you load.">
        {/* Live preview: sample lines over a dark "film" frame */}
        <Box
          aria-hidden
          sx={{
            position: 'relative',
            mt: 1.5,
            height: { xs: 130, sm: 150 },
            overflow: 'hidden',
            borderRadius: '16px',
            boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)',
            background:
              'radial-gradient(ellipse at 30% 30%, rgba(var(--accent-rgb), 0.35), transparent 60%), linear-gradient(160deg, #1d2833 0%, #0b0d12 55%, #251018 100%)',
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: `${sub.line}%`,
              transform: 'translateY(-100%)',
              textAlign: 'center',
              px: 2,
            }}
          >
            <Box
              component="span"
              sx={{
                fontFamily: 'Inter, Roboto, Arial, sans-serif',
                fontWeight: 600,
                fontSize: `${(15 * sub.size) / 100}px`,
                lineHeight: 1.3,
                color: sub.color,
                bgcolor: `rgba(0,0,0,${sub.bg})`,
                px: '0.35em',
                py: '0.08em',
                textShadow: '0 0 3px #000, 0 1px 2px #000',
                WebkitBoxDecorationBreak: 'clone',
                boxDecorationBreak: 'clone',
                whiteSpace: 'pre-line',
              }}
            >
              {'Do not go gentle into that good night.\n- Murphy, is that you?'}
            </Box>
          </Box>
        </Box>

        <Box sx={{ mt: 2, display: 'grid', gap: 0.5 }}>
          <SliderRow label="Size" value={sub.size} min={60} max={220} step={10} format={(v) => `${v}%`} onChange={(v) => setPrefs({ ...prefs, subtitle: { ...sub, size: v } })} />
          <SliderRow label="Background" value={sub.bg} min={0} max={1} step={0.1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setPrefs({ ...prefs, subtitle: { ...sub, bg: v } })} />
          <SliderRow label="Position" value={sub.line} min={10} max={95} step={1} format={(v) => (v > 70 ? 'Low' : v < 35 ? 'High' : 'Middle')} onChange={(v) => setPrefs({ ...prefs, subtitle: { ...sub, line: v } })} />
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
            <Typography variant="body2" color="text.secondary" sx={{ width: 96 }}>
              Colour
            </Typography>
            {SUB_COLORS.map((c) => (
              <ButtonBase
                key={c}
                aria-label={`Subtitle colour ${SUB_COLOR_NAMES[c] ?? c}`}
                aria-pressed={sub.color === c}
                onClick={() => setPrefs({ ...prefs, subtitle: { ...sub, color: c } })}
                sx={{
                  width: 34,
                  height: 34,
                  m: '3px',
                  bgcolor: c,
                  borderRadius: '50%',
                  boxShadow: sub.color === c ? '0 0 0 2px #060609, 0 0 0 4px #fff' : 'inset 0 0 0 1px rgba(0,0,0,0.25)',
                  transition: 'box-shadow 200ms ease, transform 160ms var(--ease-out)',
                  '&:active': { transform: 'scale(0.9)' },
                  '&.Mui-focusVisible': { outline: '3px solid var(--accent)', outlineOffset: '3px' },
                }}
              />
            ))}
          </Box>
        </Box>
      </SettingRow>
    </SettingsSection>
  );
}

function SliderRow({ label, value, min, max, step, format, onChange }: { label: string; value: number; min: number; max: number; step: number; format: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '96px minmax(0, 1fr) 56px', alignItems: 'center', gap: 1.5 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Slider aria-label={`Subtitle ${label.toLowerCase()}`} size="small" value={value} min={min} max={max} step={step} onChange={(_, v) => onChange(v as number)} />
      <Box sx={{ fontSize: '0.9rem', fontWeight: 500, textAlign: 'right', fontFeatureSettings: '"tnum"' }}>{format(value)}</Box>
    </Box>
  );
}
