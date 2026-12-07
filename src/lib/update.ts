/**
 * "Is there a newer release?" against the GitHub releases API.
 * Off unless the build sets VITE_GITHUB_REPO=owner/name.
 */

export const APP_VERSION: string = __APP_VERSION__;

const configured = (import.meta.env.VITE_GITHUB_REPO ?? '').trim();
export const UPDATE_REPO: string = /^[\w.-]+\/[\w.-]+$/.test(configured) ? configured : '';

const DAY_MS = 24 * 60 * 60 * 1000;
const CHECKED_KEY = 'kinelle_update_checked_at';
const SNOOZE_KEY = 'kinelle_update_snooze';

export interface UpdateInfo {
  version: string;
  notes: string;
  /** The release page on GitHub */
  pageUrl: string;
  /** The APK attached to the release, if any */
  apkUrl: string | null;
}

/** "v1.2.0" → [1, 2, 0]; null for anything else (including pre-releases). */
function parseVersion(v: string): number[] | null {
  const m = v.trim().match(/^v?(\d+)\.(\d+)(?:\.(\d+))?$/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : null;
}

export function isNewer(candidate: string, current: string): boolean {
  const a = parseVersion(candidate);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

interface GitHubRelease {
  tag_name?: string;
  body?: string | null;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: { name?: string; browser_download_url?: string }[];
}

/** Turn an API response into an update, trusting only links into our own repository. */
export function toUpdate(release: GitHubRelease, repo: string, current: string): UpdateInfo | null {
  if (release.draft || release.prerelease || !release.tag_name) return null;
  if (!isNewer(release.tag_name, current)) return null;
  const prefix = `https://github.com/${repo}/`.toLowerCase();
  const ours = (url?: string) => (url && url.toLowerCase().startsWith(prefix) ? url : null);
  const apk = release.assets?.find((a) => a.name?.toLowerCase().endsWith('.apk'));
  return {
    version: release.tag_name.replace(/^v/, ''),
    notes: (release.body ?? '').trim().slice(0, 600),
    pageUrl: ours(release.html_url) ?? `https://github.com/${repo}/releases/latest`,
    apkUrl: ours(apk?.browser_download_url),
  };
}

export interface ReleaseInfo extends UpdateInfo {
  /** Publication date, ISO */
  date: string;
  /** Newer than the running app */
  newer: boolean;
  /** The version this app is */
  installed: boolean;
}

/** Recent releases for the Updates section, newest first. Pre-releases and drafts are left out. */
export async function listReleases(repo = UPDATE_REPO, current = APP_VERSION, count = 6): Promise<ReleaseInfo[] | null> {
  if (!repo) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=${count + 4}`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const list = (await res.json()) as (GitHubRelease & { published_at?: string })[];
    if (!Array.isArray(list)) return null;
    const out: ReleaseInfo[] = [];
    for (const r of list) {
      if (r.draft || r.prerelease || !r.tag_name || !parseVersion(r.tag_name)) continue;
      // toUpdate only accepts newer ones; build the entry for any version here
      const entry = toUpdate(r, repo, '0.0.0');
      if (!entry) continue;
      out.push({
        ...entry,
        notes: (r.body ?? '').trim().slice(0, 1200),
        date: r.published_at ?? '',
        newer: isNewer(r.tag_name, current),
        installed: !isNewer(r.tag_name, current) && !isNewer(current, r.tag_name),
      });
      if (out.length >= count) break;
    }
    return out;
  } catch {
    return null;
  }
}

/** Where an in-app update has got to */
export type UpdateProgress =
  | { phase: 'download'; received: number; total: number }
  | { phase: 'install' };

export type CheckResult = { status: 'update'; update: UpdateInfo } | { status: 'current' } | { status: 'failed' };

export async function checkForUpdate(repo = UPDATE_REPO, current = APP_VERSION): Promise<CheckResult> {
  if (!repo) return { status: 'failed' };
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    // No release yet, private repository or rate limit: nothing to say
    if (!res.ok) return { status: 'failed' };
    const update = toUpdate(await res.json(), repo, current);
    return update ? { status: 'update', update } : { status: 'current' };
  } catch {
    return { status: 'failed' };
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage disabled: we may ask again sooner
  }
}

/** While the app stays open, check again once a day has passed. */
export function isCheckDue(now = Date.now()): boolean {
  return now - Number(read(CHECKED_KEY) ?? 0) >= DAY_MS;
}

export function markChecked(now = Date.now()): void {
  write(CHECKED_KEY, String(now));
}

/** "Later": stay quiet about this version for a day. A newer one still prompts. */
export function snooze(version: string, now = Date.now()): void {
  write(SNOOZE_KEY, JSON.stringify({ version, until: now + DAY_MS }));
}

export function isSnoozed(version: string, now = Date.now()): boolean {
  try {
    const saved = JSON.parse(read(SNOOZE_KEY) ?? 'null') as { version: string; until: number } | null;
    return saved !== null && saved.version === version && now < saved.until;
  } catch {
    return false;
  }
}
