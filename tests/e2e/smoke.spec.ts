/**
 * Browser smoke test: search → player → Back → Continue Watching → resume.
 * All outside services are faked, so it is repeatable. It is a safety net, not
 * a replacement for trying real servers by hand.
 */
import { expect, test, type Page } from '@playwright/test';

const poster = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

const fakePlayer = `<!doctype html><body>
<button id="redirect" style="position:fixed;top:40%;left:30%" onclick="top.location='https://ads.example.test/x'">fake ad</button>
<button id="play" style="position:fixed;top:40%;left:55%" onclick="parent.postMessage({type:'MEDIA_DATA',data:{'102899':{id:'102899',type:'movie',title:'Ant-Man',progress:{watched:120,duration:7026}}}},'*')">play</button>
</body>`;

async function fakeOutside(page: Page) {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  await page.route('https://imdb.iamidiotareyoutoo.com/**', (route) => {
    const isJustWatch = route.request().url().includes('/justwatch');
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: isJustWatch
        ? { ok: true, description: [{ id: 'tm1', type: 'MOVIE', title: 'Ant-Man', year: 2015, imdbId: 'tt0478970', tmdbId: '102899', photo_url: [poster], url: '' }] }
        : { ok: false },
    });
  });
  // No release published unless a test says otherwise
  await page.route('https://api.github.com/**', (route) =>
    route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, json: {} }));
  for (const host of ['videasy.xyz', 'viduki.net']) {
    await page.route(`https://${host}/**`, (route) => route.fulfill({ contentType: 'text/html', body: fakePlayer }));
  }
}

async function openAntMan(page: Page) {
  await page.goto('/');
  const input = page.locator('input').first();
  await input.fill('Ant-Man');
  await input.press('Enter');
  const card = page.locator('.MuiCard-root', { hasText: 'Ant-Man' });
  await expect(card).toBeVisible();
  await expect(card).toContainText(/movie/i);
  await card.locator('button').first().click();
  await expect(page).toHaveURL(/\/detail\/movie\/102899/);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page).toHaveURL(/\/watch\/movie\/102899/);
}

test.beforeEach(async ({ page }) => fakeOutside(page));

test('search, details, play, and Back steps return to the search results', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openAntMan(page);
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://videasy.xyz/embed/movie/102899');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/detail\/movie\/102899/);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/\?q=Ant-Man/);
  await expect(page.locator('.MuiCard-root', { hasText: 'Ant-Man' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('an ad redirect from the player asks first, and staying keeps the player', async ({ page }) => {
  await openAntMan(page);
  const asked: string[] = [];
  page.on('dialog', (d) => {
    asked.push(d.type());
    void d.dismiss();
  });
  await page.frameLocator('iframe').locator('#redirect').click();
  await expect.poll(() => asked).toEqual(['beforeunload']);
  await expect(page).toHaveURL(/\/watch\/movie\/102899/);
});

test('progress is saved, shown in Continue Watching, and resumed', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('kinelle_server_preference')) {
      localStorage.setItem('kinelle_server_preference', 'viduki-1');
    }
  });
  await openAntMan(page);
  await page.frameLocator('iframe').locator('#play').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('peachifyProgress'))).toContain('102899');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/detail\//);
  await page.getByRole('button', { name: /watching/i }).or(page.getByRole('link', { name: /watching/i })).first().click();
  const card = page.locator('.MuiCard-root', { hasText: 'Ant-Man' });
  await expect(card).toBeVisible();
  await card.locator('button').first().click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /startAt=120/);
});

test('an unreachable server switches to the next one', async ({ page }) => {
  await page.route('https://videasy.xyz/**', (route) => route.abort('namenotresolved'));
  await openAntMan(page);
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://viduki.net/1/movie/102899');
});

test('theme choice survives a reload', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Ember' }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ember');
});

/** Replace the browser's speech engine with one that returns a fixed outcome. */
async function fakeSpeech(page: Page, outcome: { text?: string; error?: string }) {
  await page.addInitScript((o) => {
    class FakeRecognition {
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        setTimeout(() => {
          if (o.text) this.onresult?.({ results: [[{ transcript: o.text }]] });
          if (o.error) this.onerror?.({ error: o.error });
          this.onend?.();
        }, 600);
      }
      abort() {
        this.onerror?.({ error: 'aborted' });
      }
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition });
  }, outcome);
}

test('voice search fills the box and runs the search, from any page', async ({ page }) => {
  await fakeSpeech(page, { text: 'Ant-Man.' });
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Search by voice' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Listening' })).toBeVisible();
  await expect(page).toHaveURL(/\/\?q=Ant-Man$/);
  await expect(page.locator('input').first()).toHaveValue('Ant-Man');
  await expect(page.locator('.MuiCard-root', { hasText: 'Ant-Man' })).toBeVisible();
});

