import { useState } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Slider from '@mui/material/Slider';
import Tooltip from '@mui/material/Tooltip';
import ButtonBase from '@mui/material/ButtonBase';
import { ClosedCaptioning, CornersIn, CornersOut, Pause, Play, SkipBack, SkipBackSeconds, SkipForward, SkipForwardSeconds, SlidersHorizontal, SpeakerHigh, SpeakerLow, SpeakerX } from '../icons';
import { formatTime, type BridgeVideo } from '../../lib/playerBridge';
import { qualityLabel } from '../../lib/playerPrefs';
import { glassClear, innerButton } from '../../lib/glass';
import type { PanelTab } from '../../lib/playerPrefs';

interface ControlDockProps {
  video: BridgeVideo;
  skip: number;
  send: (cmd: string, arg?: unknown) => void;
  onPanel: (tab: PanelTab, anchor: HTMLElement) => void;
  onPrevEpisode?: () => void;
  onNextEpisode?: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
}

const btn = { ...innerButton, width: { xs: 42, sm: 44 }, height: { xs: 42, sm: 44 }, '& svg': { fontSize: 22 } };

/** One glass capsule holding a group of controls (HIG: group by function, one glass per group) */
const group = { ...glassClear, display: 'flex', alignItems: 'center', gap: { xs: 0, sm: 0.25 }, p: '4px', borderRadius: 999 } as const;

const timeText = { fontSize: { xs: '0.78rem', sm: '0.85rem' }, fontWeight: 600, fontFeatureSettings: '"tnum"', textShadow: '0 1px 6px rgba(0,0,0,0.6)' } as const;

