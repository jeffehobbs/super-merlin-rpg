/* ============================================================
   Touch controls — D-pad + A/B buttons for phones and tablets.
   Feeds Game.setVirtualKey so menus and movement behave exactly
   like the keyboard.
   ============================================================ */
(() => {
  const press = (name, down) => window.Game.setVirtualKey(name, down);

  // reveal the pad as soon as the device shows it has touch
  const showPad = () => document.body.classList.add('touch');
  if (window.matchMedia('(pointer: coarse)').matches || /[?&]touch\b/.test(location.search)) showPad();
  window.addEventListener('touchstart', showPad, { once: true, passive: true });

  // no pinch/double-tap zoom or long-press menus while playing
  ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu'].forEach((t) =>
    document.addEventListener(t, (e) => e.preventDefault()));

  /* ---- D-pad: one surface, direction follows the finger as it slides ---- */
  const dpad = document.getElementById('dpad');
  const DIRS = ['up', 'down', 'left', 'right'];
  let held = new Set();
  let activeId = null;

  function setDirs(next) {
    DIRS.forEach((d) => {
      const on = next.has(d);
      if (on !== held.has(d)) press(d, on);
      dpad.querySelector('.' + d).classList.toggle('on', on);
    });
    held = next;
  }

  function dirsAt(e) {
    const r = dpad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const dead = r.width * 0.12;
    const next = new Set();
    if (Math.hypot(dx, dy) < dead) return next;
    // 8-way, biased toward straight lines: a diagonal needs a clearly off-axis thumb
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax > ay * 0.6) next.add(dx < 0 ? 'left' : 'right');
    if (ay > ax * 0.6) next.add(dy < 0 ? 'up' : 'down');
    return next;
  }

  dpad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    activeId = e.pointerId;
    dpad.setPointerCapture(e.pointerId);
    setDirs(dirsAt(e));
  });
  dpad.addEventListener('pointermove', (e) => {
    if (e.pointerId === activeId) setDirs(dirsAt(e));
  });
  const release = (e) => {
    if (e.pointerId !== activeId) return;
    activeId = null;
    setDirs(new Set());
  };
  dpad.addEventListener('pointerup', release);
  dpad.addEventListener('pointercancel', release);
  dpad.addEventListener('lostpointercapture', release);

  /* ---- A / B / mute buttons ---- */
  document.querySelectorAll('#pad [data-key]').forEach((btn) => {
    const key = btn.dataset.key;
    const down = (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      btn.classList.add('on');
      if (navigator.vibrate) navigator.vibrate(8);
      press(key, true);
      if (key === 'mute') btn.classList.toggle('muted', !!window.Game.state.muted);
    };
    const up = () => {
      if (!btn.classList.contains('on')) return;
      btn.classList.remove('on');
      press(key, false);
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
  });

  // drop everything if the page is backgrounded mid-press
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      setDirs(new Set());
      document.querySelectorAll('#pad .on').forEach((b) => b.classList.remove('on'));
      ['confirm', 'cancel', 'mute'].forEach((k) => press(k, false));
    }
  });
})();