test('voice search explains a blocked microphone and stays put', async ({ page }) => {
  await fakeSpeech(page, { error: 'not-allowed' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Search by voice' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Microphone access is blocked' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test('no mic button where speech is not supported', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { SpeechRecognition: undefined, webkitSpeechRecognition: undefined });
  });
  await page.goto('/');
  await expect(page.locator('input').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Search by voice' })).toHaveCount(0);
});

async function fakeRelease(page: Page, tag: string) {
  await page.route('https://api.github.com/repos/example/kinelle/releases/latest', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { tag_name: tag, body: 'Faster search.', html_url: `https://github.com/example/kinelle/releases/tag/${tag}`, assets: [] },
    }));
}

test('a newer release prompts politely, and Later keeps it quiet', async ({ page }) => {
  await fakeRelease(page, 'v9.0.0');
  await page.goto('/');
  const dialog = page.getByRole('dialog', { name: 'A new version of Kinelle is available' });
  await expect(dialog).toContainText('Version 9.0.0 is ready');
  await expect(dialog).toContainText('Faster search.');
  await expect(dialog.getByRole('button', { name: 'Update now' })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByRole('button', { name: 'Later' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Later' }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await page.waitForTimeout(2500);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('no prompt when the release is not newer; Settings can check by hand', async ({ page }) => {
  await fakeRelease(page, 'v1.0.0');
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Check for updates' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'You have the latest version.' })).toHaveText('You have the latest version.');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

async function fakeCinemeta(page: Page, meta: object) {
  await page.route('https://v3-cinemeta.strem.io/meta/**', (route) =>
    route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { meta } }));
}

test('detail screen shows synopsis, cast and a trailer', async ({ page }) => {
  await fakeCinemeta(page, {
    name: 'Ant-Man', description: 'A thief shrinks.', genres: ['Action', 'Sci-Fi'], cast: ['Paul Rudd', 'Michael Douglas'],
    imdbRating: '7.2', runtime: '117 min', releaseInfo: '2015', trailers: [{ source: 'cx3joJnXydc', type: 'Trailer' }],
  });
  await page.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'trailer' }));
  await page.goto('/detail/movie/102899?title=Ant-Man&imdb=tt0478970&tmdb=102899');
  await expect(page.getByRole('heading', { name: 'Ant-Man' })).toBeVisible();
  await expect(page.getByText('A thief shrinks.')).toBeVisible();
  await expect(page.getByText('2015 · 117 min')).toBeVisible();
  await expect(page.getByText('7.2')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Cast' }).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Trailer' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/cx3joJnXydc/);
  await page.getByRole('button', { name: 'Close trailer' }).click();
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('detail screen still plays when no details are available', async ({ page }) => {
  await page.goto('/detail/movie/102899?title=Ant-Man&imdb=tt0478970&tmdb=102899');
  await expect(page.getByText("aren't available right now")).toBeVisible();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page).toHaveURL(/\/watch\/movie\/102899\?title=Ant-Man/);
});

test('splash shows once per session and never blocks clicks', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('splash')).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).click({ timeout: 1000 });
  await expect(page.getByTestId('splash')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('input').first()).toBeVisible();
  await expect(page.getByTestId('splash')).toHaveCount(0);
});

test('avatar choice survives a reload', async ({ page }) => {
  await page.goto('/settings');
  const profile = page.getByRole('region', { name: 'Profile' });
  await profile.getByRole('button', { name: 'White Wings' }).click();
  await page.reload();
  await expect(profile.getByRole('button', { name: 'White Wings' })).toHaveAttribute('aria-pressed', 'true');
});

test('TV episode dial steps through episodes', async ({ page }) => {
  await page.goto('/watch/tv/1396?title=Breaking%20Bad&tmdb=1396&season=1&episode=1');
  await page.locator('button:has([data-testid="PlaylistPlayIcon"]), button[aria-label="Episodes"]').first().click();
  await expect(page.getByRole('button', { name: 'Previous episode' })).toBeDisabled();
  await page.getByRole('button', { name: 'Next episode' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://videasy.xyz/embed/tv/1396/1/2');
  await expect(page.getByLabel('Episode 2')).toBeVisible();
});

test('a nothing-found search says so and offers a way on', async ({ page }) => {
  await page.route('https://imdb.iamidiotareyoutoo.com/**', (route) =>
    route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { ok: true, description: [] } }));
  await page.goto('/?q=zzzz');
  await expect(page.getByText('No matches for')).toBeVisible();
  await expect(page.getByTestId('no-results')).toBeVisible();
});

