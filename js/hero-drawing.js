/* Hero: a flat drawing of a meshing gear pair that draws itself on, then
   swings into a 3D wireframe as you scroll. Gear points come from the maths
   (module, teeth, pitch circle). The projection is hand-rolled: rotate,
   perspective divide, depth-sorted weight. No library, no external file. */
(() => {
  'use strict';
  const cv = document.getElementById('hero-canvas');
  if (!cv) return;
  const hero = cv.closest('.hero'), g = cv.getContext('2d', { alpha: true });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const MOD = 2, Z1 = 24, Z2 = 16;  // module, teeth per wheel
  const R1 = Z1 * MOD / 2, R2 = Z2 * MOD / 2;  // pitch radii: 24 and 16
  const CAM = 380, FOC = 460;                  // camera distance, focal length
  let edges = [], span = 0, w = 1, h = 1, dpr = 1, xs, ys, zs, order;
  let p = 0, tiltX = 0, tiltY = 0, idleAt = 0, auto = 0, scrolled = false;
  let running = false, raf = 0, last = 0, prev = 0, rgb = '230,160,130';
  const ALPHA = [];
  const clamp = (n, a, b) => n < a ? a : n > b ? b : n;
  const ease = (n, a, b) => { const t = clamp((n - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function add(a, b, k) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    edges.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], d: span, l, k });
    span += l;
  }
  const chain = (pts, closed, k) => {
    for (let i = 1; i < pts.length; i++) add(pts[i - 1], pts[i], k);
    if (closed) add(pts[pts.length - 1], pts[0], k);
  };
  function ring(cx, cy, r, n, k) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    chain(pts, true, k);
  }
  // One tooth: root, tip, tip, root, then a point on the root arc.
  function gear(cx, cy, z, phase, arc) {
    const rp = z * MOD / 2, rt = rp + MOD, rr = rp - 1.25 * MOD;
    const step = Math.PI * 2 / z, half = step * 0.3, tip = step * 0.16, pts = [];
    for (let i = 0; i < z; i++) {
      const a = phase + i * step;
      pts.push([cx + Math.cos(a - half) * rr, cy + Math.sin(a - half) * rr]);
      pts.push([cx + Math.cos(a - tip) * rt, cy + Math.sin(a - tip) * rt]);
      pts.push([cx + Math.cos(a + tip) * rt, cy + Math.sin(a + tip) * rt]);
      pts.push([cx + Math.cos(a + half) * rr, cy + Math.sin(a + half) * rr]);
      if (arc) pts.push([cx + Math.cos(a + step / 2) * rr, cy + Math.sin(a + step / 2) * rr]);
    }
    chain(pts, true, 0);
  }

  function build(phone) {
    edges = []; span = 0;
    const ax = -R2, bx = R1, seg = phone ? 26 : 40;  // centres 40 apart
    chain([[-60, -46], [60, -46], [60, 54], [-60, 54]], true, 1); // sheet frame
    gear(ax, 0, Z1, 0, !phone);
    gear(bx, 0, Z2, Math.PI / Z2, !phone);           // teeth interleave
    ring(ax, 0, R1, seg, 1); ring(bx, 0, R2, seg, 1);           // pitch circles
    ring(ax, 0, 7, phone ? 12 : 18, 0); ring(bx, 0, 5, phone ? 10 : 14, 0); // bores
    chain([[ax - R1 - 7, 0], [ax + R1 + 7, 0]], false, 1);      // centre lines
    chain([[ax, -R1 - 7], [ax, R1 + 7]], false, 1);
    chain([[bx - R2 - 7, 0], [bx + R2 + 7, 0]], false, 1);
    chain([[bx, -R2 - 7], [bx, R2 + 7]], false, 1);
    chain([[-40, 46], [40, 46]], false, 1);                     // width dimension
    chain([[-40, 42], [-40, 50]], false, 1);
    chain([[40, 42], [40, 50]], false, 1);
    chain([[-40, -2], [-40, 46]], false, 1);
    chain([[40, -2], [40, 46]], false, 1);
    chain([[52, -32], [52, 32]], false, 1);                     // height dimension
    chain([[48, -32], [56, -32]], false, 1);
    chain([[48, 32], [56, 32]], false, 1);
    chain([[31, -18], [44, -26], [52, -26]], false, 1);         // leader line
    xs = new Float32Array(edges.length * 2);
    ys = new Float32Array(edges.length * 2);
    zs = new Float32Array(edges.length * 2);
    order = edges.map((e, i) => i);
  }

  function resize() {
    const r = hero.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function paint(now) {
    const phone = w < 600;
    const turn = ease(p, 0.32, 0.94), drawn = ease(p, 0, 0.34) * span;
    const pitch = turn * 1.12 + tiltX * 0.5;
    const idle = idleAt ? Math.max(0, now - idleAt) : 0;
    const yaw = 0.1 + turn * 0.5 + idle * 0.00009 + tiltY * 0.35;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const s = Math.min(w / (phone ? 152 : 150), h / 200) * (phone ? 1.1 : 1.15);
    const ox = w * (phone ? 0.5 : 0.68), oy = h * (phone ? 0.8 : 0.54);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      for (let j = 0; j < 2; j++) {
        const x = j ? e.x2 : e.x1, y = j ? e.y2 : e.y1;
        const y1 = y * cp, z1 = y * sp;                 // the sheet starts at z = 0
        const x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
        const k = FOC / (CAM + z2), n = i * 2 + j;
        xs[n] = ox + x2 * k * s;
        ys[n] = oy - y1 * k * s;
        zs[n] = z2;
        if (z2 < lo) lo = z2;
        if (z2 > hi) hi = z2;
      }
    }
    const range = hi - lo || 1;
    order.sort((a, b) => zs[b * 2] + zs[b * 2 + 1] - zs[a * 2] - zs[a * 2 + 1]);
    g.clearRect(0, 0, w, h);
    g.lineCap = 'round';
    for (const i of order) {
      const e = edges[i];
      if (e.d + e.l > drawn) continue;                  // the pen has not got here yet
      const near = (hi - (zs[i * 2] + zs[i * 2 + 1]) / 2) / range;
      const step = Math.min(31, Math.round(((e.k ? 0.36 : 0.54) + near * 0.3) / 0.7 * 31));
      g.strokeStyle = ALPHA[step];
      g.lineWidth = (e.k ? 0.6 : 0.85) + near * 0.85;
      g.beginPath();
      g.moveTo(xs[i * 2], ys[i * 2]);
      g.lineTo(xs[i * 2 + 1], ys[i * 2 + 1]);
      g.stroke();
    }
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    if (now - last < 33) { raf = requestAnimationFrame(frame); return; }  // 30 fps
    last = now;
    const dt = prev ? now - prev : 16;
    prev = now;
    if (!scrolled) auto = Math.min(1, auto + dt / 9000);                   // about 9 s
    const fromScroll = clamp(scrollY / Math.max(1, innerHeight * 0.92), 0, 1);
    const target = Math.max(auto, scrolled ? fromScroll : 0);
    p += (Math.max(p, target) - p) * 0.06;                                // no jumps
    if (p > 0.985 && !idleAt) idleAt = now;
    paint(now);
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!running && !calm.matches) { running = true; raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); raf = 0; }
  function still() { const save = p; p = 1; paint(performance.now()); p = save; }  // reduced motion

  hero.addEventListener('pointermove', e => {
    const r = hero.getBoundingClientRect();
    tiltY = ((e.clientX - r.left) / r.width * 2 - 1) * 0.7;
    tiltX = ((e.clientY - r.top) / r.height * 2 - 1) * 0.5;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { tiltX = 0; tiltY = 0; });
  addEventListener('scroll', () => { scrolled = true; }, { passive: true });
  new IntersectionObserver(e => e[0].isIntersecting ? start() : stop(), { rootMargin: '80px' }).observe(hero);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  let timer;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      resize(); build(w < 600);
      calm.matches ? still() : paint(performance.now());
    }, 150);
  });
  calm.addEventListener('change', () => calm.matches ? (stop(), still()) : start());

  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim();
  if (accent) rgb = accent;
  for (let i = 0; i < 32; i++) ALPHA[i] = `rgba(${rgb},${(i / 31 * 0.7).toFixed(2)})`;
  resize();
  build(w < 600);
  if (calm.matches) still();
})();
