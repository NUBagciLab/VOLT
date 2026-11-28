/* VOLT project page — reconstruction slice viewer (one 4-panel video, composited on a canvas) */
(function () {
  'use strict';
  const VOLT = (window.VOLT = window.VOLT || {});
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // per-scan layout of the 4-panel videos: GT | VOLT | MedVAE | MedITok, with sub-pixel alignment offsets
  const SCANS = {
    abdomen: { slices: 46, fps: 8, w: 2454, h: 572, off: [[0, 0], [-0.4, 0], [0.7, 0.6], [0.7, -1.7]] },
    brain: { slices: 80, fps: 12, w: 2450, h: 562, off: [[0, 0], [1.8, 0.1], [3.1, 0.2], [-3.0, 0.8]] },
    spine: { slices: 356, fps: 30, w: 2456, h: 568, off: [[0, 0], [0.4, 0], [0.9, 2.4], [-0.2, 2.1]] }
  };
  const PANEL = { volt: 1, medvae: 2, meditok: 3 };
  const LABEL = { volt: 'VOLT', medvae: 'MedVAE', meditok: 'MedITok' };

  function init() {
    const root = document.getElementById('slice-viewer'); if (!root) return;
    const screen = document.getElementById('slice-screen'), cv = document.getElementById('slice-canvas');
    const ctx = cv.getContext('2d');
    const video = document.getElementById('slice-video');
    const range = document.getElementById('slice-range'), count = document.getElementById('slice-count');
    const playBtn = document.getElementById('slice-play'), tagR = document.getElementById('slice-tag-r');
    // keep the source video in layout (some mobile browsers pause hidden autoplay videos)
    video.hidden = false;
    Object.assign(video.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', opacity: '0', pointerEvents: 'none', zIndex: '0' });
    cv.style.position = 'relative'; cv.style.zIndex = '1';

    const st = { scan: 'abdomen', method: 'volt', split: 0.5, playing: !reduceMotion, started: false, scrubbing: false };
    const planes = makePlanes();
    const swipe = VOLT.makeSwipe(screen, document.getElementById('slice-handle'), (p) => { st.split = p; draw(); planes.draw(); }, 0.5);

    /* ---- coronal + sagittal reformats of the same scan, synced with the viewer ---- */
    function makePlanes() {
      const proot = document.getElementById('planes');
      const noop = { draw() {}, slice() {}, scan() {}, method() {} };
      if (!proot) return noop;
      const views = Array.from(proot.querySelectorAll('.pview')).map((fig) => ({
        fig, plane: fig.dataset.plane, scr: fig.querySelector('.pscreen'), cv: fig.querySelector('canvas'),
        handle: fig.querySelector('.handle'), tagR: fig.querySelector('.tag-r')
      }));
      const cache = {}; const P = { i: 0, imgs: null, token: 0 };
      const img = (src) => cache[src] || (cache[src] = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }));
      function load() {
        const my = ++P.token, sc = st.scan, m = st.method;
        const want = [];
        views.forEach((v) => { want.push(img(`assets/img/planes/${sc}-${v.plane}-gt.webp`)); want.push(img(`assets/img/planes/${sc}-${v.plane}-${m}.webp`)); });
        Promise.all(want).then((ims) => {
          if (my !== P.token) return;
          P.imgs = views.map((v, k) => ({ gt: ims[2 * k], m: ims[2 * k + 1] }));
          layout(); paint();
        });
      }
      function layout() {
        if (!P.imgs) return;
        const avail = proot.querySelector('.planes-views').getBoundingClientRect().width;
        const stacked = avail < 640;
        const asp = P.imgs.map((p) => (p.gt ? p.gt.naturalWidth / p.gt.naturalHeight : 1));
        const gap = 14, maxH = 440;
        const H = stacked ? 0 : Math.min(maxH, (avail - gap * (views.length - 1)) / asp.reduce((a, b) => a + b, 0));
        views.forEach((v, k) => {
          v.scr.style.aspectRatio = `${asp[k]}`;
          v.fig.style.width = stacked ? '100%' : (asp[k] * H).toFixed(1) + 'px';
          const r = v.scr.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
          v.cv.width = Math.round(r.width * dpr); v.cv.height = Math.round(r.height * dpr);
        });
      }
      function paint() {
        if (!P.imgs) return;
        const n = SCANS[st.scan].slices;
        views.forEach((v, k) => {
          const im = P.imgs[k]; if (!im || !im.gt || !im.m) return;
          const c = v.cv.getContext('2d'), W = v.cv.width, H = v.cv.height, sx = Math.round(st.split * W);
          c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
          const iw = im.gt.naturalWidth, ih = im.gt.naturalHeight, isx = st.split * iw;
          if (sx > 0) c.drawImage(im.gt, 0, 0, isx, ih, 0, 0, sx, H);
          if (sx < W) c.drawImage(im.m, isx, 0, iw - isx, ih, sx, 0, W - sx, H);
          // current axial slice from the viewer above
          const y = Math.round((n - 1 - P.i + 0.5) / n * H) + 0.5;
          c.strokeStyle = 'rgba(212,255,58,.85)'; c.lineWidth = Math.max(1, W / 500);
          c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
          c.fillStyle = '#d4ff3a'; const a = Math.max(5, W / 90);
          c.beginPath(); c.moveTo(0, y - a); c.lineTo(a * 1.3, y); c.lineTo(0, y + a); c.closePath(); c.fill();
          c.beginPath(); c.moveTo(W, y - a); c.lineTo(W - a * 1.3, y); c.lineTo(W, y + a); c.closePath(); c.fill();
          v.scr.style.setProperty('--pos', (st.split * 100).toFixed(2) + '%');
          v.handle.setAttribute('aria-valuenow', String(Math.round(st.split * 100)));
          v.tagR.textContent = LABEL[st.method];
        });
      }
      // interaction: handle drags the shared divider; anywhere else picks the axial slice
      views.forEach((v) => {
        let mode = null;
        const pick = (e) => {
          const r = v.cv.getBoundingClientRect(), n = SCANS[st.scan].slices;
          const f = Math.max(0, Math.min(0.9999, (e.clientY - r.top) / r.height));
          seekSlice(n - 1 - Math.floor(f * n));
        };
        v.scr.addEventListener('pointerdown', (e) => {
          if (e.button !== undefined && e.button !== 0) return;
          mode = v.handle.contains(e.target) ? 'split' : 'pick';
          try { v.scr.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
          if (mode === 'pick') pick(e); e.preventDefault();
        });
        v.scr.addEventListener('pointermove', (e) => {
          if (!mode) return;
          if (mode === 'pick') pick(e);
          else { const r = v.scr.getBoundingClientRect(); swipe.set((e.clientX - r.left) / r.width); }
        });
        const end = () => { mode = null; };
        v.scr.addEventListener('pointerup', end); v.scr.addEventListener('pointercancel', end);
        v.handle.addEventListener('keydown', (e) => {
          const step = e.shiftKey ? 0.1 : 0.03;
          if (e.key === 'ArrowLeft') { swipe.set(st.split - step); e.preventDefault(); }
          if (e.key === 'ArrowRight') { swipe.set(st.split + step); e.preventDefault(); }
        });
        v.cv.tabIndex = 0;
        v.cv.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowUp') { seekSlice(P.i + 1); e.preventDefault(); }
          if (e.key === 'ArrowDown') { seekSlice(P.i - 1); e.preventDefault(); }
        });
      });
      window.addEventListener('resize', () => { layout(); paint(); });
      VOLT.onVisible(proot, load, { rootMargin: '400px 0px' });
      return {
        draw: paint,
        slice(i) { if (i !== P.i) { P.i = i; paint(); } },
        scan() { P.i = 0; load(); },
        method() { load(); }
      };
    }

    function sizeCanvas() {
      const s = SCANS[st.scan], pw = Math.round(s.w / 4);
      if (cv.width !== pw || cv.height !== s.h) { cv.width = pw; cv.height = s.h; }
    }
    function draw() {
      if (video.readyState < 2) return;
      const s = SCANS[st.scan], pw = s.w / 4, W = cv.width, H = cv.height;
      const split = Math.round(st.split * W);
      const p = PANEL[st.method], o = s.off[p];
      const mx = Math.round(p * pw) + o[0], my = o[1];
      if (split > 0) ctx.drawImage(video, 0, 0, split, H, 0, 0, split, H);
      if (split < W) ctx.drawImage(video, mx + split, Math.max(0, my), W - split, H, split, 0, W - split, H);
      const i = Math.min(s.slices - 1, Math.floor(video.currentTime * s.fps + 1e-3));
      if (!st.scrubbing) { range.value = i; }
      updateCount(i);
      planes.slice(i);
    }
    function updateCount(i) {
      const s = SCANS[st.scan];
      count.textContent = `slice ${i + 1}/${s.slices}`;
      range.style.setProperty('--fill', (i / (s.slices - 1) * 100) + '%');
    }
    // frame pump
    const hasRVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
    function pump() {
      if (hasRVFC) video.requestVideoFrameCallback(() => { draw(); pump(); });
      else requestAnimationFrame(() => { if (!video.paused) draw(); pump(); });
    }
    video.addEventListener('seeked', draw);
    video.addEventListener('loadeddata', () => { screen.classList.add('ready'); draw(); });

    function setIcon() {
      const use = playBtn.querySelector('use');
      use.setAttribute('href', st.playing ? '#i-pause' : '#i-play');
      playBtn.setAttribute('aria-label', st.playing ? 'Pause' : 'Play');
    }
    function play() { st.playing = true; setIcon(); const pr = video.play(); if (pr && pr.catch) pr.catch(() => { st.playing = false; setIcon(); }); }
    function pause() { st.playing = false; setIcon(); video.pause(); }

    // Load each video fully into memory (blob URL) so scrubbing works even on servers without
    // HTTP range support (e.g. python -m http.server). From file:// the direct path is used instead.
    const blobs = {}; let token = 0;
    function source(scan) {
      const url = `assets/video/${scan}.mp4`;
      if (location.protocol === 'file:' || !window.fetch || !window.URL || !URL.createObjectURL) return Promise.resolve(url);
      if (!blobs[scan]) {
        blobs[scan] = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
          .then((b) => URL.createObjectURL(b)).catch(() => url);
      }
      return blobs[scan];
    }
    function load(scan) {
      st.scan = scan; screen.classList.remove('ready');
      const s = SCANS[scan], my = ++token;
      range.max = s.slices - 1; range.value = 0; updateCount(0);
      sizeCanvas();
      source(scan).then((src) => {
        if (my !== token) return;
        video.src = src;
        video.load();
        if (st.playing) play();
        else video.addEventListener('loadeddata', function once() { video.removeEventListener('loadeddata', once); video.currentTime = (Math.floor(s.slices / 2) + 0.5) / s.fps; });
      });
    }

    root.querySelectorAll('[data-scan]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.scan === st.scan) return;
      root.querySelectorAll('[data-scan]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      load(b.dataset.scan); planes.scan(b.dataset.scan);
    }));
    root.querySelectorAll('[data-method]').forEach((b) => b.addEventListener('click', () => {
      root.querySelectorAll('[data-method]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      st.method = b.dataset.method; tagR.textContent = LABEL[st.method]; draw(); planes.method(st.method);
    }));
    function seekSlice(i) {
      const s = SCANS[st.scan];
      i = Math.max(0, Math.min(s.slices - 1, i));
      if (st.playing) pause();
      video.currentTime = (i + 0.5) / s.fps; range.value = i; updateCount(i); planes.slice(i);
    }
    playBtn.addEventListener('click', () => { st.playing ? pause() : play(); });
    range.addEventListener('input', () => {
      const s = SCANS[st.scan], i = +range.value;
      st.scrubbing = true; if (st.playing) pause();
      video.currentTime = (i + 0.5) / s.fps; updateCount(i);
    });
    range.addEventListener('change', () => { st.scrubbing = false; });
    range.addEventListener('pointerup', () => { st.scrubbing = false; });

    setIcon(); sizeCanvas(); updateCount(0);
    // lazy start when the viewer approaches the viewport; pause when off-screen
    VOLT.onVisible(root, () => { st.started = true; load(st.scan); pump(); }, { rootMargin: '300px 0px' });
    VOLT.watchVisible(root, (v) => {
      if (!st.started) return;
      if (!v) video.pause(); else if (st.playing) video.play().catch(() => {});
    });
    VOLT.sliceViewer = { swipe };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
