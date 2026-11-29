import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import VideoLibraryRoundedIcon from '@mui/icons-material/VideoLibraryRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import PlayCircleFilledRoundedIcon from '@mui/icons-material/PlayCircleFilledRounded';

/** Nav and brand icons (rounded Material icons in this look), in currentColor. */
const ICONS = {
  search: SearchRoundedIcon,
  watching: VideoLibraryRoundedIcon,
  settings: SettingsRoundedIcon,
  mark: PlayCircleFilledRoundedIcon,
} as const;

export type PixelIconName = keyof typeof ICONS;

export default function PixelIcon({ name, size = 22, color = 'currentColor', title }: { name: PixelIconName; size?: number; color?: string; title?: string }) {
  const Icon = ICONS[name];
  return <Icon titleAccess={title} aria-hidden={title ? undefined : true} sx={{ fontSize: size, color, display: 'block' }} />;
}
