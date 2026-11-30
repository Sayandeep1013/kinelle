import { useEffect, useState } from 'react';
import BrandMark from './BrandMark';

const DURATION_MS = 1260;
const SEEN_KEY = 'kinelle_splash_seen';

function shouldShow(): boolean {
  try {
    if (window.location.pathname.startsWith('/watch/')) return false;
    return sessionStorage.getItem(SEEN_KEY) === null;
  } catch {
    return false;
  }
}

/**
 * Launch moment, once per session: the mark materialises out of a soft
 * accent glow and the screen lifts away. Just over a second, and it never
 * blocks input (pointer-events: none), so the app is usable underneath.
 */
export default function Splash() {
  const [visible, setVisible] = useState(shouldShow);

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      // shown again next time
    }
    const timer = setTimeout(() => setVisible(false), DURATION_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;
  return (
    <div className="splash" aria-hidden="true" data-testid="splash">
      <div className="splash-glow" />
      <div className="splash-inner">
        <BrandMark size={84} />
        <div className="splash-word">Kinelle</div>
      </div>
    </div>
  );
}
