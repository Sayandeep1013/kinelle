import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { APP_VERSION, UPDATE_REPO, checkForUpdate, listReleases, type CheckResult, type ReleaseInfo } from '../../lib/update';
import { canUpdateInApp } from '../../lib/applyUpdate';
import { describeInstall, installPercent, useUpdateInstall } from '../../hooks/useUpdateInstall';
import { SettingRow, SettingsSection } from './SettingsBits';

/** Release notes are Markdown; shown here as plain text */
function plainNotes(md: string): string {
  return md
    .replace(/\r/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function dateOf(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function Badge({ children, tone }: { children: string; tone: 'new' | 'here' }) {
  return (
    <Box
      component="span"
      sx={{
        px: 0.9, py: 0.15, borderRadius: 999, fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.01em',
        color: tone === 'new' ? '#04210f' : 'var(--halo-white)',
        bgcolor: tone === 'new' ? '#30d158' : 'rgba(255,255,255,0.12)',
      }}
    >
      {children}
    </Box>
  );
}

function ReleaseRow({ release }: { release: ReleaseInfo }) {
  const [open, setOpen] = useState(false);
  const notes = plainNotes(release.notes);
  return (
    <Box sx={{ py: 1.5, '& + &': { boxShadow: 'inset 0 0.5px 0 0 rgba(255,255,255,0.08)' } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography sx={{ fontWeight: 650, color: 'var(--halo-white)' }}>Kinelle {release.version}</Typography>
        {release.newer && <Badge tone="new">New</Badge>}
        {release.installed && <Badge tone="here">Installed</Badge>}
        <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
          {dateOf(release.date)}
        </Typography>
      </Box>
      {notes && (
        <>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              mt: 0.75, whiteSpace: 'pre-line', overflowWrap: 'anywhere',
              ...(open ? {} : { display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }),
            }}
          >
            {notes}
          </Typography>
          <ButtonBase
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            sx={{ mt: 0.5, fontSize: '0.85rem', fontWeight: 600, color: 'var(--accent)', borderRadius: 1, '&.Mui-focusVisible': { outline: '2px solid var(--accent)' } }}
          >
            {open ? 'Show less' : "What's new"}
          </ButtonBase>
        </>
      )}
    </Box>
  );
}

/**
 * Settings → Updates: this version, a check, the newest release installed in
 * the app itself (Android and desktop), and the last few releases' notes.
 * Hidden when the build has no repository.
 */
export default function UpdatesSection() {
  const [result, setResult] = useState<CheckResult | 'checking' | null>(UPDATE_REPO ? 'checking' : null);
  const [releases, setReleases] = useState<ReleaseInfo[] | null | 'loading'>('loading');
  const { state, install, busy } = useUpdateInstall();

  const fetchAll = () => Promise.all([checkForUpdate(), listReleases()]);

  const refresh = async () => {
    setResult('checking');
    setReleases((r) => (Array.isArray(r) ? r : 'loading'));
    const [check, list] = await fetchAll();
    setResult(check);
    setReleases(list);
  };

  // Opening Settings shows where things stand straight away
  useEffect(() => {
    if (!UPDATE_REPO) return;
    let live = true;
    Promise.all([checkForUpdate(), listReleases()]).then(([check, list]) => {
      if (!live) return;
      setResult(check);
      setReleases(list);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!UPDATE_REPO) return null;

  const found = result && result !== 'checking' && result.status === 'update' ? result.update : null;
  const status =
    result === 'checking' ? 'Checking…'
    : found ? `Version ${found.version} is available.`
    : result?.status === 'current' ? 'You have the latest version.'
    : result?.status === 'failed' ? "Couldn't check right now. Try again later."
    : '';
  const installText = describeInstall(state);
  const percent = installPercent(state);

  return (
    <SettingsSection id="updates" glyph="updates" title="Updates" description="New versions install right here, without leaving the app.">
      <SettingRow
        label={`Kinelle ${APP_VERSION}`}
        description={
          <Box component="span" role="status">
            {status}
          </Box>
        }
        control={
          <>
            <Button variant="outlined" size="small" onClick={refresh} disabled={result === 'checking' || busy}>
              Check for updates
            </Button>
            {found && (
              <Button variant="contained" size="small" onClick={() => install(found)} disabled={busy}>
                {busy ? 'Updating…' : canUpdateInApp() ? `Update to ${found.version}` : 'Reload'}
              </Button>
            )}
          </>
        }
      >
        {state.step === 'working' && (
          <LinearProgress
            variant={percent === null ? 'indeterminate' : 'determinate'}
            value={percent ?? 0}
            aria-label="Update progress"
            sx={{ mt: 1.5, height: 6, borderRadius: 3 }}
          />
        )}
        {installText && (
          <Typography
            variant="body2"
            role={state.step === 'failed' ? 'alert' : undefined}
            sx={{ mt: 1, color: state.step === 'failed' ? '#FF9F0A' : 'text.secondary', overflowWrap: 'anywhere' }}
          >
            {installText}
          </Typography>
        )}
      </SettingRow>

      <SettingRow label="Recent releases" stacked>
        <Box sx={{ mt: 0.5 }}>
          {releases === 'loading' && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
              Loading releases…
            </Typography>
          )}
          {releases === null && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
              Couldn't load the release list. Try again later.
            </Typography>
          )}
          {Array.isArray(releases) && releases.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
              No releases yet.
            </Typography>
          )}
          {Array.isArray(releases) && releases.map((r) => <ReleaseRow key={r.version} release={r} />)}
        </Box>
      </SettingRow>
    </SettingsSection>
  );
}
