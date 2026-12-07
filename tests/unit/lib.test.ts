import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ name: 'web' }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => platform.name, isNativePlatform: () => platform.name !== 'web' },
  CapacitorHttp: {},
  registerPlugin: () => ({}),
}));

import { handleProgressMessage, parseProgressMessage } from '../../src/lib/progress';
import { isAndroidTV } from '../../src/lib/platform';
import {
  EMBED_SERVERS, PROGRESS_ORIGINS, buildPlayerUrl, nextServerIndex, resolveServerIndex,
} from '../../src/lib/peachify';
import { getPeachifyProgress, getServerPreference, pickResumeTime, setServerPreference } from '../../src/lib/storage';
import { playerReturnPath, rememberListPath } from '../../src/lib/backNav';
import { interleave, toSearchResult } from '../../src/lib/cinemeta';
import { ERA_MODES } from '../../src/lib/themeModes';
import { genreColour, initials, toDetails, toSeasons } from '../../src/lib/details';
import { detailReturnPath } from '../../src/lib/backNav';
import { AVATARS, loadAvatarId, saveAvatarId } from '../../src/components/avatars/avatarData';
import { addRecent, getRecent, getMyList, isInMyList, timeAgo, titleQuery, toggleMyList } from '../../src/lib/library';
import { stallVerdict } from '../../src/lib/guard';
import { migrateStorage } from '../../src/lib/migrateStorage';
import { ESCAPE_WINDOW_MS, shouldReturnToPlayer } from '../../src/lib/tvFocus';
import { voiceErrorMessage } from '../../src/lib/voice';
import { checkForUpdate, isCheckDue, isNewer, isSnoozed, listReleases, markChecked, snooze, toUpdate } from '../../src/lib/update';
import { describeInstall, installPercent } from '../../src/hooks/useUpdateInstall';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
  };
}

beforeEach(() => {
  platform.name = 'web';
  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('sessionStorage', memoryStorage());
});

const mediaData = (watched: number) => ({
  type: 'MEDIA_DATA',
  data: { '102899': { id: '102899', type: 'movie', title: 'Ant-Man', progress: { watched, duration: 7026 } } },
});

describe('progress messages', () => {
  it('saves Viduki-style MEDIA_DATA and keeps the latest position', () => {
    expect(handleProgressMessage(mediaData(10))).toBe(true);
    handleProgressMessage(mediaData(42));
    expect(getPeachifyProgress()['102899'].progress.watched).toBe(42);
  });

  it('skips writing an identical repeat', () => {
    handleProgressMessage(mediaData(99));
    const write = vi.spyOn(localStorage, 'setItem');
    handleProgressMessage(mediaData(99));
    expect(write).not.toHaveBeenCalled();
  });

  it('normalizes JSON-string payloads with prefixed keys and full image URLs', () => {
    const parsed = parseProgressMessage(JSON.stringify({
      type: 'MEDIA_DATA',
      data: JSON.stringify({
        'movie-278': {
          mediaType: 'movie', poster: 'https://image.tmdb.org/t/p/w300/a.jpg', progress: { watched: 1, duration: 2 },
        },
      }),
    }));
    expect(parsed?.mediaData?.['278']).toMatchObject({ type: 'movie', poster_path: '/a.jpg' });
  });

  it('ignores unrelated and broken messages', () => {
    expect(parseProgressMessage('not json')).toBeNull();
    expect(parseProgressMessage({ type: 'PLAYER_UI', visible: true })).toBeNull();
    expect(handleProgressMessage(null)).toBe(false);
  });

  it('trusts the host Viduki posts from', () => {
    expect(PROGRESS_ORIGINS).toContain('https://www.viduki.net');
  });
});

describe('TV detection', () => {
  const cases: [string, string, boolean][] = [
    ['android', 'Mozilla/5.0 (Linux; Android 13; AOSP TV on x86) Chrome/150 Mobile Safari', true],
    ['android', 'Mozilla/5.0 (Linux; Android 14; sdk_gphone64_x86_64) Chrome/113 Mobile Safari', false],
    ['web', 'Mozilla/5.0 (Linux; Android 13; Android TV)', false],
  ];
  it.each(cases)('%s %s', (name, userAgent, expected) => {
    platform.name = name;
    vi.stubGlobal('navigator', { userAgent });
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    expect(isAndroidTV()).toBe(expected);
  });
});

