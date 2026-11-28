/* VOLT project page — main UI (nav, reveal, hub, tasks, compare sliders, data, cite) */
(function () {
  'use strict';
  const VOLT = (window.VOLT = window.VOLT || {});
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  VOLT.reduceMotion = reduceMotion;
  const fmt = (n) => n.toLocaleString('en-US');

  /* ---------- toast ---------- */
  let toastTimer = null;
  VOLT.toast = function (msg) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
  };

  /* ---------- visibility helper (run callback when element enters viewport) ---------- */
  VOLT.onVisible = function (el, cb, opts) {
    if (!el) return;
    if (!('IntersectionObserver' in window)) { cb(); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { io.disconnect(); cb(); } });
    }, Object.assign({ rootMargin: '200px 0px' }, opts || {}));
    io.observe(el);
  };
  /* track visibility continuously (for pausing animations) */
  VOLT.watchVisible = function (el, cb) {
    if (!el || !('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver((entries) => entries.forEach((e) => cb(e.isIntersecting)), { rootMargin: '80px 0px' }).observe(el);
  };

  /* ---------- nav ---------- */
  function initNav() {
    const nav = $('.nav'), toggle = $('.nav-toggle'), links = $('#nav-links'), bar = $('.progress');
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      links.classList.toggle('open', open);
    });
    links.addEventListener('click', (e) => {
      if (e.target.closest('a')) { toggle.setAttribute('aria-expanded', 'false'); links.classList.remove('open'); }
    });
    let ticking = false;
    function onScroll() {
      ticking = false;
      const y = window.scrollY;
      nav.classList.toggle('scrolled', y > 8);
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
    }
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    // active section
    if ('IntersectionObserver' in window) {
      const map = new Map($$('.nav-links a').map((a) => [a.getAttribute('href').slice(1), a]));
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            map.forEach((a) => a.classList.remove('active'));
            const a = map.get(e.target.id); if (a) a.classList.add('active');
          }
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
    }
  }

  /* ---------- reveal on scroll ---------- */
  function initReveal() {
    const els = $$('.reveal');
    if (reduceMotion || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
  }

  /* ---------- "soon" links ---------- */
  function initSoon() {
    $$('a[aria-disabled="true"]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); VOLT.toast((a.dataset.todo === 'code' ? 'Code' : 'arXiv version') + ' coming soon');
    }));
  }

  /* ---------- overview hub ---------- */
  const REGION_INFO = {
    brain: ['Brain', 'MRI'], chest: ['Chest', 'CT · MRI'], heart: ['Heart', 'CT · MRI'], abdomen: ['Abdomen', 'CT · MRI'],
    spine: ['Spine', 'CT'], pelvis: ['Pelvis', 'CT'], wholebody: ['Whole body', 'CT · MRI']
  };
  const TASK_INFO = {
    seg: 'Segmentation: frozen VOLT encoder + a segmentation decoder (abdominal CT, whole-body MRI)',
    class: 'Classification: a linear probe on frozen VOLT features (healthy vs cirrhotic liver MRI)',
    vqa: 'Visual QA: a medical language model reads VOLT tokens (closed- and open-ended)',
    report: 'Report generation: radiology reports written from VOLT tokens',
    syn: '3D synthesis: VOLT as the tokenizer for diffusion, autoregressive and flow-matching priors'
  };
  function initHub() {
    const hub = $('#hub'), svg = $('#hub-wires'), core = $('#core-box'), readout = $('#hub-readout');
    if (!hub) return;
    const inputs = $$('.node[data-region]', hub), tasks = $$('.node[data-task]', hub);
    const ns = 'http://www.w3.org/2000/svg';
    let wires = [];
    function draw() {
      svg.innerHTML = ''; wires = [];
      if (getComputedStyle(svg).display === 'none') return;
      const hb = hub.getBoundingClientRect(), cb = core.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${hb.width} ${hb.height}`);
      const cy = cb.top + cb.height / 2 - hb.top;
      const make = (d, key) => {
        const base = document.createElementNS(ns, 'path'); base.setAttribute('d', d);
        const flow = document.createElementNS(ns, 'path'); flow.setAttribute('d', d); flow.setAttribute('class', 'flow idle');
        svg.appendChild(base); svg.appendChild(flow); wires.push({ key, flow });
      };
      inputs.forEach((n, i) => {
        const b = n.getBoundingClientRect();
        const x1 = b.right - hb.left, y1 = b.top + b.height / 2 - hb.top;
        const x2 = cb.left - hb.left + 2, y2 = cy + (i - (inputs.length - 1) / 2) * (cb.height * 0.09);
        const dx = (x2 - x1) * 0.55;
        make(`M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`, 'r:' + n.dataset.region);
      });
      tasks.forEach((n, i) => {
        const b = n.getBoundingClientRect();
        const x2 = b.left - hb.left, y2 = b.top + b.height / 2 - hb.top;
        const x1 = cb.right - hb.left - 2, y1 = cy + (i - (tasks.length - 1) / 2) * (cb.height * 0.11);
        const dx = (x2 - x1) * 0.55;
        make(`M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`, 't:' + n.dataset.task);
      });
    }
    function highlight(kind, key) {
      wires.forEach((w) => {
        const [k, id] = w.key.split(':');
        const on = kind && (k !== kind || id === key);
        w.flow.classList.toggle('on', !!on);
        w.flow.classList.toggle('idle', !kind);
      });
      inputs.forEach((n) => n.classList.toggle('hot', kind === 'r' && n.dataset.region === key));
      tasks.forEach((n) => n.classList.toggle('hot', kind === 't' && n.dataset.task === key));
      if (!kind) { readout.textContent = 'Hover an anatomy or a task to trace it through VOLT.'; return; }
      readout.textContent = '';
      if (kind === 'r') {
        const [name, mod] = REGION_INFO[key];
        const b = document.createElement('b'); b.textContent = name;
        readout.append(b, ` ${mod} → one shared VOLT token space → every task`);
      } else {
        readout.textContent = TASK_INFO[key];
      }
    }
    inputs.forEach((n) => {
      n.addEventListener('mouseenter', () => highlight('r', n.dataset.region));
      n.addEventListener('focus', () => highlight('r', n.dataset.region));
      n.addEventListener('click', () => highlight('r', n.dataset.region));
      n.addEventListener('mouseleave', () => highlight(null));
      n.addEventListener('blur', () => highlight(null));
    });
    tasks.forEach((n) => {
      n.addEventListener('mouseenter', () => highlight('t', n.dataset.task));
      n.addEventListener('focus', () => highlight('t', n.dataset.task));
      n.addEventListener('mouseleave', () => highlight(null));
      n.addEventListener('blur', () => highlight(null));
      n.addEventListener('click', (e) => {
        const t = n.dataset.task;
        if (t === 'class') { e.preventDefault(); $('#task-class').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' }); return; }
        VOLT.selectTask && VOLT.selectTask(t);
      });
    });
    draw();
    let raf = 0;
    window.addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    window.addEventListener('load', draw);
    initCoreBits();
  }
  function initCoreBits() {
    const c = $('#core-bits'); if (!c) return;
    const ctx = c.getContext('2d');
    const N = 14; let bits = new Uint8Array(N * N), visible = false, last = 0;
    for (let i = 0; i < bits.length; i++) bits[i] = Math.random() < 0.5 ? 1 : 0;
    function size() {
      const r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
    }
    function paint() {
      const w = c.width, h = c.height, cw = w / N, ch = h / N;
      ctx.clearRect(0, 0, w, h);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const cxn = (x + 0.5) / N - 0.5, cyn = (y + 0.5) / N - 0.5;
        const fall = Math.max(0, 1 - Math.hypot(cxn, cyn) * 1.55);
        ctx.fillStyle = bits[y * N + x] ? `rgba(212,255,58,${0.06 + 0.32 * fall})` : `rgba(91,211,255,${0.03 + 0.08 * fall})`;
        const g = Math.max(1, cw * 0.16);
        ctx.fillRect(x * cw + g, y * ch + g, cw - 2 * g, ch - 2 * g);
      }
    }
    function tick(t) {
      if (!visible) return;
      if (t - last > 110) {
        last = t;
        for (let k = 0; k < 9; k++) bits[(Math.random() * bits.length) | 0] ^= 1;
        paint();
      }
      requestAnimationFrame(tick);
    }
    size(); paint();
    window.addEventListener('resize', () => { size(); paint(); });
    if (!reduceMotion) VOLT.watchVisible(c, (v) => { const was = visible; visible = v; if (v && !was) requestAnimationFrame(tick); });
  }

  /* ---------- generic swipe comparison ---------- */
  VOLT.makeSwipe = function (container, handle, onChange, initial) {
    let pos = initial == null ? 0.5 : initial, dragging = false;
    function set(p) {
      pos = Math.max(0, Math.min(1, p));
      container.style.setProperty('--pos', (pos * 100).toFixed(2) + '%');
      handle.setAttribute('aria-valuenow', String(Math.round(pos * 100)));
      onChange && onChange(pos);
    }
    function fromEvent(e) { const r = container.getBoundingClientRect(); return (e.clientX - r.left) / r.width; }
    container.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.pointerType === 'touch' && e.target !== handle && !handle.contains(e.target)) return; // let touch scroll unless on handle
      dragging = true; container.setPointerCapture(e.pointerId); set(fromEvent(e)); e.preventDefault();
    });
    container.addEventListener('pointermove', (e) => { if (dragging) set(fromEvent(e)); });
    const stop = () => { dragging = false; };
    container.addEventListener('pointerup', stop); container.addEventListener('pointercancel', stop);
    handle.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.1 : 0.03;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { set(pos - step); e.preventDefault(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { set(pos + step); e.preventDefault(); }
      else if (e.key === 'Home') { set(0); e.preventDefault(); }
      else if (e.key === 'End') { set(1); e.preventDefault(); }
    });
    set(pos);
    return { set, get: () => pos };
  };

  /* ---------- tasks: tabs ---------- */
  function initTabs() {
    const tabs = $$('.tabs [role="tab"]');
    function select(tab, focus) {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        const p = document.getElementById(t.getAttribute('aria-controls'));
        if (on) { p.hidden = false; p.classList.add('in'); } else { p.hidden = true; }
      });
      if (focus) tab.focus();
      document.dispatchEvent(new CustomEvent('volt:task', { detail: tab.id }));
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') j = 0; if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); select(tabs[j], true); }
      });
    });
    VOLT.selectTask = function (key) {
      const t = $('#tab-' + key); if (t) select(t);
      const target = $('#results-tasks');
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    };
  }

  /* ---------- segmentation & synthesis compare ---------- */
  function initCompares() {
    const LABEL = { volt: 'VOLT', medvae: 'MedVAE', meditok: 'MedITok', uniter: 'UNITER' };
    function setup(id, pathFn, leftAlt, rightAlt) {
      const box = document.getElementById(id); if (!box) return;
      const before = $('img.before', box), after = $('img.after', box), tagR = $('.tag-r', box);
      VOLT.makeSwipe(box, $('.handle', box), null, 0.5);
      const panel = box.closest('.task');
      const state = { c: null, m: 'volt' };
      const caseBtns = $$('[data-case]', panel), mBtns = $$('[data-m]', panel);
      state.c = caseBtns[0].dataset.case;
      function update() {
        const p = pathFn(state.c, state.m);
        before.src = p[0]; after.src = p[1];
        before.alt = leftAlt(state.c); after.alt = rightAlt(LABEL[state.m]);
        tagR.textContent = LABEL[state.m];
      }
      caseBtns.forEach((b) => b.addEventListener('click', () => {
        caseBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); state.c = b.dataset.case; update();
      }));
      mBtns.forEach((b) => b.addEventListener('click', () => {
        mBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); state.m = b.dataset.m; update();
      }));
    }
    setup('seg-compare', (c, m) => [`assets/img/seg/${c}-gt.webp`, `assets/img/seg/${c}-${m}.webp`],
      () => 'Ground-truth organ labels on an abdominal CT slice', (n) => `${n} segmentation of the same slice`);
    setup('syn-compare', (c, m) => [`assets/img/syn/${c}-mask.webp`, `assets/img/syn/${c}-${m}.webp`],
      () => 'Conditional input mask', (n) => `CT slice generated with ${n} tokens from the mask`);
  }

  /* ---------- slice stacks (hover / drag / arrow keys to scrub) ---------- */
  function initStacks() {
    $$('.stack[data-stack]').forEach((st) => {
      const n = +st.dataset.n, base = st.dataset.stack;
      const imgs = [];
      for (let i = 0; i < n; i++) {
        const im = document.createElement('img');
        im.src = `assets/img/${base}-${i}.webp`; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
        if (i === 0) im.classList.add('on');
        st.appendChild(im); imgs.push(im);
      }
      const tick = document.createElement('span'); tick.className = 'tick';
      const bar = document.createElement('span'); bar.className = 'bar'; const bi = document.createElement('i'); bar.appendChild(bi);
      st.append(tick, bar);
      st.tabIndex = 0; st.setAttribute('role', 'img');
      let cur = 0;
      function show(i) {
        i = Math.max(0, Math.min(n - 1, i)); if (i === cur && tick.textContent) return;
        imgs[cur].classList.remove('on'); imgs[i].classList.add('on'); cur = i;
        tick.textContent = `slice ${i + 1}/${n}`; bi.style.width = ((i + 1) / n * 100) + '%';
      }
      show(0); tick.textContent = `slice 1/${n}`; bi.style.width = (1 / n * 100) + '%';
      st.addEventListener('pointermove', (e) => {
        const r = st.getBoundingClientRect(); show(Math.floor((e.clientX - r.left) / r.width * n));
      });
      st.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { show(cur + 1); e.preventDefault(); }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { show(cur - 1); e.preventDefault(); }
      });
    });
  }

  /* ---------- VQA quiz + open-ended ---------- */
  function initQA() {
    $$('.qa').forEach((q) => {
      const ans = +q.dataset.answer, opts = $$('.opt', q), fb = $('.qa-feedback', q);
      opts.forEach((o, i) => o.addEventListener('click', () => {
        opts.forEach((x) => { x.disabled = true; });
        opts[ans].classList.add('correct');
        fb.textContent = '';
        const b = document.createElement('b');
        if (i === ans) { b.textContent = 'You agree with VOLT. '; fb.append(b, 'Its answer matches the ground truth.'); }
        else { opts[i].classList.add('wrong'); b.textContent = 'VOLT answered ' + opts[ans].textContent + '. '; fb.append(b, 'That matches the ground truth.'); }
        const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'linklike'; reset.textContent = 'Try again';
        reset.style.marginLeft = '10px'; reset.style.marginTop = '0';
        reset.addEventListener('click', () => { opts.forEach((x) => { x.disabled = false; x.classList.remove('correct', 'wrong'); }); fb.textContent = ''; opts[0].focus(); });
        fb.appendChild(reset);
      }));
    });
    $$('[data-gt]').forEach((btn) => btn.addEventListener('click', () => {
      const gt = $('.bubble.gt', btn.closest('.oe')); const show = gt.hidden;
      gt.hidden = !show; btn.textContent = show ? 'Hide ground truth' : 'Show ground truth';
      btn.setAttribute('aria-expanded', String(show));
    }));
    $$('[data-more]').forEach((btn) => {
      btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', () => {
        const a = $('.bubble.a', btn.closest('.oe')); const open = a.classList.toggle('clamp') === false;
        btn.textContent = open ? 'Show less' : 'Read full answer'; btn.setAttribute('aria-expanded', String(open));
      });
    });
  }

  /* ---------- report generation (typewriter) ---------- */
  const REPORTS = {
    cyst: [
      ['Presentation', 'An asymptomatic middle-aged male presented with a pericardiac lesion on echocardiography.'],
      ['Patient age', '40 years'], ['Gender', 'Male'],
      ['Discussion', 'Pericardial cysts are rare, benign mediastinal masses and asymptomatic in most cases.'],
      ['Study findings', 'Contrast-enhanced CT demonstrating a 10 x 7 cm cystic lesion in the left cardiophrenic angle. The cyst has no enhancing solid component, septa, and calcification. The findings are most suggestive of a pericardial cyst.']
    ],
    rvt: [
      ['Presentation', 'Left flank pain with microscopic hematuria. History of gastric bypass surgery 3 weeks ago.'],
      ['Patient age', '40 years'], ['Gender', 'Female'],
      ['Discussion', 'The patient underwent extensive investigations and was found to have protein C, and protein S deficiencies. Investigations also showed hypoalbuminemia. A months later (after the 2nd CT scan), left renal biopsy was also performed and histopathology showed early membranous nephropathy.'],
      ['Study findings', 'Relatively enlarged, non-opacified right renal vein denoting renal vein thrombosis with extension of the thrombus to the right renal vein- IVC junction. Associated relative enlargement and mildly decreased and heterogenous parenchymal enhancement of the right kidney with significant right perinephric and fat stranding and free fluid. Minimal free fluid is also seen in the pelvis. Markedly atretic left renal vein with formation of multiple collaterals.']
    ]
  };
  function initReports() {
    $$('.report').forEach((card) => {
      const key = card.dataset.report, body = $('.report-body', card), btn = $('[data-gen]', card);
      let running = false;
      function build() {
        body.textContent = '';
        return REPORTS[key].map(([k, v]) => {
          const p = document.createElement('p');
          const ks = document.createElement('span'); ks.className = 'k'; ks.textContent = k + ': ';
          const vs = document.createElement('span');
          p.append(ks, vs); body.appendChild(p); p.hidden = true;
          return { p, vs, v };
        });
      }
      function run() {
        if (running) return; running = true; btn.disabled = true;
        const segs = build();
        if (reduceMotion) { segs.forEach((s) => { s.p.hidden = false; s.vs.textContent = s.v; }); done(); return; }
        const caret = document.createElement('span'); caret.className = 'caret';
        let si = 0, ci = 0;
        segs[0].p.hidden = false;
        function step() {
          const s = segs[si];
          ci = Math.min(s.v.length, ci + 3);
          s.vs.textContent = s.v.slice(0, ci); s.p.appendChild(caret);
          if (ci >= s.v.length) { si++; ci = 0; if (si < segs.length) segs[si].p.hidden = false; }
          if (si < segs.length) requestAnimationFrame(step); else { caret.remove(); done(); }
        }
        requestAnimationFrame(step);
      }
      function done() { running = false; btn.disabled = false; btn.textContent = 'Generate again'; }
      btn.addEventListener('click', run);
    });
    // auto-generate the first report the first time the panel opens
    let auto = false;
    document.addEventListener('volt:task', (e) => {
      if (e.detail === 'tab-report' && !auto) { auto = true; const b = $('.report [data-gen]'); b && b.click(); }
    });
  }

  /* ---------- text -> region ---------- */
  function initCam() {
    const btns = $$('[data-organ]'), imgs = $$('#cam-grid img');
    const NAMES = { gallbladder: 'gallbladder', rkidney: 'right kidney', liver: 'liver', stomach: 'stomach' };
    btns.forEach((b) => b.addEventListener('click', () => {
      btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const o = b.dataset.organ;
      imgs.forEach((im, i) => {
        im.style.opacity = '0.25';
        const nu = new Image(); nu.src = `assets/img/cam/${o}-${i + 1}.webp`;
        const swap = () => { im.src = nu.src; im.alt = `Relevance map for "${NAMES[o]}", slice ${i + 1}`; im.style.opacity = '1'; };
        if (nu.decode) nu.decode().then(swap, swap); else nu.onload = swap;
      });
    }));
  }

  /* ---------- pretraining data: body map ---------- */
  const REGIONS = [
    { id: 'brain', name: 'Brain', mod: ['MRI'], side: 'left', at: [0.49, 0.04], ds: [['BraTS 2020', 1976], ['MSD-BrainTumour', 750], ['BraTS 2023 PED', 576], ['MSD-Hippocampus', 352], ['MRBrainS13', 80]] },
    { id: 'heart', name: 'Heart', mod: ['CT', 'MRI'], side: 'left', at: [0.545, 0.26], ds: [['MM-WHS 2017', 120]] },
    { id: 'abdomen', name: 'Abdomen', mod: ['CT', 'MRI'], side: 'left', at: [0.47, 0.405], ds: [['AbdomenAtlas', 5180], ['AbdomenCT-1K', 1061], ['CirrMRI600+', 709], ['AMOS', 600], ['MSD-HepaticVessel', 430], ['MSD-Pancreas', 420], ['KiTS-21', 299], ['LiTS', 201], ['MSD-Liver', 201], ['MSD-Colon', 190], ['MSD-Spleen', 61], ['ATLAS', 60]] },
    { id: 'pelvis', name: 'Pelvis', mod: ['CT'], side: 'left', at: [0.40, 0.50], ds: [['CTPelvic1K', 178]] },
    { id: 'chest', name: 'Chest', mod: ['CT', 'MRI'], side: 'right', at: [0.635, 0.235], ds: [['CT-RATE', 50187], ['BIMCV-R', 8069], ['MSD-Lung', 95], ['MSD-Heart', 30]] },
    { id: 'spine', name: 'Spine', mod: ['CT'], side: 'right', at: [0.505, 0.16], ds: [['VerSe', 374]] },
    { id: 'wholebody', name: 'Whole body', mod: ['CT', 'MRI'], side: 'right', at: [0.62, 0.64], ds: [['TotalSegmentator', 1449]] }
  ];
  function initBodyMap() {
    const root = $('#bodymap'); if (!root) return;
    const grid = $('.bm-grid', root), fig = $('.bm-figure', root), dots = $('#bm-dots'), svg = $('#bm-wires'), detail = $('#bm-detail');
    const cols = { left: $('#bm-left'), right: $('#bm-right') };
    REGIONS.forEach((r) => { r.total = r.ds.reduce((a, d) => a + d[1], 0); });
    const total = REGIONS.reduce((a, r) => a + r.total, 0);
    let selected = 'chest', hover = null;
    REGIONS.forEach((r) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bm-card'; b.dataset.region = r.id;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', `${r.name}: ${r.mod.join(' and ')}, ${fmt(r.total)} volumes from ${r.ds.length} dataset${r.ds.length > 1 ? 's' : ''}`);
      const im = document.createElement('img'); im.src = `assets/img/regions/${r.id}.webp`; im.alt = ''; im.width = 64; im.height = 48; im.loading = 'lazy';
      const tx = document.createElement('span'); tx.className = 'bm-txt';
      const nm = document.createElement('b'); nm.textContent = r.name;
      const md = document.createElement('span'); md.className = 'bm-mod';
      r.mod.forEach((m) => { const c = document.createElement('i'); c.textContent = m; md.appendChild(c); });
      const vl = document.createElement('span'); vl.className = 'bm-vol';
      vl.textContent = `${fmt(r.total)} volumes · ${r.ds.length} dataset${r.ds.length > 1 ? 's' : ''}`;
      tx.append(nm, md, vl); b.append(im, tx);
      cols[r.side].appendChild(b); r.card = b;
      const d = document.createElement('span'); d.className = 'bm-dot'; d.style.left = (r.at[0] * 100) + '%'; d.style.top = (r.at[1] * 100) + '%';
      d.dataset.region = r.id; dots.appendChild(d); r.dot = d;
      const on = () => { hover = r.id; paint(); }, off = () => { hover = null; paint(); };
      b.addEventListener('mouseenter', on); b.addEventListener('mouseleave', off);
      b.addEventListener('focus', on); b.addEventListener('blur', off);
      b.addEventListener('click', () => { selected = r.id; paint(); });
      d.addEventListener('mouseenter', on); d.addEventListener('mouseleave', off);
      d.addEventListener('click', () => { selected = r.id; paint(); });
    });
    const ns = 'http://www.w3.org/2000/svg';
    function wires() {
      svg.innerHTML = '';
      REGIONS.forEach((r) => { r.wire = null; });
      if (getComputedStyle(svg).display === 'none') { paint(); return; }
      const g = grid.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${g.width} ${g.height}`);
      REGIONS.forEach((r) => {
        const c = r.card.getBoundingClientRect(), d = r.dot.getBoundingClientRect();
        const x1 = (r.side === 'left' ? c.right : c.left) - g.left, y1 = c.top + c.height / 2 - g.top;
        const x2 = d.left + d.width / 2 - g.left, y2 = d.top + d.height / 2 - g.top;
        const dx = (x2 - x1) * 0.5;
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`);
        p.dataset.region = r.id; svg.appendChild(p); r.wire = p;
      });
      paint();
    }
    function paint() {
      const act = hover || selected;
      REGIONS.forEach((r) => {
        const on = r.id === act;
        r.card.classList.toggle('on', on); r.card.setAttribute('aria-pressed', String(r.id === selected));
        r.dot.classList.toggle('on', on);
        if (r.wire) r.wire.classList.toggle('on', on);
      });
      fig.classList.toggle('whole', act === 'wholebody');
      const r = REGIONS.find((x) => x.id === act);
      detail.textContent = '';
      const b = document.createElement('b'); b.textContent = r.name;
      detail.append(b, ` · ${r.mod.join(' & ')} · ${fmt(r.total)} volumes (${(r.total / total * 100).toFixed(r.total / total < 0.01 ? 2 : 1)}% of the corpus) from ${r.ds.map((d) => d[0]).join(', ')}`);
    }
    wires();
    let raf = 0;
    window.addEventListener('resize', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(wires); });
    const img = $('img', fig); if (img && !img.complete) img.addEventListener('load', wires);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(wires);
    window.addEventListener('load', wires);
    VOLT.onVisible(root, wires, { rootMargin: '0px' });
    // count-up for the headline number
    const el = $('#count-total');
    if (el && !reduceMotion) {
      const to = +el.dataset.to;
      VOLT.onVisible(el, () => {
        const t0 = performance.now(), D = 1400;
        (function f(t) {
          const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
          el.textContent = fmt(Math.round(to * e)); if (k < 1) requestAnimationFrame(f);
        })(t0);
      }, { rootMargin: '0px 0px -60px 0px' });
    }
  }

  /* ---------- t-SNE toggle ---------- */
  function initTsne() {
    const btns = $$('#tsne-seg button'), imgs = $$('#tsne img');
    btns.forEach((b) => b.addEventListener('click', () => {
      btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      imgs.forEach((im) => im.classList.toggle('on', im.dataset.t === b.dataset.t));
    }));
  }

  /* ---------- BibTeX copy ---------- */
  function initCite() {
    const btn = $('#copy-bib'), pre = $('#bibtex'); if (!btn) return;
    btn.addEventListener('click', async () => {
      const text = pre.textContent;
      try { await navigator.clipboard.writeText(text); }
      catch (e) {
        const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (_) { /* ignore */ } ta.remove();
      }
      VOLT.toast('BibTeX copied');
    });
  }

  /* ---------- lightbox ---------- */
  function initLightbox() {
    $$('[data-open]').forEach((b) => b.addEventListener('click', () => {
      const d = document.getElementById(b.dataset.open); if (!d) return;
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    }));
    $$('dialog.lightbox').forEach((d) => {
      $$('[data-close]', d).forEach((c) => c.addEventListener('click', () => d.close ? d.close() : d.removeAttribute('open')));
      d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    });
  }

  function init() {
    initNav(); initReveal(); initSoon(); initHub(); initTabs(); initCompares(); initStacks();
    initQA(); initReports(); initCam(); initBodyMap(); initTsne(); initCite(); initLightbox();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
