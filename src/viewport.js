// Keeps the game fitted to the part of the screen the browser actually shows, and helps
// phone players get rid of the browser's bars.
//
// - viewSize(): the visible size. Safari's visualViewport tracks its toolbars more closely
//   than innerWidth/innerHeight, and fires its own resize events as they slide in and out.
// - onViewChange(fn): one debounced callback for every way the visible area can change.
// - setupFullscreen(): on iPhone Safari (which has no Fullscreen API for a page) the only
//   way to hide the address bar and tab bar is to scroll the page, so we make the page a
//   little scrollable and ask for one swipe up. Installed to the Home Screen, the game opens
//   with no browser bars at all, so we also point there. Elsewhere (Android, iPad) the first
//   tap asks for real fullscreen.

const vv = window.visualViewport;

export function viewSize() {
  if (vv && vv.width > 0 && vv.height > 0) return { w: Math.round(vv.width), h: Math.round(vv.height) };
  return { w: window.innerWidth, h: window.innerHeight };
}

export function onViewChange(fn) {
  let t = 0;
  const kick = () => { clearTimeout(t); t = setTimeout(fn, 60); };
  window.addEventListener('resize', kick);
  window.addEventListener('orientationchange', kick);
  if (vv) vv.addEventListener('resize', kick);
}

const ua = navigator.userAgent;
export const isIPhone = /iPhone|iPod/.test(ua);
export const isStandalone = navigator.standalone === true ||
  matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
const landscape = () => window.innerWidth > window.innerHeight;

export function setupFullscreen() {
  const root = document.documentElement;
  if (isStandalone) { root.classList.add('app'); return; }

  // Android, iPad and desktop touch screens: real fullscreen on the first tap, then try to hold landscape
  if (!isIPhone) {
    const el = root;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req || !matchMedia('(pointer: coarse)').matches) return;
    const go = () => {
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      try {
        const p = req.call(el, { navigationUI: 'hide' });
        if (p && p.then) p.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
      } catch (e) { /* not allowed here */ }
    };
    addEventListener('pointerup', go, true);
    return;
  }

  // iPhone Safari: swipe up once to hide the bars
  const hint = document.getElementById('fshint');
  if (!hint) return;
  root.classList.add('fs-scroll');
  let state = 'idle', base = 0, fullH = 0, dismissed = false;

  function show() {
    if (dismissed || !landscape()) return;
    state = 'swipe';
    base = window.scrollY;
    root.classList.add('fs-swipe');
    hint.style.display = 'flex';
  }
  function done() {
    state = 'done';
    root.classList.remove('fs-swipe');
    hint.style.display = 'none';
    fullH = viewSize().h;
  }
  window.addEventListener('scroll', () => {
    if (state === 'swipe' && window.scrollY - base > 24) setTimeout(done, 250);
  }, { passive: true });
  hint.querySelector('.skip').addEventListener('click', (e) => { e.preventDefault(); dismissed = true; done(); });

  // the bars came back (a tap at the top edge brings them back in landscape): offer the swipe again
  onViewChange(() => {
    if (!landscape()) { if (state === 'swipe') { root.classList.remove('fs-swipe'); hint.style.display = 'none'; state = 'idle'; } return; }
    const h = viewSize().h;
    if (state === 'idle') show();
    else if (state === 'done' && fullH && h < fullH - 40) show();
    else if (state === 'done') fullH = Math.max(fullH, h);
  });
  show();
}