describe('embed servers', () => {
  const index = (id: string) => EMBED_SERVERS.findIndex((s) => s.id === id);

  it('keeps Videasy as the default with working URL shapes', () => {
    expect(buildPlayerUrl(102899, 'movie', 0)).toBe('https://videasy.xyz/embed/movie/102899');
    expect(buildPlayerUrl(1396, 'tv', 0, 2, 3)).toBe('https://videasy.xyz/embed/tv/1396/2/3');
  });

  it('every URL stays on its declared origin', () => {
    for (const s of EMBED_SERVERS) {
      expect(new URL(s.buildMovieUrl(1)).origin).toBe(s.origin);
      expect(new URL(s.buildTvUrl(1, 1, 1)).origin).toBe(s.origin);
    }
  });

  it('migrates saved list positions, including removed servers', () => {
    expect(resolveServerIndex(null)).toBe(0);
    expect(resolveServerIndex('1')).toBe(index('peachify'));
    expect(resolveServerIndex('7')).toBe(index('viduki-1'));
    expect(resolveServerIndex('2')).toBe(0); // VidLove was removed
    expect(resolveServerIndex('viduki-3')).toBe(index('viduki-3'));
    expect(resolveServerIndex('nonsense')).toBe(0);
  });

  it('saves the preference by id', () => {
    setServerPreference(index('viduki-2'));
    expect(localStorage.getItem('kinelle_server_preference')).toBe('viduki-2');
    expect(getServerPreference()).toBe(index('viduki-2'));
  });

  it('falls back through untried servers once each', () => {
    const tried = new Set<number>();
    let current = EMBED_SERVERS.length - 2;
    const seen = [current];
    for (;;) {
      tried.add(current);
      const next = nextServerIndex(current, tried);
      if (next === null) break;
      seen.push((current = next));
    }
    expect(new Set(seen).size).toBe(EMBED_SERVERS.length);
  });
});

describe('player Back target', () => {
  it('returns to the last search, never to a player page', () => {
    expect(playerReturnPath()).toBe('/');
    rememberListPath('/?q=ant-man');
    rememberListPath('/watch/movie/1');
    expect(playerReturnPath()).toBe('/?q=ant-man');
  });
});

describe('backup search', () => {
  it('maps catalog entries and interleaves movies with series', () => {
    expect(toSearchResult({ imdb_id: 'tt1', name: 'Show', releaseInfo: '2008–2013' }, 'series'))
      .toMatchObject({ imdbId: 'tt1', year: '2008', mediaType: 'tv' });
    expect(interleave([1, 3, 5], [2])).toEqual([1, 2, 3, 5]);
  });
});

describe('voice search errors', () => {
  it('stays quiet on cancel and explains everything else politely', () => {
    expect(voiceErrorMessage('aborted')).toBeNull();
    expect(voiceErrorMessage('no-speech')).toMatch(/try again/);
    expect(voiceErrorMessage('not-allowed')).toMatch(/Microphone access is blocked/);
    expect(voiceErrorMessage('something-new')).toMatch(/type instead/);
  });
});

