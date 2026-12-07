/**
 * TV remote: after Back, the highlight goes back to the card that was opened.
 *
 * Opening a card records which one it was for the page it was on (its title,
 * and which of the cards with that title, since one title can sit in two
 * rails). When that page shows again, the same card takes focus once it has
 * loaded, instead of focus starting over at the top of the page.
 */

const KEY = 'kinelle_card_focus';
/** Attribute on every poster card: its title */
export const CARD_ATTR = 'data-card-title';

export interface CardSpot {
  title: string;
  /** Which of the cards with this title, in page order */
  nth: number;
}

function readAll(): Record<string, CardSpot> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export function rememberCard(page: string, spot: CardSpot): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...readAll(), [page]: spot }));
  } catch {
    // storage off: focus just starts from the top
  }
}

export function recallCard(page: string): CardSpot | null {
  const spot = readAll()[page];
  return spot && typeof spot.title === 'string' && Number.isInteger(spot.nth) ? spot : null;
}

export function forgetCard(page: string): void {
  const all = readAll();
  if (!(page in all)) return;
  delete all[page];
  try {
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // nothing to do
  }
}

function cardsTitled(root: ParentNode, title: string): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(`[${CARD_ATTR}]`)).filter((el) => el.getAttribute(CARD_ATTR) === title);
}

/** Where a card element is among the cards with its title. */
export function spotOf(card: HTMLElement, root: ParentNode = document): CardSpot | null {
  const title = card.getAttribute(CARD_ATTR);
  if (title === null) return null;
  return { title, nth: Math.max(0, cardsTitled(root, title).indexOf(card)) };
}

/** The focusable part of the recorded card, once it is on the page. */
export function findCard(spot: CardSpot, root: ParentNode = document): HTMLElement | null {
  const card = cardsTitled(root, spot.title)[spot.nth];
  return card?.querySelector<HTMLElement>('.MuiCardActionArea-root, button') ?? null;
}
