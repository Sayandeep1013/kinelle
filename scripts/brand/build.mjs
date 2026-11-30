// Kinelle's brand assets for the Liquid Glass look (modern branch).
//   node scripts/brand/build.mjs
// Needs Playwright's Chromium (npx playwright install chromium) to rasterise.
// Outputs: public/favicon.svg, public/icons.svg, site/icon.svg, Android
// launcher icons, adaptive foreground, splash screens and the TV banner,
// and src-tauri/icons/app-icon-1024.png for `npx tauri icon`.
//
// The mark is the original pixel icon redrawn: a crescent in the Midnight red
// cradling a soft play shape, with a gold spark, on a dark glass squircle.
// It matches src/components/BrandMark.tsx (which follows the era colours).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = (p, data) => {
  const f = join(ROOT, p);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, data);
};

const RED = '#FF1E3C';
const RED_DEEP = '#A3101F';
const BG = '#060609';

/** The crescent, play and spark, in a 64×64 box */
const art = (id) => `
  <defs>
    <linearGradient id="${id}c" x1="0.2" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="${RED}"/><stop offset="1" stop-color="${RED_DEEP}"/></linearGradient>
    <mask id="${id}m"><rect width="64" height="64" fill="#fff"/><circle cx="39" cy="27" r="17.5" fill="#000"/></mask>
  </defs>
  <circle cx="30" cy="33" r="20" fill="url(#${id}c)" mask="url(#${id}m)"/>
  <path d="M31 25.6c0-1.6 1.7-2.5 3-1.7l10.6 6.6c1.3.8 1.3 2.6 0 3.4L34 40.5c-1.3.8-3-.1-3-1.7Z" fill="#fff"/>
  <path d="M49.5 9.5c.5 3 1.5 4 4.5 4.5-3 .5-4 1.5-4.5 4.5-.5-3-1.5-4-4.5-4.5 3-.5 4-1.5 4.5-4.5Z" fill="#FFD97A"/>`;

/** Dark glass tile behind the art: a squircle, or a circle for round icons */
const tile = (id, round) => `
  <defs><linearGradient id="${id}bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26262f"/><stop offset="1" stop-color="#0c0c10"/></linearGradient>
  <linearGradient id="${id}rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient></defs>
  ${round
    ? `<circle cx="32" cy="32" r="32" fill="url(#${id}bg)"/><circle cx="32" cy="32" r="31.3" fill="none" stroke="url(#${id}rim)" stroke-width="1.4"/>`
    : `<path d="M32 0C55 0 64 9 64 32S55 64 32 64 0 55 0 32 9 0 32 0Z" fill="url(#${id}bg)"/><path d="M32 .7C54.4.7 63.3 9.6 63.3 32S54.4 63.3 32 63.3.7 54.4.7 32 9.6.7 32 .7Z" fill="none" stroke="url(#${id}rim)" stroke-width="1.4"/>`}`;

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/** The app icon: art on its squircle */
const icon = (round = false) => svg(64, 64, tile('t', round) + art('a'));
/** Adaptive foreground: art only, inside the 66/108 safe zone */
const foreground = () => svg(108, 108, `<g transform="translate(21 21) scale(1.03)">${art('f')}</g>`);
/** Splash: the icon in the middle of the dark screen */
const splash = (w, h) => {
  const s = Math.round(Math.min(w, h) * 0.26);
  return svg(w, h, `<rect width="${w}" height="${h}" fill="${BG}"/><radialGradient id="g"><stop offset="0" stop-color="${RED}" stop-opacity=".22"/><stop offset="1" stop-color="${RED}" stop-opacity="0"/></radialGradient><circle cx="${w / 2}" cy="${h / 2}" r="${s * 1.3}" fill="url(#g)"/><g transform="translate(${(w - s) / 2} ${(h - s) / 2}) scale(${s / 64})">${tile('s', false)}${art('sa')}</g>`);
};
/** Android TV banner, 320×180 */
const banner = () =>
  svg(320, 180, `<rect width="320" height="180" fill="${BG}"/><radialGradient id="g" cx=".25" cy=".5" r=".6"><stop offset="0" stop-color="${RED}" stop-opacity=".25"/><stop offset="1" stop-color="${RED}" stop-opacity="0"/></radialGradient><rect width="320" height="180" fill="url(#g)"/><g transform="translate(28 46) scale(1.375)">${tile('b', false)}${art('ba')}</g><text x="134" y="104" font-family="Inter, Segoe UI, Arial, sans-serif" font-weight="700" font-size="40" letter-spacing="-1.4" fill="#F5F5F7">Kinelle</text>`);

// ---------- SVG outputs ----------
out('public/favicon.svg', icon());
out('public/icons.svg', icon());
out('site/icon.svg', svg(64, 64, art('i')));

// ---------- Raster outputs ----------
const browser = await chromium.launch();
const page = await browser.newPage();
async function png(markup, w, h, file, transparent = true) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0;background:transparent">${markup.replace('<svg ', `<svg style="display:block" `).replace(/width="[\d.]+" height="[\d.]+"/, `width="${w}" height="${h}"`)}</body></html>`);
  out(file, await page.screenshot({ omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } }));
}

const RES = 'android/app/src/main/res';
const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(dens)) {
  await png(icon(), 48 * k, 48 * k, `${RES}/mipmap-${d}/ic_launcher.png`);
  await png(icon(true), 48 * k, 48 * k, `${RES}/mipmap-${d}/ic_launcher_round.png`);
  await png(foreground(), 108 * k, 108 * k, `${RES}/mipmap-${d}/ic_launcher_foreground.png`);
}
const splashes = {
  drawable: [480, 320],
  'drawable-land-mdpi': [480, 320], 'drawable-land-hdpi': [800, 480], 'drawable-land-xhdpi': [1280, 720], 'drawable-land-xxhdpi': [1600, 960], 'drawable-land-xxxhdpi': [1920, 1280],
  'drawable-port-mdpi': [320, 480], 'drawable-port-hdpi': [480, 800], 'drawable-port-xhdpi': [720, 1280], 'drawable-port-xxhdpi': [960, 1600], 'drawable-port-xxxhdpi': [1280, 1920],
};
for (const [dir, [w, h]] of Object.entries(splashes)) {
  const markup = splash(w, h);
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0">${markup.replace('<svg ', '<svg style="display:block" ')}</body></html>`);
  out(`${RES}/${dir}/splash.png`, await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h } }));
}
await page.setViewportSize({ width: 320, height: 180 });
await page.setContent(`<html><body style="margin:0">${banner().replace('<svg ', '<svg style="display:block" ')}</body></html>`);
out(`${RES}/drawable-xhdpi/banner.png`, await page.screenshot({ clip: { x: 0, y: 0, width: 320, height: 180 } }));

// Source for `npx tauri icon src-tauri/icons/app-icon-1024.png` (all desktop sizes, .ico, .icns)
await png(icon(), 1024, 1024, 'src-tauri/icons/app-icon-1024.png');
await browser.close();
console.log('brand assets written');
