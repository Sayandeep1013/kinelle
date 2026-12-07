/**
 * The app's icon set: Phosphor (MIT), the closest open set to SF Symbols.
 * Regular weight for controls; `weight="fill"` for selected tabs and active
 * player toggles (outline at rest, filled when on, as iOS does).
 * Everything is imported from here so the set can change in one place.
 */
import type { SVGProps } from 'react';

export {
  ArrowLeft,
  BookmarkSimple,
  CaretDown,
  CaretLeft,
  CaretRight,
  Check,
  ClosedCaptioning,
  CloudSlash,
  CornersIn,
  CornersOut,
  FilmSlate,
  GearSix,
  HardDrives,
  Info,
  MagnifyingGlass,
  Microphone,
  Minus,
  MonitorPlay,
  Palette,
  Pause,
  Play,
  Plus,
  Queue,
  ArrowCounterClockwise,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  SpeakerHigh,
  SpeakerLow,
  SpeakerX,
  Trash,
  UploadSimple,
  WarningCircle,
  X,
  Sparkle,
  Television,
  IconContext,
  Compass,
  WifiSlash,
  ArrowClockwise,
  FilmStrip,
  ClockCounterClockwise,
  Bookmarks,
  Timer,
  Waveform,
  Monitor,
  DeviceMobile,
  Drop,
  Lightning,
  Moon,
  Sun,
  Flame,
  Star,
  Heart,
  Planet,
  Ghost,
  Popcorn,
  Headphones,
  Rocket,
  Butterfly,
  Cat,
  Alien,
  ArrowCircleDown,
} from '@phosphor-icons/react';

type SkipProps = { seconds: number; size?: number | string } & Omit<SVGProps<SVGSVGElement>, 'ref'>;

/** Circular arrow with the skip length inside, like the iOS player's ±10 buttons */
function SkipIcon({ seconds, size = '1em', forward, ...rest }: SkipProps & { forward: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      <g transform={forward ? 'translate(256 0) scale(-1 1)' : undefined}>
        <path d="M84 70 A80 80 0 1 0 150 59 L118 58" />
        <polyline points="142 32 116 58 142 84" />
      </g>
      <text x="128" y="162" textAnchor="middle" fontSize="70" fontWeight="700" fill="currentColor" stroke="none" fontFamily="Inter, sans-serif">
        {seconds}
      </text>
    </svg>
  );
}

export function SkipBackSeconds(props: SkipProps) {
  return <SkipIcon {...props} forward={false} />;
}

export function SkipForwardSeconds(props: SkipProps) {
  return <SkipIcon {...props} forward />;
}
