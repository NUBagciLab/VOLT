/* VOLT project page — method demos: Depth Shuffle, ABSQ toy, Stage-2 animation */
(function () {
  'use strict';
  const VOLT = (window.VOLT = window.VOLT || {});
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad2 = (n) => String(n).padStart(2, '0');

  /* ------------------------------------------------------------------ */
  /* Depth Shuffle                                                        */
  /* ------------------------------------------------------------------ */
  function initShuffle() {
    const root = document.getElementById('shuffle'); if (!root) return;
    const stage = root.querySelector('.shuffle-stage'), gutter = root.querySelector('.shuffle-gutter');
    const scan = stage.querySelector('.scanline'), status = document.getElementById('shuffle-status');
    const card = root.closest('.demo');
    const N = 12, IMG = 'assets/img/shuffle-coronal.webp';
    let order = [...Array(N).keys()]; // order[slot] = slab id
    let picked = null, busy = false;
    const slabs = [];
    for (let i = 0; i < N; i++) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'slab';
      b.style.height = (100 / N) + '%'; b.style.top = '0';
      b.style.backgroundImage = `url(${IMG})`;
      b.style.backgroundSize = `100% ${N * 100}%`;
      b.style.backgroundPosition = `0 ${(i / (N - 1)) * 100}%`;
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = pad2(i + 1);
      b.appendChild(tag);
      b.addEventListener('click', () => onPick(i));
      stage.appendChild(b); slabs.push(b);
      const g = document.createElement('span'); g.textContent = pad2(i + 1);
      g.style.top = (i / N * 100) + '%'; g.style.height = (100 / N) + '%';
      gutter.appendChild(g);
    }
    function layout() {
      order.forEach((id, slot) => {
        const b = slabs[id];
        b.style.transform = `translateY(${slot * 100}%)`;
        const ok = id === slot;
        b.classList.toggle('right', ok); b.classList.toggle('wrong', !ok);
        b.setAttribute('aria-label', `Slab from depth ${id + 1}, now at position ${slot + 1}${ok ? ', in place' : ''}`);
      });
      const inPlace = order.filter((id, s) => id === s).length;
      status.textContent = '';
      if (inPlace === N) {
        const b = document.createElement('b'); b.textContent = 'Order recovered. '; status.append(b, 'All 12 slabs are back at their true depth.');
      } else {
        const s = document.createElement('span'); s.className = 'bad'; s.textContent = `${N - inPlace} of ${N} slabs out of place. `;
        status.append(s, picked === null ? 'Pick a slab, then another to swap them.' : 'Now pick the slab to swap with.');
      }
    }
    function onPick(id) {
      if (busy) return;
      if (picked === null) { picked = id; slabs[id].classList.add('picked'); layout(); return; }
      if (picked !== id) {
        const a = order.indexOf(picked), c = order.indexOf(id);
        [order[a], order[c]] = [order[c], order[a]];
      }
      slabs[picked].classList.remove('picked'); picked = null; layout();
    }
    function shuffle() {
      if (busy) return;
      if (picked !== null) { slabs[picked].classList.remove('picked'); picked = null; }
      let p;
      do {
        p = [...Array(N).keys()];
        for (let i = N - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
      } while (p.filter((v, i) => v === i).length > 1);
      order = p; layout();
    }
    function solve() {
      if (busy) return;
      if (picked !== null) { slabs[picked].classList.remove('picked'); picked = null; }
      if (order.every((id, s) => id === s)) { shuffle(); return; }
      busy = true;
      const finish = () => { order = [...Array(N).keys()]; layout(); busy = false; };
      if (reduceMotion) { finish(); return; }
      // scan: VOLT "predicts" each slab's depth index, then the slabs settle
      status.textContent = 'Predicting depth indices π̂ from voxel content…';
      scan.style.transition = 'none'; scan.style.top = '0'; scan.style.opacity = '1';
      requestAnimationFrame(() => {
        scan.style.transition = 'top .9s linear, opacity .3s .9s';
        scan.style.top = 'calc(100% - 2px)'; scan.style.opacity = '0';
      });
      setTimeout(finish, 950);
    }
    card.querySelector('[data-act="shuffle"]').addEventListener('click', shuffle);
    card.querySelector('[data-act="solve"]').addEventListener('click', solve);
    layout();
    // start ordered, then shuffle once when first seen so the corruption is visible
    VOLT.onVisible(stage, () => setTimeout(shuffle, reduceMotion ? 0 : 700), { rootMargin: '0px 0px -120px 0px' });
  }

  /* ------------------------------------------------------------------ */
  /* ABSQ: 2-D toy of additive binary spherical quantization              */
  /* Each block snaps the residual to the nearest corner code (±1, ±1)    */
  /* at a finer scale; the sum of blocks walks toward the latent z.       */
  /* ------------------------------------------------------------------ */
  function initABSQ() {
    const root = document.getElementById('absq'); if (!root) return;
    const cv = document.getElementById('absq-canvas'), ctx = cv.getContext('2d');
    const list = document.getElementById('absq-list'), chips = document.getElementById('absq-stages');
    const errEl = document.getElementById('absq-err'), errBar = document.getElementById('absq-meter');
    const codesEl = document.getElementById('absq-codes'), playBtn = document.getElementById('absq-play');
    const K = 8, S0 = 0.5;
    const scale = (k) => S0 / Math.pow(2, k);
    const st = { z: [0.62, 0.31], n: 1, p: 1, playing: !reduceMotion, visible: false, drag: false, t: 0, phase: 0, phaseT: 0, glideFrom: null, glideTo: null };
    // stage colours from cyan to lime
    const COL = ['#5bd3ff', '#62dcf0', '#72e4dc', '#86ecc4', '#9cf2a6', '#b2f78a', '#c6fb6a', '#d4ff3a'];
    // build side list + chips
    const rows = [];
    for (let k = 0; k < K; k++) {
      const li = document.createElement('li');
      const sw = document.createElement('i'); sw.style.background = COL[k];
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = 'BSQ-' + k;
      li.title = 'Block ' + k;
      const b1 = document.createElement('b'), b2 = document.createElement('b');
      const er = document.createElement('span'); er.className = 'er';
      li.append(sw, nm, b1, b2, er); list.appendChild(li); rows.push({ li, b1, b2, er });
      const c = document.createElement('button'); c.type = 'button'; c.textContent = String(k + 1);
      c.setAttribute('aria-label', `Use ${k + 1} block${k ? 's' : ''}`);
      c.addEventListener('click', () => { setPlaying(false); st.n = k + 1; st.p = k + 1; sync(); settle(); });
      chips.appendChild(c);
    }
    function quantize(z, n) {
      const pts = [[0, 0]], bits = [], errs = [];
      let r = [z[0], z[1]], a = [0, 0];
      const z0 = Math.hypot(z[0], z[1]) || 1;
      for (let k = 0; k < n; k++) {
        const s = scale(k), bx = r[0] >= 0 ? 1 : -1, by = r[1] >= 0 ? 1 : -1;
        a = [a[0] + s * bx, a[1] + s * by]; r = [z[0] - a[0], z[1] - a[1]];
        pts.push(a); bits.push([bx, by]); errs.push(Math.hypot(r[0], r[1]) / z0);
      }
      return { pts, bits, errs };
    }
    // geometry: world [-1.08, 1.08]^2 at zoom 1; the view zooms toward z as finer blocks are added
    let W = 0, H = 0, M = 18;
    const V = { lz: 0, cx: 0, cy: 0 };            // log2 zoom and view centre (animated)
    function size() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); M = Math.max(14, W * 0.045);
    }
    const ppu = () => (Math.min(W, H) - 2 * M) / 2.16 * Math.pow(2, V.lz);   // pixels per world unit
    const X = (x) => W / 2 + (x - V.cx) * ppu();
    const Y = (y) => H / 2 - (y - V.cy) * ppu();
    const IX = (px) => (px - W / 2) / ppu() + V.cx;
    const IY = (py) => -(py - H / 2) / ppu() + V.cy;
    function targetView() {
      if (st.drag || st.phase === 2) return { lz: 0, cx: 0, cy: 0 };
      const lz = Math.max(0, st.p - 2);            // zoom x2 per block after the second
      const f = 1 - Math.pow(2, -lz);
      return { lz, cx: st.z[0] * f, cy: st.z[1] * f };
    }
    function arrow(x0, y0, x1, y1, col, w) {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 0.5) return;
      const h = Math.min(11, Math.max(4, L * 0.3)), ux = dx / L, uy = dy / L;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * h * 0.6, y1 - uy * h * 0.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * h - uy * h * 0.55, y1 - uy * h + ux * h * 0.55);
      ctx.lineTo(x1 - ux * h + uy * h * 0.55, y1 - uy * h - ux * h * 0.55); ctx.closePath(); ctx.fill();
    }
    function draw() {
      if (!W) return;
      ctx.clearRect(0, 0, W, H);
      const zoom = Math.pow(2, V.lz);
      // grid that keeps a constant on-screen density while zooming
      const g = 0.25 / Math.pow(2, Math.floor(V.lz));
      const x0w = IX(0), x1w = IX(W), y0w = IY(H), y1w = IY(0);
      ctx.lineWidth = 1;
      for (let gx = Math.ceil(x0w / g) * g; gx <= x1w; gx += g) {
        ctx.strokeStyle = Math.abs(gx) < g * 1e-3 ? 'rgba(166,177,190,.32)' : 'rgba(166,177,190,.07)';
        ctx.beginPath(); ctx.moveTo(X(gx), 0); ctx.lineTo(X(gx), H); ctx.stroke();
      }
      for (let gy = Math.ceil(y0w / g) * g; gy <= y1w; gy += g) {
        ctx.strokeStyle = Math.abs(gy) < g * 1e-3 ? 'rgba(166,177,190,.32)' : 'rgba(166,177,190,.07)';
        ctx.beginPath(); ctx.moveTo(0, Y(gy)); ctx.lineTo(W, Y(gy)); ctx.stroke();
      }
      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      if (V.lz < 0.3) {
        ctx.fillStyle = 'rgba(166,177,190,.75)';
        ctx.textAlign = 'right'; ctx.fillText('latent dim 1', W - 8, Y(0) + 14);
        ctx.textAlign = 'left'; ctx.fillText('latent dim 2', X(0) + 6, 16);
      } else {
        ctx.fillStyle = 'rgba(212,255,58,.85)'; ctx.textAlign = 'right';
        ctx.fillText('zoom ×' + (zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)), W - 10, 18);
      }
      const n = st.n, full = Math.floor(st.p), frac = st.p - full;
      const q = quantize(st.z, K);
      // reachable codes after n blocks (a 2^n x 2^n lattice), while it is still legible
      if (n <= 4 && V.lz < 1.2) {
        const m = Math.pow(2, n), s = scale(n - 1), rad = [0, 3, 2.4, 1.8, 1.3][n];
        ctx.fillStyle = 'rgba(91,211,255,.28)';
        for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
          ctx.beginPath(); ctx.arc(X(-1 + s + i * 2 * s), Y(-1 + s + j * 2 * s), rad, 0, 6.2832); ctx.fill();
        }
      }
      // the 4 corner codes the current block chooses from, on a circle around the running sum
      const shown = Math.min(n, full + (frac > 0 ? 1 : 0));
      const kc = Math.max(0, shown - 1), c0 = q.pts[kc], s0 = scale(kc);
      const R = s0 * Math.SQRT2 * ppu();
      ctx.strokeStyle = 'rgba(232,237,243,.32)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.arc(X(c0[0]), Y(c0[1]), R, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([bx, by]) => {
        const chosen = q.bits[kc][0] === bx && q.bits[kc][1] === by;
        const px = X(c0[0] + s0 * bx), py = Y(c0[1] + s0 * by);
        ctx.fillStyle = chosen ? COL[kc] : 'rgba(232,237,243,.5)';
        ctx.beginPath(); ctx.arc(px, py, chosen ? 4 : 3, 0, 6.2832); ctx.fill();
        ctx.fillStyle = chosen ? COL[kc] : 'rgba(166,177,190,.8)'; ctx.font = '600 10.5px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
        ctx.fillText((bx > 0 ? '+' : '−') + (by > 0 ? '+' : '−'), X(c0[0] + s0 * bx * 1.38), Y(c0[1] + s0 * by * 1.38) + 4);
      });
      // arrows: one per block
      for (let k = 0; k < shown; k++) {
        const a = q.pts[k], b = q.pts[k + 1], f = k < full ? 1 : frac;
        arrow(X(a[0]), Y(a[1]), X(a[0] + (b[0] - a[0]) * f), Y(a[1] + (b[1] - a[1]) * f), COL[k], k === kc ? 2.6 : 2);
      }
      // residual from the current sum to z
      const end = q.pts[Math.min(n, full)];
      ctx.strokeStyle = 'rgba(255,107,139,.9)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(X(end[0]), Y(end[1])); ctx.lineTo(X(st.z[0]), Y(st.z[1])); ctx.stroke(); ctx.setLineDash([]);
      // origin, running sum, target z
      ctx.fillStyle = 'rgba(232,237,243,.7)'; ctx.beginPath(); ctx.arc(X(0), Y(0), 2.5, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#e8edf3'; ctx.beginPath(); ctx.arc(X(end[0]), Y(end[1]), 3.2, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#d4ff3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(st.z[0]), Y(st.z[1]), 8, 0, 6.2832); ctx.stroke();
      ctx.fillStyle = 'rgba(212,255,58,.18)'; ctx.fill();
      ctx.fillStyle = '#d4ff3a'; ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.textAlign = 'left';
      ctx.fillText('z', X(st.z[0]) + 11, Y(st.z[1]) - 9);
    }
    // view animation runs alongside autoplay and after manual changes
    let vraf = 0, vlast = 0;
    function viewTick(t) {
      vraf = 0;
      const dt = Math.min(0.05, (t - (vlast || t)) / 1000); vlast = t;
      const T = targetView(), k = reduceMotion ? 1 : Math.min(1, dt * 3.2);
      V.lz += (T.lz - V.lz) * k; V.cx += (T.cx - V.cx) * k; V.cy += (T.cy - V.cy) * k;
      draw();
      if (Math.abs(T.lz - V.lz) > 0.003 || Math.abs(T.cx - V.cx) > 1e-5 || Math.abs(T.cy - V.cy) > 1e-5) vraf = requestAnimationFrame(viewTick);
      else vlast = 0;
    }
    function settle() { if (!vraf) { vlast = 0; vraf = requestAnimationFrame(viewTick); } }
    function sync() {
      const q = quantize(st.z, K), n = st.n;
      rows.forEach((r, k) => {
        const on = k < n;
        r.li.classList.toggle('on', on); r.li.classList.toggle('cur', k === n - 1);
        r.b1.textContent = q.bits[k][0] > 0 ? '+1' : '−1'; r.b2.textContent = q.bits[k][1] > 0 ? '+1' : '−1';
        r.b1.className = q.bits[k][0] > 0 ? 'p' : 'm'; r.b2.className = q.bits[k][1] > 0 ? 'p' : 'm';
        r.er.textContent = on ? Math.round(q.errs[k] * 100) + '%' : '';
      });
      [...chips.children].forEach((c, k) => { c.classList.toggle('on', k < n); c.classList.toggle('cur', k === n - 1); c.setAttribute('aria-pressed', String(k === n - 1)); });
      const e = q.errs[n - 1];
      errEl.textContent = (e < 0.01 ? '<1' : Math.round(e * 100)) + '%';
      errBar.style.transform = `scaleX(${Math.max(0.01, Math.min(1, e))})`;
      codesEl.textContent = Math.pow(4, n).toLocaleString('en-US');
    }
    function setPlaying(p) {
      st.playing = p;
      playBtn.querySelector('use').setAttribute('href', p ? '#i-pause' : '#i-play');
      playBtn.setAttribute('aria-label', p ? 'Pause' : 'Play');
      if (p) { st.phase = 0; st.phaseT = performance.now(); st.n = 1; st.p = 0; kick(); }
    }
    // autoplay: grow blocks 1..8, hold, glide z to a new spot, repeat
    let raf = 0, last = 0;
    function tick(t) {
      raf = 0;
      if (!st.visible || !st.playing) return;
      const dt = t - (last || t); last = t;
      if (st.phase === 0) {                           // growing
        st.p = Math.min(K, st.p + dt / 760);
        const nn = Math.max(1, Math.ceil(st.p - 1e-6));
        if (nn !== st.n) { st.n = nn; sync(); }
        if (st.p >= K) { st.phase = 1; st.phaseT = t; }
      } else if (st.phase === 1) {                    // hold
        if (t - st.phaseT > 1700) {
          st.phase = 2; st.phaseT = t; st.glideFrom = st.z.slice();
          const ang = Math.random() * 6.2832, rr = 0.35 + Math.random() * 0.55;
          st.glideTo = [Math.max(-0.95, Math.min(0.95, Math.cos(ang) * rr)), Math.max(-0.95, Math.min(0.95, Math.sin(ang) * rr))];
        }
      } else {                                        // glide, then restart
        const k = Math.min(1, (t - st.phaseT) / 1100), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        st.z = [st.glideFrom[0] + (st.glideTo[0] - st.glideFrom[0]) * e, st.glideFrom[1] + (st.glideTo[1] - st.glideFrom[1]) * e];
        sync();
        if (k >= 1) { st.phase = 0; st.n = 1; st.p = 0; sync(); }
      }
      settle();
      raf = requestAnimationFrame(tick);
    }
    function kick() { if (!raf && st.visible && st.playing) { last = 0; raf = requestAnimationFrame(tick); } }
    // drag z
    function setZ(e) {
      const r = cv.getBoundingClientRect();
      st.z = [Math.max(-1, Math.min(1, IX(e.clientX - r.left))), Math.max(-1, Math.min(1, IY(e.clientY - r.top)))];
      sync(); settle();
    }
    cv.addEventListener('pointerdown', (e) => {
      setPlaying(false); st.drag = true; if (st.p < st.n) st.p = st.n;
      V.lz = 0; V.cx = 0; V.cy = 0;                 // drag in the full view
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      setZ(e); e.preventDefault();
    });
    cv.addEventListener('pointermove', (e) => { if (st.drag) setZ(e); });
    const up = () => { if (st.drag) { st.drag = false; settle(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.tabIndex = 0;
    cv.addEventListener('keydown', (e) => {
      const d = e.shiftKey ? 0.15 : 0.04; let used = true;
      if (e.key === 'ArrowLeft') st.z[0] -= d; else if (e.key === 'ArrowRight') st.z[0] += d;
      else if (e.key === 'ArrowUp') st.z[1] += d; else if (e.key === 'ArrowDown') st.z[1] -= d;
      else if (e.key === '+' || e.key === '=') st.n = Math.min(K, st.n + 1);
      else if (e.key === '-') st.n = Math.max(1, st.n - 1);
      else used = false;
      if (!used) return;
      e.preventDefault(); setPlaying(false); st.p = st.n;
      st.z = st.z.map((v) => Math.max(-1, Math.min(1, v))); sync(); settle();
    });
    playBtn.addEventListener('click', () => setPlaying(!st.playing));
    size(); sync(); draw();
    window.addEventListener('resize', () => { size(); draw(); });
    if (reduceMotion) { st.playing = false; st.n = K; st.p = K; sync(); draw(); setPlaying(false); }
    else setPlaying(true);
    if (VOLT.watchVisible) VOLT.watchVisible(root, (v) => { st.visible = v; if (v) kick(); });
  }

  /* ------------------------------------------------------------------ */
  /* Stage-2 animation (SVG)                                              */
  /* ------------------------------------------------------------------ */
  function initStage2() {
    const svg = document.getElementById('s2-svg'); if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; };
    const txt = (x, y, s, cls, parent, anchor) => { const t = el('text', { x, y, class: cls || '', 'text-anchor': anchor || 'start' }, parent); t.textContent = s; return t; };
    const C = { volt: '#d4ff3a', cyan: '#5bd3ff', rose: '#ff6b8b', line: '#2a3644', panel: '#0b1016', text: '#a6b1be' };
    // defs
    const defs = el('defs', {});
    const mk = el('marker', { id: 's2-arrow', viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse' }, defs);
    el('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#8a96a5' }, mk);
    const clipX = el('clipPath', { id: 's2-cx' }, defs); el('rect', { x: 20, y: 56, width: 150, height: 140, rx: 10 }, clipX);
    const clipY = el('clipPath', { id: 's2-cy' }, defs); el('rect', { x: 20, y: 250, width: 150, height: 140, rx: 10 }, clipY);
    // scans
    el('rect', { x: 20, y: 56, width: 150, height: 140, rx: 10, fill: '#000', stroke: C.line });
    el('image', { href: 'assets/img/thumbs/abdomen.webp', x: 20, y: 56, width: 150, height: 140, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#s2-cx)' });
    el('rect', { x: 20, y: 250, width: 150, height: 140, rx: 10, fill: '#000', stroke: C.line });
    el('image', { href: 'assets/img/thumbs/chest.webp', x: 20, y: 250, width: 150, height: 140, preserveAspectRatio: 'xMidYMid slice', 'clip-path': 'url(#s2-cy)' });
    txt(20, 46, 'scan X', '', null); txt(20, 240, 'scan Y', '', null);
    const pa = el('rect', { x: 50, y: 92, width: 34, height: 34, fill: 'none', stroke: C.volt, 'stroke-width': 2.2, rx: 3 });
    const pp = el('rect', { x: 114, y: 138, width: 34, height: 34, fill: 'none', stroke: C.cyan, 'stroke-width': 2.2, rx: 3 });
    const pn = el('rect', { x: 80, y: 296, width: 34, height: 34, fill: 'none', stroke: C.rose, 'stroke-width': 2.2, rx: 3 });
    // teacher
    el('rect', { x: 236, y: 26, width: 150, height: 56, rx: 12, fill: C.panel, stroke: C.line });
    txt(311, 50, 'M3D-CLIP teacher', 't-strong', null, 'middle'); txt(311, 68, 'frozen · scan–text pretrained', '', null, 'middle').setAttribute('font-size', '10');
    const distill = el('path', { d: 'M311,84 L311,142', stroke: C.volt, 'stroke-width': 1.6, fill: 'none', 'marker-end': 'url(#s2-arrow)', 'stroke-dasharray': '4 5' });
    txt(320, 118, 'distill (KL)', '', null);
    // encoder (trapezoid) + ABSQ
    el('path', { d: 'M236,148 L386,166 L386,290 L236,308 z', fill: '#0d1a22', stroke: '#2f5a6c' });
    txt(311, 224, 'VOLT encoder', 't-strong', null, 'middle'); txt(311, 242, 'frozen + LoRA', '', null, 'middle');
    el('rect', { x: 266, y: 330, width: 90, height: 36, rx: 8, fill: C.panel, stroke: C.line });
    txt(311, 353, 'ABSQ', 't-strong', null, 'middle');
    el('path', { d: 'M311,309 L311,326', stroke: '#8a96a5', 'stroke-width': 1.4, fill: 'none', 'marker-end': 'url(#s2-arrow)' });
    // embedding panel
    el('rect', { x: 420, y: 40, width: 200, height: 330, rx: 12, fill: C.panel, stroke: C.line });
    txt(432, 62, 'embedding space', '', null);
    el('path', { d: 'M440,352 L600,352 M440,352 L440,80', stroke: '#1e2833', 'stroke-width': 1 });
    const pull = el('line', { stroke: C.volt, 'stroke-width': 1.4, 'stroke-dasharray': '3 4', opacity: 0 });
    const push = el('line', { stroke: C.rose, 'stroke-width': 1.4, 'stroke-dasharray': '3 4', opacity: 0 });
    const lblPull = txt(0, 0, 'pull', '', null); const lblPush = txt(0, 0, 'push', '', null);
    const dA = el('circle', { r: 7, fill: C.volt, stroke: C.panel, 'stroke-width': 2, opacity: 0 });
    const dP = el('circle', { r: 7, fill: C.cyan, stroke: C.panel, 'stroke-width': 2, opacity: 0 });
    const dN = el('circle', { r: 7, fill: C.rose, stroke: C.panel, 'stroke-width': 2, opacity: 0 });
    txt(520, 394, 'same scan: pull together', '', null, 'middle');
    txt(520, 412, 'other scans: push apart', '', null, 'middle');
    // particles
    const parts = [C.volt, C.cyan, C.rose].map((c) => el('rect', { width: 7, height: 7, rx: 1.5, fill: c, opacity: 0 }));
    const from = [[67, 109], [131, 155], [97, 313]];
    const mid = [[240, 200], [240, 228], [240, 256]];
    const out = [[390, 214], [390, 228], [390, 242]];
    const startE = [[480, 150], [562, 286], [522, 205]];
    const endE = [[497, 222], [526, 236], [590, 104]];
    const lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const T = 6400;
    function frame(t) {
      const p = t % T;
      // phase 1: particles patch -> encoder (0-1300)
      parts.forEach((r, i) => {
        let x, y, o = 1;
        if (p < 1300) { const k = ease(p / 1300); x = lerp(from[i][0], mid[i][0], k); y = lerp(from[i][1], mid[i][1], k); }
        else if (p < 1700) { const k = (p - 1300) / 400; x = lerp(mid[i][0], out[i][0], k); y = lerp(mid[i][1], out[i][1], k); }
        else if (p < 2500) { const k = ease((p - 1700) / 800); x = lerp(out[i][0], startE[i][0], k); y = lerp(out[i][1], startE[i][1], k); o = 1 - k; }
        else { x = startE[i][0]; y = startE[i][1]; o = 0; }
        r.setAttribute('x', x - 3.5); r.setAttribute('y', y - 3.5); r.setAttribute('opacity', o);
      });
      // embedding dots
      const appear = Math.max(0, Math.min(1, (p - 2100) / 400));
      const mv = ease(Math.max(0, Math.min(1, (p - 2600) / 1800)));
      const fade = p > 5800 ? 1 - (p - 5800) / 600 : 1;
      [[dA, 0], [dP, 1], [dN, 2]].forEach(([d, i]) => {
        d.setAttribute('cx', lerp(startE[i][0], endE[i][0], mv)); d.setAttribute('cy', lerp(startE[i][1], endE[i][1], mv));
        d.setAttribute('opacity', appear * fade);
      });
      const ax = +dA.getAttribute('cx'), ay = +dA.getAttribute('cy');
      pull.setAttribute('x1', ax); pull.setAttribute('y1', ay); pull.setAttribute('x2', dP.getAttribute('cx')); pull.setAttribute('y2', dP.getAttribute('cy'));
      push.setAttribute('x1', ax); push.setAttribute('y1', ay); push.setAttribute('x2', dN.getAttribute('cx')); push.setAttribute('y2', dN.getAttribute('cy'));
      const lo = appear * fade * (p > 2600 ? 1 : 0);
      pull.setAttribute('opacity', lo * 0.9); push.setAttribute('opacity', lo * 0.9);
      lblPull.setAttribute('x', (ax + +dP.getAttribute('cx')) / 2 - 30); lblPull.setAttribute('y', (ay + +dP.getAttribute('cy')) / 2 + 22); lblPull.setAttribute('opacity', lo);
      lblPush.setAttribute('x', (ax + +dN.getAttribute('cx')) / 2 + 8); lblPush.setAttribute('y', (ay + +dN.getAttribute('cy')) / 2 + 4); lblPush.setAttribute('opacity', lo);
      // patch + distill pulses
      const pulse = 0.55 + 0.45 * Math.sin(t / 260);
      [pa, pp, pn].forEach((r) => r.setAttribute('stroke-opacity', p < 1400 ? pulse : 0.9));
      distill.setAttribute('stroke-dashoffset', -t / 40);
      distill.setAttribute('opacity', p > 1200 && p < 4800 ? 1 : 0.35);
    }
    if (reduceMotion) { frame(5200); return; }
    let visible = false, raf = 0, t0 = performance.now();
    function loop(now) { if (!visible) { raf = 0; return; } frame(now - t0); raf = requestAnimationFrame(loop); }
    VOLT.watchVisible(svg, (v) => { visible = v; if (v && !raf) raf = requestAnimationFrame(loop); });
    frame(5200);
  }

  function init() { initShuffle(); initABSQ(); initStage2(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