describe('update check', () => {
  const release = (extra: object = {}) => ({
    tag_name: 'v1.2.0',
    html_url: 'https://github.com/me/app/releases/tag/v1.2.0',
    assets: [{ name: 'kinelle-v1.2.0.apk', browser_download_url: 'https://github.com/me/app/releases/download/v1.2.0/a.apk' }],
    ...extra,
  });

  it('compares versions by number, not text', () => {
    expect(isNewer('v1.10.0', '1.9.3')).toBe(true);
    expect(isNewer('1.0.0', '1.0.0')).toBe(false);
    expect(isNewer('v0.9', '1.0.0')).toBe(false);
    expect(isNewer('v2.0.0-beta', '1.0.0')).toBe(false);
    expect(isNewer('nightly', '1.0.0')).toBe(false);
  });

  it('ignores drafts and pre-releases, and links outside the repository', () => {
    expect(toUpdate(release({ draft: true }), 'me/app', '1.0.0')).toBeNull();
    expect(toUpdate(release({ prerelease: true }), 'me/app', '1.0.0')).toBeNull();
    const odd = toUpdate(release({
      html_url: 'https://evil.test/x',
      assets: [{ name: 'a.apk', browser_download_url: 'https://github.com/other/repo/a.apk' }],
    }), 'me/app', '1.0.0');
    expect(odd).toMatchObject({ apkUrl: null, pageUrl: 'https://github.com/me/app/releases/latest' });
    expect(toUpdate(release(), 'me/app', '1.0.0')?.apkUrl).toContain('/me/app/releases/download/');
  });

  it('stays quiet without a repository or when GitHub has no answer', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    vi.stubGlobal('fetch', fetch);
    expect(await checkForUpdate('', '1.0.0')).toEqual({ status: 'failed' });
    expect(fetch).not.toHaveBeenCalled();
    expect(await checkForUpdate('me/app', '1.0.0')).toEqual({ status: 'failed' });
    fetch.mockRejectedValue(new Error('offline'));
    expect(await checkForUpdate('me/app', '1.0.0')).toEqual({ status: 'failed' });
  });

  it('lists recent releases newest first, marking the installed and newer ones', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        release({ tag_name: 'v1.3.0', body: '**Faster**', published_at: '2026-12-08T10:00:00Z' }),
        release({ tag_name: 'v1.3.0-beta', prerelease: true }),
        release({ tag_name: 'v1.2.0', published_at: '2026-12-01T10:00:00Z' }),
        release({ tag_name: 'v1.1.0', draft: true }),
        release({ tag_name: 'v1.0.0' }),
      ],
    }));
    const list = await listReleases('me/app', '1.2.0', 2);
    expect(list?.map((r) => [r.version, r.newer, r.installed])).toEqual([['1.3.0', true, false], ['1.2.0', false, true]]);
    expect(list?.[0]).toMatchObject({ notes: '**Faster**', date: '2026-12-08T10:00:00Z' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    expect(await listReleases('me/app', '1.2.0')).toBeNull();
    expect(await listReleases('', '1.2.0')).toBeNull();
  });

  it('describes an in-app update as it goes', () => {
    const working = (received: number, total: number) => ({ step: 'working' as const, progress: { phase: 'download' as const, received, total } });
    expect(describeInstall(working(5 * 1048576, 20 * 1048576))).toBe('Downloading 5.0 of 20 MB');
    expect(installPercent(working(5, 20))).toBe(25);
    expect(installPercent(working(5, 0))).toBeNull();
    expect(installPercent({ step: 'working', progress: { phase: 'install' } })).toBe(100);
    expect(describeInstall({ step: 'failed', message: 'nope' })).toBe('nope');
    expect(describeInstall({ step: 'idle' })).toBe('');
  });

  it('"Later" lasts a day for that version only, and checks are daily', () => {
    const t = 1_000_000_000;
    snooze('1.2.0', t);
    expect(isSnoozed('1.2.0', t + 3_600_000)).toBe(true);
    expect(isSnoozed('1.3.0', t + 3_600_000)).toBe(false);
    expect(isSnoozed('1.2.0', t + 90_000_000)).toBe(false);
    markChecked(t);
    expect(isCheckDue(t + 3_600_000)).toBe(false);
    expect(isCheckDue(t + 90_000_000)).toBe(true);
  });
});

