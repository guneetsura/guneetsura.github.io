/**
 * Reference-counted page scroll lock shared by overlays (command palette,
 * contact dialog). Counting means one overlay closing can't unlock the page
 * while another is still open, and every lock is always released.
 * Locks both <html> and <body>: iOS Safari ignores overflow on body alone.
 */
let locks = 0;

export function lockScroll(): () => void {
  locks += 1;
  if (locks === 1) {
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
  };
}
