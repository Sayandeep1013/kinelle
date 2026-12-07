import { beforeEach, describe, expect, it } from 'vitest';
import { CARD_ATTR, findCard, forgetCard, recallCard, rememberCard, spotOf } from '../../src/lib/cardFocus';

// No DOM in these tests: just enough of one for the card lookups
const store = new Map<string, string>();
Object.assign(globalThis, {
  sessionStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    clear: () => store.clear(),
  },
});

type Fake = HTMLElement & { button: object };
let cards: Fake[] = [];
const root = { querySelectorAll: () => cards } as unknown as ParentNode;
function card(title: string): Fake {
  const button = { focus() {} };
  const el = { getAttribute: (a: string) => (a === CARD_ATTR ? title : null), querySelector: () => button, button } as unknown as Fake;
  cards.push(el);
  return el;
}

describe('card focus after Back', () => {
  beforeEach(() => {
    cards = [];
    store.clear();
  });

  it('tells apart two cards of the same title (one title in two rails)', () => {
    const first = card('Interstellar');
    card('Dune');
    const second = card('Interstellar');
    expect(spotOf(first, root)).toEqual({ title: 'Interstellar', nth: 0 });
    expect(spotOf(second, root)).toEqual({ title: 'Interstellar', nth: 1 });
    expect(findCard({ title: 'Interstellar', nth: 1 }, root)).toBe(second.button);
  });

  it('remembers one card per page until it has been used', () => {
    rememberCard('/?q=dune', { title: 'Dune', nth: 1 });
    rememberCard('/', { title: 'Heat', nth: 0 });
    expect(recallCard('/?q=dune')).toEqual({ title: 'Dune', nth: 1 });
    forgetCard('/?q=dune');
    expect(recallCard('/?q=dune')).toBeNull();
    expect(recallCard('/')).toEqual({ title: 'Heat', nth: 0 });
  });

  it('finds nothing when the card is gone', () => {
    card('Dune');
    expect(findCard({ title: 'Dune', nth: 3 }, root)).toBeNull();
    expect(findCard({ title: 'Heat', nth: 0 }, root)).toBeNull();
  });
});
