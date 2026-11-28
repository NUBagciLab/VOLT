/* VOLT wordmark: the full name "VOLUMETRIC LATENT TOKENIZATION" appears in small caps, then compresses into
   its acronym. The other letters dissolve while V, O, L and T glide together and grow into the wordmark,
   the way VOLT compresses a whole volume into a few compact tokens. Click to replay. */
(function () {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PHRASE = 'VOLUMETRIC LATENT TOKENIZATION';
  const KEYS = [0, 1, 11, 18]; // V, O (VOlumetric), L (Latent), T (Tokenization)

  function init() {
    const root = document.getElementById('wordmark'); if (!root) return;
    const letters = Array.from(root.querySelectorAll('.wm-l'));
    if (letters.length !== 4 || reduceMotion || !Element.prototype.animate) return;
    let running = false;

    function play() {
      if (running) return;
      running = true;
      // phrase line, laid out once so letter positions can be measured
      const phrase = document.createElement('span');
      phrase.className = 'wm-phrase';
      const spans = [];
      PHRASE.split('').forEach((ch, i) => {
        const s = document.createElement('span');
        s.textContent = ch === ' ' ? ' ' : ch;
        if (KEYS.includes(i)) s.className = 'key';
        phrase.appendChild(s); spans.push(s);
      });
      root.appendChild(phrase);
      // fit the phrase to the available width (mobile) and centre it on the wordmark's cap height
      const avail = Math.min(root.parentElement.getBoundingClientRect().width, 560);
      let fs = 24; phrase.style.fontSize = fs + 'px';
      const pw = phrase.getBoundingClientRect().width;
      if (pw > avail) { fs = Math.max(12, fs * avail / pw); phrase.style.fontSize = fs + 'px'; }
      const rb = root.getBoundingClientRect();
      phrase.style.top = (rb.height * 0.46 - phrase.getBoundingClientRect().height / 2) + 'px';

      // put each wordmark letter exactly over its key letter in the phrase (scaled down), then fly home
      const keyEls = KEYS.map((i) => spans[i]);
      const anims = [];
      letters.forEach((L, k) => {
        const a = L.getBoundingClientRect(), b = keyEls[k].getBoundingClientRect();
        const s = b.height / a.height;
        const dx = b.left - a.left, dy = b.top - a.top;
        keyEls[k].style.visibility = 'hidden';
        anims.push(L.animate([
          { transform: `translate(${dx}px, ${dy + 6}px) scale(${s})`, color: '#d4ff3a', opacity: 0, offset: 0 },
          { transform: `translate(${dx}px, ${dy}px) scale(${s})`, color: '#d4ff3a', opacity: 1, offset: 0.14 },
          { transform: `translate(${dx}px, ${dy}px) scale(${s})`, color: '#d4ff3a', offset: 0.42 },
          { transform: 'translate(0, 0) scale(1)', color: '#d4ff3a', offset: 0.86 },
          { transform: 'translate(0, 0) scale(1)', color: getComputedStyle(L).color, offset: 1 }
        ], { duration: 2300 + k * 70, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'backwards' }));
      });
      // phrase letters: appear, hold, then dissolve toward the nearest key letter
      spans.forEach((s, i) => {
        if (KEYS.includes(i)) return;
        const nearest = KEYS.reduce((m, kk) => (Math.abs(kk - i) < Math.abs(m - i) ? kk : m), KEYS[0]);
        const pull = (nearest - i) * fs * 0.18;
        s.animate([
          { opacity: 0, transform: 'translateY(6px)', offset: 0 },
          { opacity: 1, transform: 'translateY(0)', offset: 0.14 },
          { opacity: 1, transform: 'translateY(0)', offset: 0.36 },
          { opacity: 0, transform: `translate(${pull}px, 0) scale(.6)`, filter: 'blur(3px)', offset: 0.6 },
          { opacity: 0, transform: `translate(${pull}px, 0) scale(.6)`, filter: 'blur(3px)', offset: 1 }
        ], { duration: 2300, delay: Math.abs(i - 15) * 8, easing: 'ease-in-out', fill: 'both' });
      });
      Promise.all(anims.map((an) => an.finished.catch(() => {}))).then(() => {
        phrase.remove(); running = false;
      });
    }

    const start = () => requestAnimationFrame(() => requestAnimationFrame(play));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
    root.addEventListener('click', play);
    root.title = 'Replay';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