/** VLC-style transport for the player, shown over the video's bottom edge. */
export default function ControlDock({ video, skip, send, onPanel, onPrevEpisode, onNextEpisode, fullscreen, onFullscreen }: ControlDockProps) {
  const [drag, setDrag] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(false);
  const duration = video.duration || 0;
  const time = drag ?? video.time;
  const live = duration === 0;
  // Lit unless the viewer turned subtitles off (the player's own count as on)
  const showingTrack = video.sub !== -1;
  const VolIcon = video.muted || video.volume === 0 ? SpeakerX : video.volume < 0.5 ? SpeakerLow : SpeakerHigh;

  return (
    <Box
      role="group"
      aria-label="Player controls"
      sx={{ px: { xs: 1.25, sm: 2.5 }, pb: { xs: 'calc(10px + env(safe-area-inset-bottom, 0px))', sm: 2 }, pt: 1 }}
    >
      {/* Seek bar: never glass (it would blur subtitles and move under the eye) */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.25, sm: 1.75 }, px: 0.5 }}>
        <Box component="span" sx={{ ...timeText, minWidth: 44, color: '#fff' }}>
          {formatTime(time)}
        </Box>
        <Box sx={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
          {/* Buffered stretch, under the slider's rail */}
          <Box
            aria-hidden
            sx={{
              position: 'absolute', left: 0, height: 5, top: '50%', mt: '-2.5px', pointerEvents: 'none', borderRadius: 4,
              width: duration ? `${Math.min(100, (video.buffered / duration) * 100)}%` : 0,
              bgcolor: 'rgba(255,255,255,0.3)',
            }}
          />
          {video.loop && duration > 0 && (
            <Box
              aria-hidden
              sx={{
                position: 'absolute', height: 13, top: '50%', mt: '-6.5px', pointerEvents: 'none', borderRadius: 999,
                left: `${(video.loop.a / duration) * 100}%`, width: `${((video.loop.b - video.loop.a) / duration) * 100}%`,
                bgcolor: 'rgba(var(--accent-rgb), 0.3)', boxShadow: 'inset 0 0 0 1.5px var(--accent)',
              }}
            />
          )}
          <Slider
            aria-label="Seek"
            value={Math.min(time, duration || time)}
            min={0}
            max={duration || 1}
            step={1}
            disabled={live}
            onChange={(_, v) => setDrag(v as number)}
            onChangeCommitted={(_, v) => {
              send('seek', v as number);
              setDrag(null);
            }}
            valueLabelDisplay={drag !== null ? 'on' : 'off'}
            valueLabelFormat={formatTime}
            getAriaValueText={(v) => `${formatTime(v)} of ${formatTime(duration)}`}
            sx={{
              py: '14px',
              '& .MuiSlider-rail': { bgcolor: 'rgba(255,255,255,0.22)' },
              '& .MuiSlider-track': { bgcolor: '#fff' },
              // the thumb appears on hover or drag, like Apple's scrubber
              '& .MuiSlider-thumb': { width: 14, height: 14, transform: 'translate(-50%, -50%) scale(0.6)', opacity: { xs: 1, md: 0 }, transition: 'opacity 160ms ease, transform 160ms var(--ease-out), width 160ms, height 160ms' },
              '&:hover .MuiSlider-thumb, & .MuiSlider-thumb.Mui-focusVisible, & .MuiSlider-thumb.Mui-active': { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
              '&:hover .MuiSlider-rail, &:hover .MuiSlider-track': { height: 7 },
              '& .MuiSlider-rail, & .MuiSlider-track': { transition: 'height 160ms var(--ease-out)' },
            }}
          />
        </Box>
        <ButtonBase
          onClick={() => setRemaining((r) => !r)}
          aria-label={remaining ? 'Show total time' : 'Show time left'}
          sx={{ ...timeText, minWidth: 52, justifyContent: 'flex-end', color: 'rgba(255,255,255,0.75)', borderRadius: 1 }}
        >
          {live ? 'LIVE' : remaining ? `-${formatTime(duration - time)}` : formatTime(duration)}
        </ButtonBase>
      </Box>

      {/* Buttons, in glass groups */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.25 }, mt: 0.75 }}>
        <Box className="liquid" sx={group}>
          {onPrevEpisode && (
            <Tooltip title="Previous episode (P)">
              <IconButton aria-label="Previous episode" onClick={onPrevEpisode} sx={{ ...btn, display: { xs: 'none', sm: 'inline-flex' } }}>
                <SkipBack weight="fill" />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title={`Back ${skip}s (←)`}>
            <IconButton aria-label={`Back ${skip} seconds`} onClick={() => send('seekBy', -skip)} sx={btn}>
              <SkipBackSeconds seconds={skip} />
            </IconButton>
          </Tooltip>
          <Tooltip title={video.paused ? 'Play (Space)' : 'Pause (Space)'}>
            <IconButton
              aria-label={video.paused ? 'Play' : 'Pause'}
              onClick={() => send('toggle')}
              sx={{
                ...btn,
                width: { xs: 48, sm: 52 },
                height: { xs: 48, sm: 52 },
                bgcolor: '#fff',
                color: '#0b0b0f',
                mx: 0.25,
                '& svg': { fontSize: 24 },
                '&:hover': { bgcolor: 'rgba(255,255,255,0.88)' },
                '&:active': { transform: 'scale(0.9)', bgcolor: 'rgba(255,255,255,0.8)' },
              }}
            >
              {video.paused ? <Play weight="fill" /> : <Pause weight="fill" />}
            </IconButton>
          </Tooltip>
          <Tooltip title={`Forward ${skip}s (→)`}>
            <IconButton aria-label={`Forward ${skip} seconds`} onClick={() => send('seekBy', skip)} sx={btn}>
              <SkipForwardSeconds seconds={skip} />
            </IconButton>
          </Tooltip>
          {onNextEpisode && (
            <Tooltip title="Next episode (N)">
              <IconButton aria-label="Next episode" onClick={onNextEpisode} sx={{ ...btn, display: { xs: 'none', sm: 'inline-flex' } }}>
                <SkipForward weight="fill" />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        {/* Volume: icon mutes; the slider goes to 200% where the video allows a boost */}
        <Box className="liquid" sx={{ ...group, display: { xs: 'none', md: 'flex' }, pr: 2, width: 190 }}>
          <Tooltip title="Mute (M)">
            <IconButton aria-label={video.muted ? 'Unmute' : 'Mute'} onClick={() => send('mute', !video.muted)} sx={btn}>
              <VolIcon weight="fill" />
            </IconButton>
          </Tooltip>
          <Slider
            aria-label="Volume"
            size="small"
            value={video.muted ? 0 : Math.round(video.volume * 100)}
            min={0}
            max={video.boost ? 200 : 100}
            onChange={(_, v) => send('volume', (v as number) / 100)}
            valueLabelDisplay="auto"
            valueLabelFormat={(v) => `${v}%`}
            sx={{ flex: 1, ml: 0.5, '& .MuiSlider-thumb': { width: 14, height: 14 }, ...(video.volume > 1 ? { '& .MuiSlider-track': { background: 'linear-gradient(90deg, #fff, var(--accent))' } } : {}) }}
          />
        </Box>

        <Box sx={{ flex: 1 }} />

        <Box className="liquid" sx={group}>
          <Tooltip title="Speed ( [ and ] )">
            <ButtonBase
              aria-label={`Playback speed ${video.rate}x`}
              onClick={(e) => onPanel('speed', e.currentTarget)}
              sx={{ ...btn, width: 'auto', minWidth: { xs: 44, sm: 52 }, px: 1, fontWeight: 650, fontSize: '0.9rem', fontFeatureSettings: '"tnum"', color: video.rate !== 1 ? 'var(--accent)' : '#fff' }}
            >
              {Number(video.rate.toFixed(2))}x
            </ButtonBase>
          </Tooltip>
          {video.height > 0 && (
            <Tooltip title="Quality and picture">
              <ButtonBase
                aria-label={`Quality ${qualityLabel(video.height)}`}
                onClick={(e) => onPanel('picture', e.currentTarget)}
                sx={{ ...btn, width: 'auto', minWidth: 52, px: 1, fontWeight: 650, fontSize: '0.82rem', display: { xs: 'none', sm: 'inline-flex' } }}
              >
                <Box component="span" sx={{ px: 0.6, py: '1px', borderRadius: '5px', boxShadow: 'inset 0 0 0 1.5px currentColor' }}>{qualityLabel(video.height)}</Box>
              </ButtonBase>
            </Tooltip>
          )}
          <Tooltip title="Subtitles (V)">
            <IconButton aria-label="Subtitles" onClick={(e) => onPanel('subtitles', e.currentTarget)} sx={{ ...btn, color: showingTrack ? '#fff' : 'rgba(255,255,255,0.55)' }}>
              <ClosedCaptioning weight={showingTrack ? 'fill' : 'regular'} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Audio, picture and tools">
            <IconButton aria-label="Player settings" onClick={(e) => onPanel('audio', e.currentTarget)} sx={btn}>
              <SlidersHorizontal />
            </IconButton>
          </Tooltip>
          <Tooltip title={fullscreen ? 'Exit full screen (F)' : 'Full screen (F)'}>
            <IconButton aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={onFullscreen} sx={btn}>
              {fullscreen ? <CornersIn weight="bold" /> : <CornersOut weight="bold" />}
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    </Box>
  );
}
