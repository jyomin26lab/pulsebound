// One viewpoint for the canvas and the printed layers. Sample it from the game's
// existing frame loop so pointer and scroll handlers never repaint directly.
export function createParallax() {
  const view = { x: 0, y: 0, update };
  let aimX = 0, aimY = 0, scroll = 0, last = 0, active = false;
  const clamp = n => Math.max(-1, Math.min(1, n));
  function aim(event) {
    if (!event.isPrimary) return;
    aimX = clamp(2 * event.clientX / innerWidth - 1);
    aimY = clamp(2 * event.clientY / innerHeight - 1);
  }
  function centre() { aimX = aimY = 0; }
  for (const type of ['pointermove', 'pointerdown']) addEventListener(type, aim, { passive: true });
  addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') centre(); });
  addEventListener('pointercancel', centre);
  document.documentElement.addEventListener('pointerleave', centre);
  addEventListener('blur', centre);
  document.addEventListener('scroll', event => {
    const scroller = event.target === document ? document.scrollingElement : event.target;
    scroll = clamp(scroller.scrollTop / Math.max(innerHeight, 1));
  }, { capture: true, passive: true });
  function update(now, enabled) {
    if (!enabled) {
      if (active) {
        view.x = view.y = 0;
        document.body.style.removeProperty('--look-x');
        document.body.style.removeProperty('--look-y');
        active = false;
      }
      return;
    }
    if (now - last < 32) return;
    const ease = 1 - Math.exp(-Math.min(100, now - last) / 150);
    last = now;
    active = true;
    // A slow idle arc also gives touch and keyboard players a sense of depth.
    view.x += (clamp(.76 * aimX + .30 * Math.sin(now / 2800)) - view.x) * ease;
    view.y += (clamp(.65 * aimY + .26 * scroll + .21 * Math.sin(now / 3700)) - view.y) * ease;
    document.body.style.setProperty('--look-x', view.x.toFixed(3));
    document.body.style.setProperty('--look-y', view.y.toFixed(3));
  }
  return view;
}