describe('era colours (WCAG contrast)', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it.each(ERA_MODES.map((m) => [m.id, m] as const))('%s is readable', (_id, mode) => {
    expect(contrast(mode.accent, '#0a0a0a')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(mode.onAccent, mode.buttonFrom)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(mode.onAccent, mode.accentDeep)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('title details', () => {
  it('keeps only a well-formed YouTube trailer id', () => {
    expect(toDetails({ trailers: [{ source: 'x"><script>' }, { source: 'cx3joJnXydc' }] }).trailerId).toBe('cx3joJnXydc');
    expect(toDetails({}).trailerId).toBe('');
  });

  it('picks a genre colour and initials', () => {
    expect(genreColour(['Horror'])).toBe('#c1121f');
    expect(genreColour(['Unknown', 'Comedy'])).toBe('#f2c230');
    expect(initials('Paul Rudd')).toBe('PR');
    expect(initials('Cher')).toBe('C');
  });

  it('player Back returns to the detail screen, detail Back to the search', () => {
    rememberListPath('/?q=ant');
    rememberListPath('/detail/movie/1');
    rememberListPath('/watch/movie/1');
    expect(playerReturnPath()).toBe('/detail/movie/1');
    expect(detailReturnPath()).toBe('/?q=ant');
  });
});

describe('avatars', () => {
  it('keeps the old ids, so saved choices carry over, and every one is complete', () => {
    const ids = AVATARS.map((a) => a.id);
    for (const old of ['suit', 'visor', 'dial', 'wings', 'heart']) expect(ids).toContain(old);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of AVATARS) {
      expect(a.label).toBeTruthy();
      expect(a.from).toMatch(/^#[0-9a-f]{6}$/i);
      expect(a.to).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('remembers the choice and ignores unknown ids', () => {
    saveAvatarId('wings');
    expect(loadAvatarId()).toBe('wings');
    saveAvatarId('nope');
    expect(loadAvatarId()).toBe(AVATARS[0].id);
  });
});

describe('recently opened and My List', () => {
  it('keeps the newest first, one entry per title, with the latest episode', () => {
    addRecent({ id: '1', type: 'movie', title: 'A' }, 1);
    addRecent({ id: '2', type: 'tv', title: 'B', season: 1, episode: 1 }, 2);
    addRecent({ id: '2', type: 'tv', title: 'B', season: 1, episode: 4 }, 3);
    expect(getRecent().map((t) => [t.id, t.episode])).toEqual([['2', 4], ['1', undefined]]);
    for (let i = 0; i < 30; i++) addRecent({ id: `x${i}`, type: 'movie', title: 'X' }, 10 + i);
    expect(getRecent()).toHaveLength(20);
  });

  it('toggles My List per title and type', () => {
    expect(toggleMyList({ id: '7', type: 'movie', title: 'Seven' })).toBe(true);
    expect(isInMyList({ id: '7', type: 'tv' })).toBe(false);
    expect(isInMyList({ id: '7', type: 'movie' })).toBe(true);
    expect(toggleMyList({ id: '7', type: 'movie', title: 'Seven' })).toBe(false);
    expect(getMyList()).toEqual([]);
  });

  it('ignores corrupt storage and builds resume links', () => {
    localStorage.setItem('kinelle_recent', '{oops');
    expect(getRecent()).toEqual([]);
    expect(titleQuery({ id: '2', type: 'tv', title: 'B B', imdb: 'tt1', season: 2, episode: 5, at: 0 })).toBe('title=B+B&imdb=tt1&season=2&episode=5');
    expect(timeAgo(0, 30 * 60000)).toBe('30 min ago');
    expect(timeAgo(0, 30 * 3600000)).toBe('yesterday');
  });
});

describe('seasons from the catalog', () => {
  it('groups by season, sorts, drops specials and duplicates', () => {
    const s = toSeasons([
      { season: 2, episode: 1, name: 'Seven Thirty-Seven' },
      { season: 1, episode: 2, name: "Cat's in the Bag" },
      { season: 1, episode: 1, name: 'Pilot' },
      { season: 1, number: 1, name: 'Pilot again' },
      { season: 0, episode: 1, name: 'Special' },
    ]);
    expect([...s.keys()]).toEqual([1, 2]);
    expect(s.get(1)).toEqual([{ episode: 1, name: 'Pilot' }, { episode: 2, name: "Cat's in the Bag" }]);
  });
});

describe('resume point', () => {
  const opened = { season: 1, episode: 3 };
  it('uses the link time only for the episode the link opened', () => {
    expect(pickResumeTime('754.6', opened, opened, () => 10)).toBe(754);
    expect(pickResumeTime('754', opened, { season: 1, episode: 4 }, () => 0)).toBe(0);
  });
  it('falls back to saved progress, and to the start', () => {
    expect(pickResumeTime(null, opened, { season: 1, episode: 4 }, () => 321.9)).toBe(321);
    expect(pickResumeTime('junk', opened, opened, () => 0)).toBe(0);
  });
});

describe('stuck player detection', () => {
  it('only starts the clock once play was pressed', () => {
    expect(stallVerdict({ mediaRequests: 0 }, null, 20000)).toBe('waiting');
    expect(stallVerdict({ mediaRequests: 0 }, 5000, 20000)).toBe('waiting');
    expect(stallVerdict({ mediaRequests: 0 }, 20000, 20000)).toBe('stalled');
    expect(stallVerdict({ mediaRequests: 3 }, 30000, 20000)).toBe('playing');
    expect(stallVerdict(null, 60000, 20000)).toBe('waiting');
  });
});

describe('TV remote inside the player', () => {
  it('sends Down, Left and Right back into the player right after they pushed focus out', () => {
    expect(shouldReturnToPlayer('ArrowDown', 1000, 1100)).toBe(true);
    expect(shouldReturnToPlayer('ArrowLeft', 1000, 1100)).toBe(true);
    expect(shouldReturnToPlayer('ArrowRight', 1000, 1100)).toBe(true);
  });
  it('lets Up out, and ignores keys that did not just leave the player', () => {
    expect(shouldReturnToPlayer('ArrowUp', 1000, 1100)).toBe(false);
    expect(shouldReturnToPlayer('ArrowDown', null, 1100)).toBe(false);
    expect(shouldReturnToPlayer('ArrowDown', 1000, 1000 + ESCAPE_WINDOW_MS + 1)).toBe(false);
  });
});

describe('rename from StreamFlix', () => {
  it('moves old keys to the new names once, without overwriting newer data', () => {
    const data = new Map<string, string>([
      ['streamflix_theme_mode', 'ember'], ['streamflix_recent', '[1]'], ['kinelle_recent', '[2]'], ['peachifyProgress', '{}'],
    ]);
    const store = {
      get length() { return data.size; },
      key: (i: number) => [...data.keys()][i] ?? null,
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      clear: () => data.clear(),
    } as Storage;
    migrateStorage(store);
    expect(Object.fromEntries(data)).toEqual({ kinelle_theme_mode: 'ember', kinelle_recent: '[2]', peachifyProgress: '{}' });
  });
});
