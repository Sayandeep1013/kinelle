import { lazy, createElement, type ComponentType } from 'react';
import { flushSync } from 'react-dom';

/**
 * Page changes as View Transitions (Chromium 111+: Android WebView, WebView2,
 * Chrome, Edge). Elsewhere, or with reduced motion, the change just happens.
 */
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Doc = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };

let running = false;

export function withViewTransition(update: () => void): void {
  const doc = document as Doc;
  // A second tap mid-transition would queue a visible jump; just apply it
  if (!doc.startViewTransition || reduced() || running || document.hidden) {
    update();
    return;
  }
  running = true;
  try {
    const t = doc.startViewTransition(() => flushSync(update));
    t.finished.finally(() => {
      running = false;
      clearShared();
    });
  } catch {
    running = false;
    update();
  }
}

/**
 * Mark the element that should fly to the next page (a tapped poster).
 * Only one element may carry a name at a time, so the old one is cleared.
 */
let shared: HTMLElement | null = null;

export function markShared(el: HTMLElement | null, name = 'poster'): void {
  clearShared();
  if (!el) return;
  el.style.setProperty('view-transition-name', name);
  shared = el;
}

export function clearShared(): void {
  shared?.style.removeProperty('view-transition-name');
  shared = null;
}

/** Lazy page that can be fetched ahead of time, so opening it never shows a spinner. */

export function lazyPage<P extends object>(factory: () => Promise<{ default: ComponentType<P> }>) {
  let loaded: ComponentType<P> | null = null;
  const load = () =>
    factory().then((m) => {
      loaded = m.default;
      return m;
    });
  const Lazy = lazy(load);
  const Page = (props: P) => createElement(loaded ?? (Lazy as unknown as ComponentType<P>), props);
  Page.preload = load;
  return Page;
}
