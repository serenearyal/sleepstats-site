/* Sleep Stats - main.js
   Plain JS, no libraries. Everything here is an enhancement: with JS off,
   every page reads complete. */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduce = reduceQuery.matches;

  /* ---------------------------------------------------------------
     The living sky: three layers of stars on one canvas.
     Far stars are drawn once into a buffer; mid and near stars twinkle
     slowly and drift with the scroll at different depths.
     The loop runs at about 30 frames a second, stops when the tab is
     hidden, and never runs with Reduce Motion (one still frame instead).
     --------------------------------------------------------------- */
  const canvas = document.querySelector('[data-sky]');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const far = document.createElement('canvas');
    const fctx = far.getContext('2d');
    let w = 0, h = 0, dpr = 1, stars = [], running = false, last = 0, raf = 0;

    // A small seeded generator, so the sky is the same on every visit.
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    const tints = ['255,252,235', '255,252,235', '255,252,235', '231,231,238', '255,250,204', '108,211,250'];

    function build() {
      seed = 7;
      const area = w * h;
      stars = [];
      // far layer: many faint points, static, drawn once
      far.width = Math.round(w * dpr); far.height = Math.round(h * dpr);
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fctx.clearRect(0, 0, w, h);
      // A full page capture (a very tall viewport) keeps the same density.
      const big = root.classList.contains('is-capture') ? 1e6 : 1;
      const nFar = Math.min(900 * big, Math.round(area / 5200));
      for (let i = 0; i < nFar; i++) {
        const x = rand() * w, y = rand() * h, r = 0.35 + rand() * 0.45, a = 0.18 + rand() * 0.32;
        fctx.fillStyle = `rgba(231,231,238,${a.toFixed(3)})`;
        fctx.beginPath(); fctx.arc(x, y, r, 0, Math.PI * 2); fctx.fill();
      }
      // mid and near layers: fewer, brighter, alive
      const nMid = Math.min(160 * big, Math.round(area / 15000));
      const nNear = Math.min(46 * big, Math.round(area / 52000));
      for (let i = 0; i < nMid + nNear; i++) {
        const near = i >= nMid;
        stars.push({
          x: rand() * w, y: rand() * h,
          r: near ? 0.9 + rand() * 0.8 : 0.55 + rand() * 0.5,
          a: near ? 0.55 + rand() * 0.4 : 0.3 + rand() * 0.35,
          depth: near ? 0.12 : 0.05,
          speed: 0.25 + rand() * 0.6,
          phase: rand() * Math.PI * 2,
          tint: tints[Math.floor(rand() * tints.length)],
          glow: near && rand() > 0.55
        });
      }
    }

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, Math.round(rect.width)); h = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      build();
      draw(performance.now());
    }

    function draw(t) {
      const sy = root.classList.contains('is-capture') ? 0 : window.scrollY;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // far layer, drifting with the scroll at a fifth of the near depth
      const fo = reduce ? 0 : ((sy * 0.02 * dpr) % far.height);
      ctx.drawImage(far, 0, -fo);
      if (fo > 0) ctx.drawImage(far, 0, far.height - fo);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const time = t / 1000;
      for (const s of stars) {
        let y = s.y - (reduce ? 0 : sy * s.depth);
        y = ((y % h) + h) % h;
        const tw = reduce ? 1 : 0.72 + 0.28 * Math.sin(time * s.speed + s.phase);
        const a = s.a * tw;
        if (s.glow) {
          const g = ctx.createRadialGradient(s.x, y, 0, s.x, y, s.r * 5);
          g.addColorStop(0, `rgba(${s.tint},${(a * 0.35).toFixed(3)})`);
          g.addColorStop(1, `rgba(${s.tint},0)`);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(s.x, y, s.r * 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = `rgba(${s.tint},${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(s.x, y, s.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    function frame(t) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (t - last < 33) return;
      last = t;
      draw(t);
    }
    function start() {
      if (running || reduce || document.hidden) return;
      running = true; raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }

    // Follow the canvas's own box (window resizes, the iOS toolbar, rotation),
    // so the star field is never stretched.
    let resizeTimer = 0;
    const resized = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const r = canvas.getBoundingClientRect();
        if (Math.round(r.width) !== w || Math.round(r.height) !== h) size();
      }, root.classList.contains('is-capture') ? 0 : 100);
    };
    if ('ResizeObserver' in window) new ResizeObserver(resized).observe(canvas);
    window.addEventListener('resize', resized);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    // With Reduce Motion the sky is a still picture; it still follows the page size.
    reduceQuery.addEventListener && reduceQuery.addEventListener('change', (e) => {
      reduce = e.matches; reduce ? (stop(), draw(0)) : start();
    });
    size();
    start();
  }

  /* ---------------------------------------------------------------
     Entrances: fade in and rise 18 px once, 55 ms apart (Ob.Motion.gentle).
     Only with motion allowed; the content is never hidden otherwise.
     --------------------------------------------------------------- */
  const appear = document.querySelectorAll('[data-appear]');
  if (!reduce && 'IntersectionObserver' in window && appear.length) {
    root.classList.add('js-motion');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    appear.forEach((el) => io.observe(el));
    // Anything already on screen at load comes in at once.
    requestAnimationFrame(() => appear.forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('is-in');
    }));
  }

  /* ---------------------------------------------------------------
     Hero cluster: the slow dial stops when the hero is off screen, and
     the devices lean a little toward a mouse pointer (as ObTilt does).
     --------------------------------------------------------------- */
  const cluster = document.querySelector('[data-hero-cluster]');
  if (cluster) {
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => cluster.classList.toggle('is-offscreen', !e.isIntersecting)).observe(cluster);
    }
    const tilt = cluster.querySelector('.cluster__tilt');
    if (tilt && !reduce && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      let pending = false, px = 0, py = 0;
      window.addEventListener('pointermove', (ev) => {
        px = ev.clientX / window.innerWidth - 0.5;
        py = ev.clientY / window.innerHeight - 0.5;
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => {
          pending = false;
          tilt.style.transform = `perspective(1600px) rotateY(${(px * 5).toFixed(2)}deg) rotateX(${(-py * 4).toFixed(2)}deg)`;
        });
      }, { passive: true });
    }
  }

  /* ---------------------------------------------------------------
     Menu on narrow screens.
     --------------------------------------------------------------- */
  const menu = document.querySelector('.nav__menu');
  const links = document.getElementById('nav-links');
  if (menu && links) {
    const set = (open) => {
      links.classList.toggle('is-open', open);
      menu.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    menu.addEventListener('click', () => set(menu.getAttribute('aria-expanded') !== 'true'));
    links.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => set(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { set(false); menu.focus(); } });
    document.addEventListener('click', (e) => { if (!e.target.closest('.nav')) set(false); });
  }
})();
