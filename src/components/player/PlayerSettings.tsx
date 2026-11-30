import { useRef, useState, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import IconButton from '@mui/material/IconButton';
import Popover from '@mui/material/Popover';
import Drawer from '@mui/material/Drawer';
import useMediaQuery from '@mui/material/useMediaQuery';
import Slider from '@mui/material/Slider';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Minus, Plus, UploadSimple, X } from '../icons';
import { formatTime, parseTime, type BridgeVideo } from '../../lib/playerBridge';
import { DEFAULT_PICTURE, SKIPS, SPEEDS, SUB_COLORS, SUB_COLOR_NAMES, qualityLabel, type PanelTab, type Picture, type PlayerPrefs, type SleepTimer } from '../../lib/playerPrefs';
import { languageFromName, parseSubtitles } from '../../lib/subtitles';


interface PlayerSettingsProps {
  open: boolean;
  anchor: HTMLElement | null;
  tab: PanelTab;
  onTab: (t: PanelTab) => void;
  onClose: () => void;
  /** Null in the web version: only the tools that work without the bridge */
  video: BridgeVideo | null;
  send: (cmd: string, arg?: unknown) => void;
  prefs: PlayerPrefs;
  onPrefs: (p: PlayerPrefs) => void;
  subDelay: number;
  onSubDelay: (s: number) => void;
  picture: Picture;
  onPicture: (p: Picture) => void;
  sleep: SleepTimer;
  onSleep: (s: SleepTimer) => void;
  isTv: boolean;
  onNotice: (text: string) => void;
  /** Where the panel renders; the player root, so it shows in full screen */
  container?: HTMLElement | null;
  /** Pick a picture height (0 = automatic); the player reloads at that quality */
  onQuality: (height: number) => void;
}

const TABS: { id: PanelTab; label: string; bridge: boolean }[] = [
  { id: 'speed', label: 'Speed', bridge: true },
  { id: 'subtitles', label: 'Subtitles', bridge: true },
  { id: 'audio', label: 'Audio', bridge: true },
  { id: 'picture', label: 'Picture', bridge: true },
  { id: 'tools', label: 'Tools', bridge: false },
];

function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Box sx={{ mb: 2.25 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="overline" sx={{ lineHeight: 1.4 }}>{title}</Typography>
        {action}
      </Box>
      {children}
    </Box>
  );
}

/** A square option button; `on` marks the chosen one */
function Opt({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-pressed={on}
      aria-label={label}
      sx={{
        minWidth: 52,
        height: 40,
        px: 1.4,
        m: '3px',
        fontWeight: 600,
        fontSize: '0.9rem',
        fontFeatureSettings: '"tnum"',
        borderRadius: 999,
        color: on ? '#0b0b0f' : 'var(--halo-white)',
        bgcolor: on ? '#fff' : 'rgba(255,255,255,0.08)',
        transition: 'background-color 200ms ease, color 200ms ease, transform 160ms var(--ease-out)',
        '&:hover': { bgcolor: on ? '#fff' : 'rgba(255,255,255,0.14)' },
        '&:active': { transform: 'scale(0.94)' },
        '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
      }}
    >
      {children}
    </ButtonBase>
  );
}

const stepBtn = { bgcolor: 'rgba(255,255,255,0.08)', width: 40, height: 40, minWidth: 40, minHeight: 40, '&:hover': { bgcolor: 'rgba(255,255,255,0.14)' }, '& svg': { fontSize: 16 } } as const;

function Stepper({ value, onChange, step, format, label }: { value: number; onChange: (v: number) => void; step: number; format: (v: number) => string; label: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <IconButton aria-label={`${label} down`} onClick={() => onChange(Number((value - step).toFixed(2)))} sx={stepBtn}>
        <Minus weight="bold" />
      </IconButton>
      <Box sx={{ minWidth: 76, textAlign: 'center', fontSize: '1.1rem', fontWeight: 650, fontFeatureSettings: '"tnum"' }} aria-live="polite">
        {format(value)}
      </Box>
      <IconButton aria-label={`${label} up`} onClick={() => onChange(Number((value + step).toFixed(2)))} sx={stepBtn}>
        <Plus weight="bold" />
      </IconButton>
    </Box>
  );
}

function LabeledSlider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '92px 1fr 52px', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Slider aria-label={label} size="small" value={value} min={min} max={max} step={step} onChange={(_, v) => onChange(v as number)} />
      <Box sx={{ fontSize: '0.9rem', fontWeight: 500, textAlign: 'right', fontFeatureSettings: '"tnum"' }}>{format(value)}</Box>
    </Box>
  );
}

