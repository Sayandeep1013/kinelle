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
 * data URL, and the filter scale that decodes it. Each pixel says where to
 * sample the backdrop from:
 * - the rim (`bezel` px wide) pulls inward, strongest at the very edge, so
 *   lines bend around the edge like Apple's lens rim;
 * - `zoom` > 1 also magnifies the whole surface toward its centre (the
 *   selected-tab droplet).
 * R and G hold x and y (128 = none), normalised to the largest offset.
 */
function buildMap(w: number, h: number, r: number, bezel: number, pull: number, zoom: number): { url: string; scale: number } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { url: '', scale: 0 };
  const ox = new Float32Array(w * h);
  const oy = new Float32Array(w * h);
  const bx = w / 2 - r;
  const by = h / 2 - r;
  const mag = 1 - 1 / zoom;
  let max = 0.001;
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
      if (inside < 0) continue;
      let vx = -px * mag;
      let vy = -py * mag;
      if (inside < bezel) {
        // Convex squircle rim: steep at the edge, flat inside
        const m = Math.pow(1 - inside / bezel, 1.6) * pull;
        vx -= nx * m;
        vy -= ny * m;
      }
      const i = y * w + x;
      ox[i] = vx;
      oy[i] = vy;
      max = Math.max(max, Math.abs(vx), Math.abs(vy));
    }
  }
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let i = 0; i < w * h; i++) {
    d[i * 4] = 128 + (ox[i] / max) * 127;
    d[i * 4 + 1] = 128 + (oy[i] / max) * 127;
    d[i * 4 + 2] = 128;
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // a channel at 255 moves scale/2 px
  return { url: canvas.toDataURL('image/png'), scale: max * 2 };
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

/**
 * The rim may pull the backdrop at most this share of its own width. Past
 * ~0.62 (1 / the profile's 1.6 slope) the image folds over itself and shows
 * a mirrored copy, which over text looked broken on the phone.
 */
const FOLD_SAFE = 0.58;

/** How a surface bends and how clear it is */
interface Optics {
  bezel: number;
  pull: number;
  zoom: number;
  blur: number;
  saturate: number;
  bright: number;
}

function opticsFor(el: HTMLElement, w: number, h: number, r: number): Optics {
  const short = Math.min(w, h);
  // Menus, sheets and dialogs carry text over anything: frosted, gentler rim
  if (el.matches('.MuiPopover-paper, .MuiDialog-paper, .MuiDrawer-paper')) {
    return { bezel: 28, pull: 28 * FOLD_SAFE, zoom: 1, blur: 10, saturate: 1.8, bright: 1.05 };
  }
  // The rim is the lens: wide on big panels, a third of a small button
  const bezel = Math.max(10, Math.min(48, short * 0.38, Math.max(r, 18)));
  return {
    bezel,
    pull: bezel * FOLD_SAFE,
    zoom: 1,
    // Apple's glass is mostly clear: the bending carries it, not frost
    // Phones (lite): no blur inside the filter; on a 120 Hz phone it was the
    // costliest part while scrolling (measured on device, see docs/UI.md)
    blur: tier === 'full' ? 1.2 : 0,
    saturate: 1.9,
    bright: 1.08,
  };
}

function filterFor(w: number, h: number, r: number, o: Optics): string {
  const key = `${w}x${h}r${Math.round(r)}b${Math.round(o.bezel)}p${Math.round(o.pull)}z${o.zoom}l${o.blur}`;
  const known = filters.get(key);
  if (known) return known;
  const id = `lg${filters.size}`;
  const map = buildMap(w, h, r, o.bezel, o.pull, o.zoom);
  const f = document.createElementNS(SVG_NS, 'filter');
  f.setAttribute('id', id);
  f.setAttribute('x', '0');
  f.setAttribute('y', '0');
  f.setAttribute('width', String(w));
  f.setAttribute('height', String(h));
  f.setAttribute('filterUnits', 'userSpaceOnUse');
  f.setAttribute('primitiveUnits', 'userSpaceOnUse');
  f.setAttribute('color-interpolation-filters', 'sRGB');
  const soft = o.blur > 0 ? `<feGaussianBlur in="SourceGraphic" stdDeviation="${o.blur}" edgeMode="duplicate" result="soft"/>` : '';
  f.innerHTML =
    soft +
    `<feImage href="${map.url}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>` +
    `<feDisplacementMap in="${o.blur > 0 ? 'soft' : 'SourceGraphic'}" in2="map" scale="${map.scale.toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="bent"/>` +
    `<feColorMatrix in="bent" type="saturate" values="${o.saturate}" result="vivid"/>` +
    // a touch brighter, as light gathers in the glass
    `<feComponentTransfer in="vivid"><feFuncR type="linear" slope="${o.bright}"/><feFuncG type="linear" slope="${o.bright}"/><feFuncB type="linear" slope="${o.bright}"/></feComponentTransfer>`;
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
  const value = `url(#${filterFor(w, h, r, opticsFor(el, w, h, r))})`;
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
