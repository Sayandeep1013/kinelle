/**
 * Liquid Glass refraction for the web (Chromium only: Android WebView,
 * WebView2, Chrome, Edge).
 *
 * Every glass surface gets an SVG filter as its backdrop-filter. The filter
 * blurs what is behind, then bends it with a displacement map shaped like the
 * element: flat in the middle, curving at the rim, so the backdrop is pulled
 * inward at the edges the way Apple's lens edges do. Maps are built once per
 * size and shape (in pixels, so capsules keep an even rim) and cached.
 *
 * Approach after kube.io's "Liquid Glass in the Browser" and rdev's
 * liquid-glass-react (MIT); the code here is our own.
 *
 * Where the SVG backdrop filter isn't supported (WebKit, Firefox) nothing is
 * attached and the CSS blur in styles/liquid.css stays in charge.
 */
import type { GlassTier } from './glass';

/** Surfaces that get refraction. Glass inside glass is skipped (no glass on glass). */
const SELECTOR = '.liquid, .glass, .MuiPopover-paper, .MuiDialog-paper, .MuiDrawer-paper';
const SVG_NS = 'http://www.w3.org/2000/svg';
/** Above this area the map costs more than the effect is worth */
const MAX_AREA = 1400 * 1000;

let svg: SVGSVGElement | null = null;
let tier: GlassTier = 'full';
let started = false;
const filters = new Map<string, string>();
const pending = new Set<HTMLElement>();
let frame = 0;

const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((entries) => entries.forEach((e) => queue(e.target as HTMLElement))) : null;

/** SVG filters as backdrop-filter render in Chromium only */
export function refractionSupported(): boolean {
  if (typeof navigator === 'undefined' || typeof CSS === 'undefined') return false;
  const ua = navigator.userAgent;
  const chromium = /Chrome\/|Chromium\/|Edg\//.test(ua) && !/Firefox\//.test(ua);
  return chromium && CSS.supports('backdrop-filter', 'url(#x)');
}

/**
 * The displacement map for a w×h rounded rect of corner radius r, as a PNG
 * data URL. R and G hold the x and y pull (128 = none); the pull points
 * inward, strongest at the very edge, fading to nothing `bezel` px in.
 */
function buildMap(w: number, h: number, r: number, bezel: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const bx = w / 2 - r;
  const by = h / 2 - r;
  for (let y = 0; y < h; y++) {
    const py = y + 0.5 - h / 2;
    const ay = Math.abs(py) - by;
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const ax = Math.abs(px) - bx;
      // Signed distance to the rounded rect (negative inside) and its outward normal
      let dist: number;
      let nx: number;
      let ny: number;
      if (ax > 0 && ay > 0) {
        const len = Math.hypot(ax, ay) || 1;
        dist = len - r;
        nx = (ax / len) * Math.sign(px);
        ny = (ay / len) * Math.sign(py);
      } else if (ax > ay) {
        dist = ax - r;
        nx = Math.sign(px);
        ny = 0;
      } else {
        dist = ay - r;
        nx = 0;
        ny = Math.sign(py);
      }
      const inside = -dist;
      const i = (y * w + x) * 4;
      let vx = 0;
      let vy = 0;
      if (inside >= 0 && inside < bezel) {
        // Convex squircle rim: steep at the edge, flat inside
        const t = inside / bezel;
        const m = Math.pow(1 - t, 1.6);
        vx = -nx * m;
        vy = -ny * m;
      }
      d[i] = 128 + vx * 127;
      d[i + 1] = 128 + vy * 127;
      d[i + 2] = 128;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function ensureSvg(): SVGSVGElement {
  if (svg && svg.isConnected) return svg;
  svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.style.pointerEvents = 'none';
  document.body.appendChild(svg);
  return svg;
}

function filterFor(w: number, h: number, r: number): string {
  // The rim is the lens: wide on big panels, a third of a small button
  const bezel = Math.max(8, Math.min(44, Math.min(w, h) * 0.36, Math.max(r, 16)));
  const blur = tier === 'full' ? 2.5 : 2;
  const pull = Math.round(bezel * (tier === 'full' ? 1.5 : 1.2));
  const key = `${w}x${h}r${Math.round(r)}b${Math.round(bezel)}${tier}`;
  const known = filters.get(key);
  if (known) return known;
  const id = `lg${filters.size}`;
  const f = document.createElementNS(SVG_NS, 'filter');
  f.setAttribute('id', id);
  f.setAttribute('x', '0');
  f.setAttribute('y', '0');
  f.setAttribute('width', String(w));
  f.setAttribute('height', String(h));
  f.setAttribute('filterUnits', 'userSpaceOnUse');
  f.setAttribute('primitiveUnits', 'userSpaceOnUse');
  f.setAttribute('color-interpolation-filters', 'sRGB');
  f.innerHTML =
    `<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" edgeMode="duplicate" result="soft"/>` +
    `<feImage href="${buildMap(w, h, r, bezel)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>` +
    // scale: a channel at 255 moves scale/2 px, so this pulls up to `pull` px
    `<feDisplacementMap in="soft" in2="map" scale="${pull * 2}" xChannelSelector="R" yChannelSelector="G" result="bent"/>` +
    `<feColorMatrix in="bent" type="saturate" values="1.8"/>`;
  ensureSvg().appendChild(f);
  filters.set(key, id);
  return id;
}

function apply(el: HTMLElement) {
  if (!el.isConnected) return;
  const w = Math.round(el.offsetWidth);
  const h = Math.round(el.offsetHeight);
  const nested = el.parentElement?.closest(SELECTOR);
  if (tier === 'solid' || nested || w < 12 || h < 12 || w * h > MAX_AREA) {
    el.style.removeProperty('backdrop-filter');
    el.style.removeProperty('-webkit-backdrop-filter');
    return;
  }
  const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
  const value = `url(#${filterFor(w, h, r)})`;
  el.style.setProperty('backdrop-filter', value);
  el.style.setProperty('-webkit-backdrop-filter', value);
}

function queue(el: HTMLElement) {
  pending.add(el);
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const list = [...pending];
    pending.clear();
    list.forEach(apply);
  });
}

function watch(el: HTMLElement) {
  resize?.observe(el);
  queue(el);
}

function scan(root: ParentNode) {
  if (root instanceof HTMLElement && root.matches(SELECTOR)) watch(root);
  root.querySelectorAll?.<HTMLElement>(SELECTOR).forEach(watch);
}

/** Start refraction for every glass surface, now and as they appear. Safe to call again with a new tier. */
export function startLiquidGlass(nextTier: GlassTier): void {
  tier = nextTier;
  if (!refractionSupported() || !resize) return;
  if (!started) {
    started = true;
    new MutationObserver((records) => {
      for (const rec of records) {
        rec.addedNodes.forEach((n) => n instanceof HTMLElement && scan(n));
        rec.removedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          if (n.matches(SELECTOR)) resize.unobserve(n);
          n.querySelectorAll?.<HTMLElement>(SELECTOR).forEach((c) => resize.unobserve(c));
        });
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
  document.documentElement.dataset.refraction = tier === 'solid' ? 'off' : 'on';
  scan(document.body);
}