const signed = (s: number) => `${s > 0 ? '+' : ''}${s.toFixed(2)}s`;
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** The player's settings, VLC-style: speed, subtitles, audio, picture and tools. */
export default function PlayerSettings(props: PlayerSettingsProps) {
  const { open, anchor, tab, onTab, onClose, video, send, prefs, onPrefs, subDelay, onSubDelay, picture, onPicture, sleep, onSleep, isTv, onNotice, container, onQuality } = props;
  const fileRef = useRef<HTMLInputElement>(null);
  const [jump, setJump] = useState('');
  const [loopA, setLoopA] = useState<number | null>(null);
  const tabs = TABS.filter((t) => video || !t.bridge);
  const current = tabs.some((t) => t.id === tab) ? tab : tabs[0].id;

  const setPicture = (p: Partial<Picture>) => {
    const next = { ...picture, ...p };
    onPicture(next);
    send('picture', next);
  };

  const loadFile = async (file: File) => {
    const cues = parseSubtitles(await file.text());
    if (cues.length === 0) {
      onNotice("That file has no subtitles we can read (use .srt or .vtt)");
      return;
    }
    send('addTrack', { label: file.name.replace(/\.(srt|vtt)$/i, ''), lang: languageFromName(file.name), cues });
    onNotice(`Loaded ${cues.length} subtitle lines`);
  };

  // Phones on their side have no height for a popover: a full-height side sheet instead
  const short = useMediaQuery('(max-height: 560px)');
  // Phones have no keyboard: the shortcut list would only be in the way
  const hasKeyboard = useMediaQuery('(hover: hover) and (pointer: fine)');
  const sleepLabel = sleep.kind === 'off' ? 'Off' : sleep.kind === 'episode' ? 'End of this episode' : `Stops at ${new Date(sleep.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  const paperSx = {
    display: 'flex',
    flexDirection: 'column',
  } as const;
  const tabIndex = Math.max(0, tabs.findIndex((t) => t.id === current));
  const body = (
    <>
      {/* Header: the close button never scrolls away with the tabs */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pl: 2.25, pr: 1.25, pt: 1.5, pb: 1, flexShrink: 0 }}>
        <Typography sx={{ flex: 1, fontWeight: 700, fontSize: '1.1rem', letterSpacing: '-0.02em' }}>Player settings</Typography>
        <IconButton aria-label="Close player settings" onClick={onClose} sx={{ bgcolor: 'rgba(255,255,255,0.1)', width: 34, height: 34, minWidth: 34, minHeight: 34, '& svg': { fontSize: 15 } }}>
          <X weight="bold" />
        </IconButton>
      </Box>
      {/* Segmented control; the selection slides between tabs */}
      <Box sx={{ px: 1.5, pb: 0.5, flexShrink: 0 }}>
        <Box
          role="tablist"
          aria-label="Player settings"
          sx={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`, p: '3px', borderRadius: 999, bgcolor: 'rgba(118,118,128,0.24)' }}
        >
          <Box
            aria-hidden
            sx={{
              position: 'absolute', top: 3, bottom: 3, left: 3, width: `calc((100% - 6px) / ${tabs.length})`, borderRadius: 999,
              bgcolor: 'rgba(255,255,255,0.22)', boxShadow: '0 3px 8px rgba(0,0,0,0.25), inset 0 0.5px 0 rgba(255,255,255,0.3)',
              transform: `translateX(${tabIndex * 100}%)`, transition: 'transform 380ms var(--spring)',
            }}
          />
          {tabs.map((t) => (
            <ButtonBase
              key={t.id}
              role="tab"
              aria-selected={current === t.id}
              onClick={() => onTab(t.id)}
              sx={{
                position: 'relative',
                height: 34,
                borderRadius: 999,
                fontWeight: 600,
                fontSize: { xs: '0.78rem', sm: '0.84rem' },
                color: current === t.id ? '#fff' : 'var(--text-secondary)',
                transition: 'color 200ms ease',
                '&:hover': { color: '#fff' },
                '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: '-2px' },
              }}
            >
              {t.label}
            </ButtonBase>
          ))}
        </Box>
      </Box>

      <Box role="tabpanel" sx={{ p: 2, overflowY: 'auto', flex: 1, minHeight: 0, overscrollBehavior: 'contain' }}>
        {current === 'speed' && video && (
          <>
            <Section title="Playback speed" action={<Button size="small" variant="text" onClick={() => send('rate', 1)}>Reset</Button>}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                {SPEEDS.map((s) => (
                  <Opt key={s} on={Math.abs(video.rate - s) < 0.001} onClick={() => send('rate', s)}>
                    {s}x
                  </Opt>
                ))}
              </Box>
            </Section>
            <Section title="Fine tune">
              <LabeledSlider label="Speed" value={video.rate} min={0.25} max={3} step={0.05} onChange={(v) => send('rate', v)} format={(v) => `${v.toFixed(2)}x`} />
            </Section>
            <Section title="Skip step">
              <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                {SKIPS.map((n) => (
                  <Opt key={n} on={prefs.skip === n} onClick={() => onPrefs({ ...prefs, skip: n })}>{n}s</Opt>
                ))}
              </Box>
            </Section>
            <Section title="Remember">
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Start every title at {video.rate}x</Typography>
                <Switch checked={prefs.speed === video.rate && video.rate !== 1} onChange={(e) => onPrefs({ ...prefs, speed: e.target.checked ? video.rate : 1 })} slotProps={{ input: { 'aria-label': 'Remember this speed' } }} />
              </Box>
            </Section>
          </>
        )}

        {current === 'subtitles' && video && (
          <>
            <Section title="Track">
              <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                <Opt on={video.sub === -1} onClick={() => send('track', -1)}>Off</Opt>
                <Opt on={video.sub === -3} onClick={() => send('track', -3)}>Player's own</Opt>
                {video.sub === -2 && <Opt on onClick={() => undefined}>{video.subLabel || 'Loaded file'}</Opt>}
                {[...video.tracks].sort((a, b) => (a.label || a.lang).localeCompare(b.label || b.lang)).map((t) => (
                  <Opt key={t.i} on={video.sub === t.i} onClick={() => send('track', t.i)}>
                    {t.label || t.lang || `Track ${t.i + 1}`}
                  </Opt>
                ))}
              </Box>
              {video.tracks.length === 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  This player shares no subtitle tracks. Load a file, or switch on "Use the player's own controls" under Tools for its CC button.
                </Typography>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".srt,.vtt,text/vtt,application/x-subrip"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) loadFile(f);
                  e.target.value = '';
                }}
              />
              {!isTv && (
                <Button size="small" color="inherit" startIcon={<UploadSimple />} onClick={() => fileRef.current?.click()} sx={{ mt: 1.25, bgcolor: 'rgba(255,255,255,0.08)', '&:hover': { bgcolor: 'rgba(255,255,255,0.14)' } }}>
                  Load .srt / .vtt file
                </Button>
              )}
            </Section>
            <Section title="Sync" action={<Button size="small" variant="text" onClick={() => onSubDelay(0)}>Reset</Button>}>
              <Stepper label="Subtitle delay" value={subDelay} step={0.25} onChange={onSubDelay} format={signed} />
              <Typography variant="caption" component="p" sx={{ mt: 0.75, textTransform: 'none' }}>
                + shows lines later, − earlier (G / H keys)
              </Typography>
            </Section>
            <Section title="Look">
              <LabeledSlider label="Size" value={prefs.subtitle.size} min={60} max={220} step={10} onChange={(v) => onPrefs({ ...prefs, subtitle: { ...prefs.subtitle, size: v } })} format={(v) => `${v}%`} />
              <LabeledSlider label="Background" value={prefs.subtitle.bg} min={0} max={1} step={0.1} onChange={(v) => onPrefs({ ...prefs, subtitle: { ...prefs.subtitle, bg: v } })} format={pct} />
              <LabeledSlider label="Position" value={prefs.subtitle.line} min={10} max={95} step={1} onChange={(v) => onPrefs({ ...prefs, subtitle: { ...prefs.subtitle, line: v } })} format={(v) => (v > 70 ? 'Low' : v < 35 ? 'High' : 'Middle')} />
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                <Typography variant="body2" color="text.secondary" sx={{ width: 92 }}>Colour</Typography>
                {SUB_COLORS.map((c) => (
                  <ButtonBase
                    key={c}
                    aria-label={`Subtitle colour ${SUB_COLOR_NAMES[c] ?? c}`}
                    aria-pressed={prefs.subtitle.color === c}
                    onClick={() => onPrefs({ ...prefs, subtitle: { ...prefs.subtitle, color: c } })}
                    sx={{ width: 28, height: 28, m: '4px', bgcolor: c, borderRadius: '50%', boxShadow: prefs.subtitle.color === c ? '0 0 0 2px #17171d, 0 0 0 4px #fff' : 'inset 0 0 0 1px rgba(0,0,0,0.25)' }}
                  />
                ))}
              </Box>
            </Section>
          </>
        )}

        {current === 'audio' && video && (
          <>
            <Section title="Volume" action={<Button size="small" variant="text" onClick={() => send('volume', 1)}>100%</Button>}>
              <LabeledSlider label={video.muted ? 'Muted' : 'Level'} value={video.muted ? 0 : video.volume} min={0} max={video.boost ? 2 : 1} step={0.05} onChange={(v) => send('volume', v)} format={pct} />
              <Box sx={{ display: 'flex', flexWrap: 'wrap', mt: 1 }}>
                <Opt on={video.muted} onClick={() => send('mute', !video.muted)}>{video.muted ? 'Unmute' : 'Mute'}</Opt>
                {video.boost && [1.25, 1.5, 2].map((v) => (
                  <Opt key={v} on={Math.abs(video.volume - v) < 0.01} onClick={() => send('volume', v)}>Boost {Math.round(v * 100)}%</Opt>
                ))}
              </Box>
              {!video.boost && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Boost above 100% opens up once you've pressed play inside the player.
                </Typography>
              )}
            </Section>
          </>
        )}

        {current === 'picture' && video && (
          <>
            <Section title="Quality">
              <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                <Opt on={!prefs.quality} onClick={() => onQuality(0)}>Auto</Opt>
                {video.qualities.map((h) => (
                  <Opt key={h} on={prefs.quality === h} onClick={() => onQuality(h)}>{qualityLabel(h)}</Opt>
                ))}
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                {video.height > 0 ? `Playing at ${qualityLabel(video.height)}. ` : ''}
                {video.qualities.length > 1
                  ? 'Picking one reloads the stream and carries on from here.'
                  : 'This server sends a single quality, so there is nothing to switch.'}
              </Typography>
            </Section>
            <Section title="Fit" action={<Button size="small" variant="text" onClick={() => setPicture(DEFAULT_PICTURE)}>Reset all</Button>}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                <Opt on={picture.fit === '' || picture.fit === 'contain'} onClick={() => setPicture({ fit: '' })}>Fit</Opt>
                <Opt on={picture.fit === 'cover'} onClick={() => setPicture({ fit: 'cover' })}>Fill</Opt>
                <Opt on={picture.fit === 'fill'} onClick={() => setPicture({ fit: 'fill' })}>Stretch</Opt>
              </Box>
              <Box sx={{ mt: 1 }}>
                <LabeledSlider label="Zoom" value={picture.zoom} min={1} max={2} step={0.05} onChange={(v) => setPicture({ zoom: v })} format={pct} />
              </Box>
            </Section>
            <Section title="Adjust">
              <LabeledSlider label="Brightness" value={picture.brightness} min={0.5} max={1.6} step={0.05} onChange={(v) => setPicture({ brightness: v })} format={pct} />
              <LabeledSlider label="Contrast" value={picture.contrast} min={0.5} max={1.6} step={0.05} onChange={(v) => setPicture({ contrast: v })} format={pct} />
              <LabeledSlider label="Colour" value={picture.saturate} min={0} max={2} step={0.05} onChange={(v) => setPicture({ saturate: v })} format={pct} />
            </Section>
            {video.width > 0 && (
              <Typography variant="caption" component="p" sx={{ textTransform: 'none' }}>
                Source: {video.width}×{video.height}
              </Typography>
            )}
          </>
        )}

        {current === 'tools' && (
          <>
            {video && (
              <>
                <Section title="Jump to">
                  <Box
                    component="form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const t = parseTime(jump);
                      if (t === null) return onNotice('Try 1:23:45, 42:10 or 90');
                      send('seek', t);
                      setJump('');
                    }}
                    sx={{ display: 'flex', gap: 1, alignItems: 'center' }}
                  >
                    <TextField size="small" value={jump} onChange={(e) => setJump(e.target.value)} placeholder={`e.g. ${formatTime(Math.min(video.duration, 2730))}`} slotProps={{ htmlInput: { 'aria-label': 'Time to jump to', inputMode: 'numeric' } }} sx={{ flex: 1, m: '3px' }} />
                    <Button type="submit" variant="contained" size="small">Go</Button>
                  </Box>
                </Section>
                <Section title="Frame by frame">
                  <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                    <Opt on={false} onClick={() => send('frame', -1)} label="Previous frame">◀ Frame</Opt>
                    <Opt on={false} onClick={() => send('frame', 1)} label="Next frame">Frame ▶</Opt>
                  </Box>
                </Section>
                <Section title="A-B repeat">
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center' }}>
                    <Opt on={loopA !== null} onClick={() => { setLoopA(video.time); send('loop', null); }}>
                      {loopA !== null ? `A ${formatTime(loopA)}` : 'Set A'}
                    </Opt>
                    <Opt
                      on={!!video.loop}
                      onClick={() => {
                        if (loopA === null || video.time <= loopA + 0.5) return onNotice('Set A first, then B later in the video');
                        send('loop', { a: loopA, b: video.time });
                      }}
                    >
                      {video.loop ? `B ${formatTime(video.loop.b)}` : 'Set B'}
                    </Opt>
                    {(video.loop || loopA !== null) && (
                      <Button size="small" variant="text" onClick={() => { setLoopA(null); send('loop', null); }}>Clear</Button>
                    )}
                  </Box>
                </Section>
              </>
            )}
            <Section title="Sleep timer">
              <Box sx={{ display: 'flex', flexWrap: 'wrap' }}>
                <Opt on={sleep.kind === 'off'} onClick={() => onSleep({ kind: 'off' })}>Off</Opt>
                {[15, 30, 45, 60, 90].map((m) => (
                  <Opt key={m} on={false} onClick={() => onSleep({ kind: 'at', at: Date.now() + m * 60000 })}>{m}m</Opt>
                ))}
                {video && <Opt on={sleep.kind === 'episode'} onClick={() => onSleep({ kind: 'episode' })}>End of video</Opt>}
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>{sleepLabel}</Typography>
            </Section>
            {video && !isTv && (
              <Section title="Controls">
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                  <Typography variant="body2" color="text.secondary">
                    Use the player's own controls instead (if a server's menus are needed)
                  </Typography>
                  <Switch checked={prefs.nativeControls} onChange={(e) => onPrefs({ ...prefs, nativeControls: e.target.checked })} slotProps={{ input: { 'aria-label': "Use the player's own controls" } }} />
                </Box>
              </Section>
            )}
            <Section title="Episodes">
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="body2" color="text.secondary">Play the next episode when one ends</Typography>
                <Switch checked={prefs.autoNext} onChange={(e) => onPrefs({ ...prefs, autoNext: e.target.checked })} slotProps={{ input: { 'aria-label': 'Autoplay next episode' } }} />
              </Box>
            </Section>
            {video && !isTv && hasKeyboard && (
              <Section title="Keyboard">
                <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 0.5, m: 0, fontSize: '0.85rem', '& dt': { fontWeight: 600, color: 'var(--halo-white)', fontFeatureSettings: '"tnum"' }, '& dd': { m: 0, color: 'text.secondary' } }}>
                  {[
                    ['Space / K', 'Play or pause'],
                    ['← → / J L', `Back / forward ${prefs.skip}s`],
                    ['Shift + ← →', 'Back / forward 1 min'],
                    ['↑ ↓', 'Volume'],
                    ['[ ] =', 'Slower / faster / normal'],
                    ['M', 'Mute'],
                    ['F', 'Full screen'],
                    ['V', 'Next subtitle track'],
                    ['G / H', 'Subtitle delay − / +'],
                    ['E', 'Next frame'],
                    ['N / P', 'Next / previous episode'],
                  ].map(([k, d]) => (
                    <Box key={k} sx={{ display: 'contents' }}>
                      <dt>{k}</dt>
                      <dd>{d}</dd>
                    </Box>
                  ))}
                </Box>
              </Section>
            )}
            {!video && (
              <Typography variant="body2" color="text.secondary">
                Seek, speed, subtitle and picture controls need the Kinelle app (Android or desktop), which can reach inside the player.
                In a browser, use the player's own controls.
              </Typography>
            )}
          </>
        )}
      </Box>
    </>
  );

  if (short) {
    return (
      <Drawer
        anchor="right"
        open={open}
        onClose={onClose}
        container={container}
        slotProps={{ paper: { 'aria-label': 'Player settings', sx: { ...paperSx, width: 'min(420px, 62vw)', minWidth: 300 } }, backdrop: { sx: { bgcolor: 'rgba(0,0,0,0.2)' } } }}
      >
        {body}
      </Drawer>
    );
  }
  return (
    <Popover
      open={open}
      anchorEl={anchor}
      onClose={onClose}
      container={container}
      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      slotProps={{
        paper: {
          'aria-label': 'Player settings',
          // A steady height, so the panel doesn't jump as tabs change
          sx: { ...paperSx, width: 'min(440px, calc(100vw - 24px))', height: 'min(64vh, 540px)', mt: -1.5 },
        },
      }}
    >
      {body}
    </Popover>
  );
}