import { useEffect } from 'react';
import { CARD_ATTR, findCard, forgetCard, recallCard, rememberCard, spotOf } from '../lib/cardFocus';

/** How long a page may take to show the card again (search results load over the network) */
const WAIT_MS = 8000;

/**
 * TV only: remembers the card opened on this page, and when the page shows
 * again puts the remote's highlight back on it (see lib/cardFocus).
 * `page` is the path and query, so each search keeps its own card.
 */
export function useCardFocusRestore(enabled: boolean, page: string): void {
  // Record the card that is opened (click, Enter or D-pad centre). On the
  // window, so it runs before the TV key handlers on the document stop the event
  useEffect(() => {
    if (!enabled) return;
    const onOpen = (e: Event) => {
      const card = (e.target as Element | null)?.closest?.(`[${CARD_ATTR}]`);
      if (!(card instanceof HTMLElement)) return;
      // The remove button on a card isn't opening it
      if ((e.target as Element).closest('[data-card-remove]')) return;
      const spot = spotOf(card);
      if (spot) rememberCard(page, spot);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') onOpen(e);
    };
    window.addEventListener('click', onOpen, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('click', onOpen, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [enabled, page]);

  // Coming back: focus that card once it is there, unless the viewer has moved on
  useEffect(() => {
    if (!enabled) return;
    const spot = recallCard(page);
    if (!spot) return;
    const started = Date.now();
    const id = setInterval(() => {
      const active = document.activeElement;
      // Nothing chosen yet: focus is on the page itself, not on a control
      const untouched = !active || !active.matches('button, a[href], input, textarea, select, [role="button"], [role="tab"]');
      if (!untouched || Date.now() - started > WAIT_MS) {
        clearInterval(id);
        return;
      }
      const target = findCard(spot);
      if (!target) return;
      clearInterval(id);
      target.focus();
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      forgetCard(page);
    }, 150);
    return () => clearInterval(id);
  }, [enabled, page]);
}