test('opened titles show under Recently opened even without progress, and My List keeps saves', async ({ page }) => {
  await openAntMan(page);
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'My List' }).click();
  await expect(page.getByRole('button', { name: 'In My List' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('link', { name: 'Watching' }).click();
  const recent = page.getByRole('region', { name: 'Recently opened' });
  await expect(recent).toContainText('Ant-Man');
  await expect(recent).toContainText('just now');
  const list = page.getByRole('region', { name: 'My List' });
  await expect(list).toContainText('Ant-Man');
  await list.getByRole('button', { name: 'Remove Ant-Man' }).click();
  await expect(page.getByRole('region', { name: 'My List' })).toHaveCount(0);
  await recent.getByRole('button').first().click();
  await expect(page).toHaveURL(/\/watch\/movie\/102899\?title=Ant-Man/);
});

test('episode drawer shows real seasons and titles, and moves on after a finale', async ({ page }) => {
  await page.route('https://v3-cinemeta.strem.io/meta/series/**', (route) => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { meta: { name: 'Breaking Bad', videos: [
      { season: 1, episode: 1, name: 'Pilot' }, { season: 1, episode: 2, name: "Cat's in the Bag" },
      { season: 2, episode: 1, name: 'Seven Thirty-Seven' },
    ] } },
  }));
  await page.goto('/watch/tv/1396?title=Breaking%20Bad&tmdb=1396&imdb=tt0903747&season=1&episode=1');
  await page.getByRole('button', { name: 'Episodes' }).click();
  const list = page.getByRole('list', { name: 'Episodes in this season' });
  await expect(list).toContainText('Pilot');
  await list.getByRole('button', { name: /Cat's in the Bag/ }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://videasy.xyz/embed/tv/1396/1/2');
  await page.getByRole('button', { name: 'Episodes' }).click();
  await page.getByRole('button', { name: 'Next episode' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://videasy.xyz/embed/tv/1396/2/1');
  await expect(page.getByRole('combobox')).toContainText('Season 2');
});

test('a resume time from the link stays with its episode; other episodes use saved progress', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('peachifyProgress', JSON.stringify({
    1396: { id: 1396, type: 'tv', title: 'Breaking Bad', progress: { watched: 50, duration: 3000 },
      show_progress: { s1e2: { season: 1, episode: 2, progress: { watched: 300, duration: 3000 } } } },
  })));
  await page.goto('/watch/tv/1396?title=Breaking%20Bad&tmdb=1396&season=1&episode=1&startAt=120');
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://videasy.xyz/embed/tv/1396/1/1?startAt=120');
  await page.getByRole('button', { name: 'Episodes' }).click();
  await page.getByRole('button', { name: 'Next episode' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://videasy.xyz/embed/tv/1396/1/2?startAt=300');
  await page.getByRole('button', { name: 'Next episode' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://videasy.xyz/embed/tv/1396/1/3');
  await expect(page).not.toHaveURL(/startAt/);
});

test('each result opens its own details, even when the title lookup only finds other titles', async ({ page }) => {
  // IMDbOT search down, so results come from Cinemeta; the per-title JustWatch
  // lookup for "Jan Dara" lists only other titles (as the real one did)
  await page.route('https://imdb.iamidiotareyoutoo.com/**', (route) => {
    const url = route.request().url();
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: url.includes('/justwatch?q=Jandara')
        ? { ok: true, description: [] }
        : url.includes('/justwatch')
        ? { ok: true, description: [{ id: 'tm9', type: 'SHOW', title: 'Dara-san of Reiwa', year: 2026, imdbId: 'tt39195667', tmdbId: '312507', photo_url: [poster], url: '' }] }
        : { ok: false },
    });
  });
  await page.route('https://v3-cinemeta.strem.io/**', (route) => {
    const url = route.request().url();
    const json = url.includes('/catalog/movie/')
      ? { metas: [{ imdb_id: 'tt0282628', id: 'tt0282628', type: 'movie', name: 'Jan Dara', releaseInfo: '2001', poster }] }
      : url.includes('/catalog/series/')
        ? { metas: [{ imdb_id: 'tt1795096', id: 'tt1795096', type: 'series', name: 'Behzat Ç: An Ankara Detective Story', releaseInfo: '2010', poster }] }
        : url.includes('/meta/movie/tt0282628')
          ? { meta: { imdb_id: 'tt0282628', id: 'tt0282628', type: 'movie', name: 'Jan Dara', moviedb_id: 37136, poster } }
          : url.includes('/meta/series/tt1795096')
            ? { meta: { imdb_id: 'tt1795096', id: 'tt1795096', type: 'series', name: 'Behzat Ç: An Ankara Detective Story', moviedb_id: 33231, poster } }
            : {};
    return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json });
  });

  await page.goto('/?q=Jandara');
  const janDara = page.locator('.MuiCard-root', { hasText: 'Jan Dara' });
  const behzat = page.locator('.MuiCard-root', { hasText: 'Behzat' });
  await expect(janDara).toContainText('Movie');
  await expect(behzat).toContainText('Series');
  // Give the title lookups time to come back: they must not change the cards
  await page.waitForTimeout(800);
  await expect(janDara).toContainText('Movie');

  await janDara.locator('button').first().click();
  await expect(page).toHaveURL(/\/detail\/movie\/37136\?.*imdb=tt0282628/);
  await expect(page).not.toHaveURL(/312507|tt39195667/);

  await page.goBack();
  await behzat.locator('button').first().click();
  await expect(page).toHaveURL(/\/detail\/tv\/33231\?.*imdb=tt1795096/);
});
