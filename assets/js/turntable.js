/* Hero: pre-rendered 3D turntable of a spine CT (volume rendering computed offline from the supplementary
   video). Left of the divider: ground truth. Right: VOLT's reconstruction. Drag the image to rotate, drag
   the handle to compare. Plain 2D canvas drawing, so it works everywhere, including from disk. */
(function () {
  'use strict';
  const VOLT = (window.VOLT = window.VOLT || {});
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FRAMES = 40, COLS = 8;
  const SRC = { volt: 'assets/img/turntable-volt.webp', gt: 'assets/img/turntable-gt.webp' };

  function init() {
    const vp = document.getElementById('turntable'), cv = document.getElementById('tt-canvas');
    if (!vp || !cv) return;
    const ctx = cv.getContext('2d');
    const handle = document.getElementById('tt-handle');
    const labL = vp.querySelector('.tag-l'), labR = vp.querySelector('.tag-r');
    const st = { a: 0, split: 0.5, drag: null, lastX: 0, lastInteract: -1e9, visible: true, raf: 0, prev: 0, img: {}, fw: 0, fh: 0, W: 0, H: 0 };

    function load(name) {
      return new Promise((res) => {
        const im = new Image(); im.decoding = 'async';
        im.onload = () => { st.img[name] = im; st.fw = im.naturalWidth / COLS; st.fh = im.naturalHeight / Math.ceil(FRAMES / COLS); res(); };
        im.onerror = () => res();
        im.src = SRC[name];
      });
    }
    function size() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      st.W = r.width; st.H = r.height;
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingQuality = 'high';
    }
    function frameRect() {
      // fit the frame inside the canvas with a little breathing room
      const s = Math.min(st.W * 0.94 / st.fw, st.H * 0.9 / st.fh);
      const w = st.fw * s, h = st.fh * s;
      return { x: (st.W - w) / 2, y: (st.H - h) / 2 + st.H * 0.02, w, h };
    }
    function drawFrame(im, i, alpha, R) {
      const c = i % COLS, r = Math.floor(i / COLS);
      ctx.globalAlpha = alpha;
      ctx.drawImage(im, c * st.fw, r * st.fh, st.fw, st.fh, R.x, R.y, R.w, R.h);
    }
    function drawSource(name, R) {
      const im = st.img[name]; if (!im) return false;
      const a = ((st.a % FRAMES) + FRAMES) % FRAMES, i = Math.floor(a), t = a - i;
      drawFrame(im, i, 1, R);
      if (t > 0.02) drawFrame(im, (i + 1) % FRAMES, t, R);
      ctx.globalAlpha = 1;
      return true;
    }
    function draw() {
      ctx.clearRect(0, 0, st.W, st.H);
      if (!st.fw) return;
      const R = frameRect(), sx = st.split * st.W;
      const haveGT = !!st.img.gt;
      if (haveGT) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, sx, st.H); ctx.clip(); drawSource('gt', R); ctx.restore();
        ctx.save(); ctx.beginPath(); ctx.rect(sx, 0, st.W - sx, st.H); ctx.clip(); drawSource('volt', R); ctx.restore();
      } else {
        drawSource('volt', R);
      }
      labL.style.opacity = haveGT && st.split > 0.12 ? '1' : '0';
      labR.style.opacity = st.split < 0.88 || !haveGT ? '1' : '0';
    }
    function setSplit(p) {
      st.split = Math.max(0, Math.min(1, p));
      vp.style.setProperty('--pos', (st.split * 100).toFixed(2) + '%');
      handle.setAttribute('aria-valuenow', String(Math.round(st.split * 100)));
      draw();
    }
    function loop(t) {
      st.raf = 0;
      if (!st.visible || document.hidden) return;
      const dt = Math.min(0.05, (t - (st.prev || t)) / 1000); st.prev = t;
      if (!st.drag && !reduceMotion && t - st.lastInteract > 2200) st.a += dt * 2.6;   // ~15 s per turn
      draw();
      st.raf = requestAnimationFrame(loop);
    }
    function kick() { if (!st.raf && st.visible) { st.prev = 0; st.raf = requestAnimationFrame(loop); } }

    // pointer: the handle moves the divider, anywhere else rotates
    vp.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      const onHandle = handle.contains(e.target);
      if (e.target.closest('button') && !onHandle) return;
      st.drag = onHandle ? 'split' : 'rotate'; st.lastX = e.clientX; vp.classList.add('dragging');
      try { vp.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      st.lastInteract = performance.now();
      if (onHandle) e.preventDefault();
    });
    vp.addEventListener('pointermove', (e) => {
      if (!st.drag) return;
      const r = vp.getBoundingClientRect();
      if (st.drag === 'split') setSplit((e.clientX - r.left) / r.width);
      else { st.a -= (e.clientX - st.lastX) / r.width * FRAMES * 0.9; st.lastX = e.clientX; draw(); }
      st.lastInteract = performance.now();
    });
    const end = () => { st.drag = null; vp.classList.remove('dragging'); st.lastInteract = performance.now(); };
    vp.addEventListener('pointerup', end); vp.addEventListener('pointercancel', end);
    handle.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.1 : 0.03;
      if (e.key === 'ArrowLeft') { setSplit(st.split - step); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { setSplit(st.split + step); e.preventDefault(); }
    });
    cv.tabIndex = 0;
    cv.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { st.a -= 1; st.lastInteract = performance.now(); draw(); e.preventDefault(); }
      if (e.key === 'ArrowRight') { st.a += 1; st.lastInteract = performance.now(); draw(); e.preventDefault(); }
    });

    size(); setSplit(0.5);
    window.addEventListener('resize', () => { size(); draw(); });
    load('volt').then(() => {
      vp.classList.add('ready'); size(); draw(); kick();
      return load('gt');
    }).then(() => { draw(); });
    if (VOLT.watchVisible) VOLT.watchVisible(vp, (v) => { st.visible = v; if (v) kick(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    VOLT.turntable = st;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
