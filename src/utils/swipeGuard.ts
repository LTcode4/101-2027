const TAPPABLE =
  'button, a, input, textarea, select, label, [role="button"], [data-tap], #__vconsole';
const SCROLL_OFFSET = 120;

const keepOffTop = () => {
  if (Math.abs(window.scrollY - SCROLL_OFFSET) > 1) window.scrollTo(0, SCROLL_OFFSET);
};

export function installSwipeGuard() {
  const opts = { passive: false } as const;
  document.addEventListener(
    'touchstart',
    (e) => {
      if (!e.cancelable || !(e.target instanceof Element)) return;
      if (!e.target.closest(TAPPABLE)) e.preventDefault();
    },
    opts,
  );
  document.addEventListener(
    'touchmove',
    (e) => {
      if (!e.cancelable) return;
      if (e.target instanceof Element && e.target.closest('#__vconsole')) return;
      e.preventDefault();
    },
    opts,
  );
  window.addEventListener('scroll', keepOffTop, { passive: true });
  window.addEventListener('resize', keepOffTop);
  window.addEventListener('load', keepOffTop);
  requestAnimationFrame(keepOffTop);
}
