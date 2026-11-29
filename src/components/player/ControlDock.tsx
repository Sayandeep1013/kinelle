import { useState } from 'react';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Slider from '@mui/material/Slider';
import Tooltip from '@mui/material/Tooltip';
import ButtonBase from '@mui/material/ButtonBase';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PauseIcon from '@mui/icons-material/Pause';
import Replay10Icon from '@mui/icons-material/Replay10';
import Forward10Icon from '@mui/icons-material/Forward10';
import ReplayIcon from '@mui/icons-material/Replay';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import VolumeDownIcon from '@mui/icons-material/VolumeDown';
import ClosedCaptionIcon from '@mui/icons-material/ClosedCaption';
import ClosedCaptionOffIcon from '@mui/icons-material/ClosedCaptionDisabledOutlined';
import TuneIcon from '@mui/icons-material/Tune';
import FullscreenIcon from '@mui/icons-material/Fullscreen';
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit';
import { formatTime, type BridgeVideo } from '../../lib/playerBridge';
import { qualityLabel } from '../../lib/playerPrefs';
import { pxFrame, pxIconButton } from '../../lib/pixel';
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

const btn = { ...pxIconButton, width: { xs: 42, sm: 44 }, height: { xs: 42, sm: 44 } };

/** VLC-style transport for the player, shown over the video's bottom edge. */
export default function ControlDock({ video, skip, send, onPanel, onPrevEpisode, onNextEpisode, fullscreen, onFullscreen }: ControlDockProps) {
  const [drag, setDrag] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(false);
  const duration = video.duration || 0;
  const time = drag ?? video.time;
  const live = duration === 0;
  // Lit unless the viewer turned subtitles off (the player's own count as on)
  const showingTrack = video.sub !== -1;
  const BackIcon = skip === 10 ? Replay10Icon : ReplayIcon;
  const FwdIcon = skip === 10 ? Forward10Icon : ReplayIcon;
  const VolIcon = video.muted || video.volume === 0 ? VolumeOffIcon : video.volume < 0.5 ? VolumeDownIcon : VolumeUpIcon;

  return (
    <Box
      role="group"
      aria-label="Player controls"
      sx={{ px: { xs: 1, sm: 2 }, pb: { xs: 'calc(8px + env(safe-area-inset-bottom, 0px))', sm: 1.5 }, pt: 1 }}
    >
      {/* Seek bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, px: 0.5 }}>
        <Box component="span" sx={{ fontFamily: 'var(--font-display)', fontSize: { xs: '0.8rem', sm: '0.9rem' }, minWidth: 44, color: 'var(--halo-white)' }}>
          {formatTime(time)}
        </Box>
        <Box sx={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
          {/* Buffered stretch, under the slider's rail */}
          <Box
            aria-hidden
            sx={{
              position: 'absolute', left: 0, height: 6, top: '50%', mt: '-3px', pointerEvents: 'none',
              width: duration ? `${Math.min(100, (video.buffered / duration) * 100)}%` : 0,
              bgcolor: 'rgba(255,255,255,0.22)',
            }}
          />
          {video.loop && duration > 0 && (
            <Box
              aria-hidden
              sx={{
                position: 'absolute', height: 14, top: '50%', mt: '-7px', pointerEvents: 'none',
                left: `${(video.loop.a / duration) * 100}%`, width: `${((video.loop.b - video.loop.a) / duration) * 100}%`,
                borderRadius: 'var(--r)', boxShadow: pxFrame('var(--radio-gold)', 2),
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
            sx={{ py: '14px', '& .MuiSlider-rail': { bgcolor: 'rgba(255,255,255,0.14)' } }}
          />
        </Box>
        <ButtonBase
          onClick={() => setRemaining((r) => !r)}
          aria-label={remaining ? 'Show total time' : 'Show time left'}
          sx={{ fontFamily: 'var(--font-display)', fontSize: { xs: '0.8rem', sm: '0.9rem' }, minWidth: 52, justifyContent: 'flex-end', color: 'var(--text-secondary)' }}
        >
          {live ? 'LIVE' : remaining ? `-${formatTime(duration - time)}` : formatTime(duration)}
        </ButtonBase>
      </Box>

      {/* Buttons */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.25, sm: 0.75 }, mt: 0.5 }}>
        {onPrevEpisode && (
          <Tooltip title="Previous episode (P)">
            <span>
              <IconButton aria-label="Previous episode" onClick={onPrevEpisode} sx={{ ...btn, display: { xs: 'none', sm: 'inline-flex' } }}>
                <SkipPreviousIcon />
              </IconButton>
            </span>
          </Tooltip>
        )}
        <Tooltip title={`Back ${skip}s (←)`}>
          <IconButton aria-label={`Back ${skip} seconds`} onClick={() => send('seekBy', -skip)} sx={btn}>
            <BackIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title={video.paused ? 'Play (Space)' : 'Pause (Space)'}>
          <IconButton
            aria-label={video.paused ? 'Play' : 'Pause'}
            onClick={() => send('toggle')}
            sx={{
              ...btn,
              width: { xs: 50, sm: 54 },
              height: { xs: 50, sm: 54 },
              bgcolor: 'var(--button-from)',
              color: 'var(--on-accent)',
              borderRadius: '999px', boxShadow: `${pxFrame('var(--accent-deep)')}, inset 0 -3px 0 0 rgba(0,0,0,0.3)`,
              m: '3px',
              '&:hover': { bgcolor: 'var(--accent)', borderRadius: 'var(--r)', boxShadow: pxFrame('var(--accent-deep)') },
            }}
          >
            {video.paused ? <PlayArrowIcon fontSize="large" /> : <PauseIcon fontSize="large" />}
          </IconButton>
        </Tooltip>
        <Tooltip title={`Forward ${skip}s (→)`}>
          <IconButton aria-label={`Forward ${skip} seconds`} onClick={() => send('seekBy', skip)} sx={btn}>
            <FwdIcon sx={skip === 10 ? undefined : { transform: 'scaleX(-1)' }} />
          </IconButton>
        </Tooltip>
        {onNextEpisode && (
          <Tooltip title="Next episode (N)">
            <span>
              <IconButton aria-label="Next episode" onClick={onNextEpisode} sx={{ ...btn, display: { xs: 'none', sm: 'inline-flex' } }}>
                <SkipNextIcon />
              </IconButton>
            </span>
          </Tooltip>
        )}

        {/* Volume: icon mutes; the slider goes to 200% where the video allows a boost */}
        <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 1, ml: 1, width: 170 }}>
          <Tooltip title="Mute (M)">
            <IconButton aria-label={video.muted ? 'Unmute' : 'Mute'} onClick={() => send('mute', !video.muted)} sx={btn}>
              <VolIcon />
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
            sx={{ flex: 1, ...(video.volume > 1 ? { '& .MuiSlider-track': { background: 'linear-gradient(90deg, var(--accent), var(--radio-gold))' } } : {}) }}
          />
        </Box>

        <Box sx={{ flex: 1 }} />

        <Tooltip title="Speed ( [ and ] )">
          <ButtonBase
            aria-label={`Playback speed ${video.rate}x`}
            onClick={(e) => onPanel('speed', e.currentTarget)}
            sx={{
              ...btn,
              width: 'auto',
              minWidth: { xs: 46, sm: 54 },
              px: 1,
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: '0.95rem',
              color: video.rate !== 1 ? 'var(--accent)' : 'var(--halo-white)',
            }}
          >
            {Number(video.rate.toFixed(2))}x
          </ButtonBase>
        </Tooltip>
        {video.height > 0 && (
          <Tooltip title="Quality and picture">
            <ButtonBase
              aria-label={`Quality ${qualityLabel(video.height)}`}
              onClick={(e) => onPanel('picture', e.currentTarget)}
              sx={{ ...btn, width: 'auto', minWidth: 54, px: 1, fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.85rem', display: { xs: 'none', sm: 'inline-flex' }, color: video.height >= 720 ? 'var(--radio-gold)' : 'var(--halo-white)' }}
            >
              {qualityLabel(video.height)}
            </ButtonBase>
          </Tooltip>
        )}
        <Tooltip title="Subtitles (V)">
          <IconButton aria-label="Subtitles" onClick={(e) => onPanel('subtitles', e.currentTarget)} sx={{ ...btn, color: showingTrack ? 'var(--accent)' : 'var(--halo-white)' }}>
            {showingTrack ? <ClosedCaptionIcon /> : <ClosedCaptionOffIcon />}
          </IconButton>
        </Tooltip>
        <Tooltip title="Audio, picture and tools">
          <IconButton aria-label="Player settings" onClick={(e) => onPanel('audio', e.currentTarget)} sx={btn}>
            <TuneIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title={fullscreen ? 'Exit full screen (F)' : 'Full screen (F)'}>
          <IconButton aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={onFullscreen} sx={btn}>
            {fullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}
