/**
 * Reference-counted page scroll lock shared by overlays (command palette,
 * contact dialog). Counting means one overlay closing can't unlock the page
 * while another is still open, and every lock is always released.
 * Locks both <html> and <body>: iOS Safari ignores overflow on body alone.
 * Where the page has a classic scrollbar, its space stays reserved so content
 * doesn't jump sideways when an overlay opens or closes.
 */
let locks = 0;

export function lockScroll(): () => void {
  locks += 1;
  if (locks === 1) {
    const root = document.documentElement;
    if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = 'stable';
    root.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) {
      document.documentElement.style.overflow = '';
      document.documentElement.style.scrollbarGutter = '';
      document.body.style.overflow = '';
    }
  };
}
