/* Hero: a pen-drawn gear pair, camera ride, then a pan up into 3D. */
(() => {
  'use strict';
  const cv = document.getElementById('sheet-canvas');
  if (!cv) return;
  const g = cv.getContext('2d', { alpha: true });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const MOD = 2, Z1 = 24, Z2 = 16, R1 = Z1 * MOD / 2, R2 = Z2 * MOD / 2;
  const FIT = 120, NEAR = 26, FAR = 118;
  let E = [], SP = 0, GS = 0, w = 1, h = 1, dpr = 1, xs, ys, av, ord, S = 1, cy0 = 0;
  let p = 0, pen = 0, ci = 0, camX = -R2, camY = 0, yaw = 0, tx = 0, ty = 0;
  let auto = 0, scrolled = false, idleAt = 0, run = false, raf = 0, last = 0, prev = 0, rgb = '230,160,130';
  const AL = [];
  const cl = (n, a, b) => n < a ? a : n > b ? b : n;
  const ez = (n, a, b) => { const t = cl((n - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const add = (a, b, k, za = 0, zb = 0) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); E.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], d: SP, l, k, za, zb }); SP += l; };
  const ch = (pts, closed, k) => { for (let i = 1; i < pts.length; i++) add(pts[i - 1], pts[i], k); if (closed) add(pts[pts.length - 1], pts[0], k); };
  const ring = (cx, cy, r, n, k) => { const pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } ch(pts, true, k); };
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
    ch(pts, true, 0);
  }
  function build(phone) {
    E = []; SP = 0; ci = 0;
    const ax = -R2, bx = R1, seg = phone ? 24 : 36;
    gear(ax, 0, Z1, 0, !phone);
    gear(bx, 0, Z2, Math.PI / Z2, !phone);
    GS = SP;
    ch([[-60, -46], [60, -46], [60, 54], [-60, 54]], true, 1);
    ring(ax, 0, R1, seg, 1); ring(bx, 0, R2, seg, 1);
    ring(ax, 0, 7, phone ? 10 : 16, 0); ring(bx, 0, 5, phone ? 8 : 12, 0);
    ch([[ax - R1 - 7, 0], [ax + R1 + 7, 0]], false, 1);
    ch([[ax, -R1 - 7], [ax, R1 + 7]], false, 1);
    ch([[bx - R2 - 7, 0], [bx + R2 + 7, 0]], false, 1);
    ch([[bx, -R2 - 7], [bx, R2 + 7]], false, 1);
    ch([[-40, 46], [40, 46]], false, 1);
    ch([[-40, 42], [-40, 50]], false, 1);
    ch([[40, 42], [40, 50]], false, 1);
    ch([[-40, -2], [-40, 46]], false, 1);
    ch([[40, -2], [40, 46]], false, 1);
    ch([[52, -32], [52, 32]], false, 1);
    ch([[48, -32], [56, -32]], false, 1);
    ch([[48, 32], [56, 32]], false, 1);
    ch([[31, -18], [44, -26], [52, -26]], false, 1);
    const T = 10, S2 = T + 11, face = z => { for (const [fx, fr] of [[ax, R1], [bx, R2]]) for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2; add([fx + Math.cos(a) * fr, Math.sin(a) * fr], [fx + Math.cos(b) * fr, Math.sin(b) * fr], 0, z, z); } };
    face(T); face(-T);
    for (const [cx, cy] of [[-60, -46], [60, -46], [60, 54], [-60, 54], [ax - R1, 0], [ax + R1, 0], [bx - R2, 0], [bx + R2, 0]]) add([cx, cy], [cx, cy], 0, T, -T);
    for (const fx of [ax, bx]) { add([fx, 0], [fx, 0], 0, S2, 0); add([fx, 0], [fx, 0], 0, 0, -S2); }
    xs = new Float32Array(E.length * 2); ys = new Float32Array(E.length * 2);
    av = new Float32Array(E.length); ord = E.map((e, i) => i);
  }
  const at = len => {
    while (ci < E.length - 1 && E[ci].d + E[ci].l < len) ci++;
    const e = E[ci], t = e.l ? cl((len - e.d) / e.l, 0, 1) : 0;
    return [e.x1 + (e.x2 - e.x1) * t, e.y1 + (e.y2 - e.y1) * t];
  };
  const bend = len => {
    let i = ci;
    while (i < E.length - 1 && E[i].d < len + 7) i++;
    const a = E[ci], b = E[i];
    const d = Math.abs(Math.atan2(a.y2 - a.y1, a.x2 - a.x1) - Math.atan2(b.y2 - b.y1, b.x2 - b.x1));
    return cl(Math.min(d, Math.PI - d) / 1.1, 0, 1);
  };
  function resize() {
    w = Math.max(1, innerWidth); h = Math.max(1, innerHeight);
    const z = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * z); cv.height = Math.round(h * z);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    g.setTransform(z, 0, 0, z, 0, 0);
    S = Math.min(w / (w < 600 ? 175 : 150), h / 165);
    cy0 = h * 0.5;
  }
  function render(pan) {
    const dist = NEAR + (FAR - NEAR) * pan;
    const tilt = 0.32 + 0.82 * pan + ty * 0.06;
    const rot = yaw + tx * 0.25 + 0.12 * pan;
    const ct = Math.cos(tilt), st = Math.sin(tilt), cy = Math.cos(rot), sy = Math.sin(rot);
    const P = S * FIT, cxx = w * 0.5;
    let live = 0;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      let d1 = 0, d2 = 0;
      for (let j = 0; j < 2; j++) {
        const x = (j ? e.x2 : e.x1) - camX, y = camY - (j ? e.y2 : e.y1), z0 = j ? e.zb : e.za;
        const y1 = y * ct + z0 * st, z1 = z0 * ct - y * st;
        const x2 = x * cy + z1 * sy, z2 = -x * sy + z1 * cy;
        const depth = dist - z2, n = i * 2 + j;
        if (j) d2 = depth; else d1 = depth;
        if (depth > 9) { const m = P / depth; xs[n] = cxx + x2 * m; ys[n] = cy0 - y1 * m; }
        else { xs[n] = 1e5; ys[n] = 1e5; }
      }
      av[i] = (d1 > 9 && d2 > 9) ? (d1 + d2) / 2 : -1;
      if (av[i] > 0) live++;
    }
    g.clearRect(0, 0, w, h);
    if (!live) return;
    ord.sort((a, b) => av[b] - av[a]);
    g.lineCap = 'round';
    for (const i of ord) {
      const e = E[i];
      if (e.d + e.l > pen) continue;
      const a = xs[i * 2], b = xs[i * 2 + 1], c = ys[i * 2], d = ys[i * 2 + 1];
      if (a === 1e5 || b === 1e5) continue;
      if ((a < -60 && b < -60) || (a > w + 60 && b > w + 60) || (c < -60 && d < -60) || (c > h + 60 && d > h + 60)) continue;
      const r = dist / av[i], dim = (w < 600 ? 0.78 : 1) * (1 - 0.12 * pan);
      g.strokeStyle = AL[cl(Math.round((0.10 + 0.55 * r) * dim / 0.7 * 31), 0, 31)];
      g.lineWidth = cl(0.35 + 1.05 * r, 0.45, 2);
      g.beginPath(); g.moveTo(a, c); g.lineTo(b, d); g.stroke();
    }
  }
  function frame(now) {
    raf = 0;
    if (!run) return;
    if (now - last < 33) { raf = requestAnimationFrame(frame); return; }
    last = now;
    const dt = prev ? now - prev : 16; prev = now;
    if (!scrolled) auto = Math.min(1, auto + dt / 6000);
    const fromScroll = cl(scrollY / Math.max(1, innerHeight * 0.92), 0, 1);
    p += (Math.max(p, Math.max(auto, scrolled ? fromScroll : 0)) - p) * 0.07;
    if (p > 0.99 && !idleAt) idleAt = now;
    const pan = ez(p, 0.5, 1), follow = ez(p, 0, 0.55);
    const target = follow * GS + ez(p, 0.55, 0.88) * (SP - GS);
    pen += (target - pen) * (0.16 - 0.1 * bend(pen));
    const tip = at(pen), ahead = at(pen + 5);
    const lx = (ahead[0] * 0.7 + tip[0] * 0.3) * (1 - pan) + 2 * pan;
    const ly = (ahead[1] * 0.7 + tip[1] * 0.3) * (1 - pan) + 2 * pan;
    let dx = (lx - camX) * 0.18, dy = (ly - camY) * 0.18;
    const m = Math.hypot(dx, dy);
    if (m > 3) { dx *= 3 / m; dy *= 3 / m; }
    camX += dx; camY += dy;
    yaw = idleAt ? Math.max(0, now - idleAt) * 0.00010472 : 0;
    render(pan);
    raf = requestAnimationFrame(frame);
  }
  const go = on => {
    run = on && !calm.matches;
    if (run) { if (!raf) raf = requestAnimationFrame(frame); } else { cancelAnimationFrame(raf); raf = 0; }
  };
  const still = () => { pen = SP; camX = 2; camY = 2; yaw = 0.35; render(1); yaw = 0; };
  addEventListener('pointermove', e => {
    tx = e.clientX / w * 1.2 - 0.6;
    ty = e.clientY / h * 0.8 - 0.4;
  }, { passive: true });
  addEventListener('scroll', () => { scrolled = true; }, { passive: true });
  document.addEventListener('visibilitychange', () => go(!document.hidden));
  let timer;
  addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { resize(); build(w < 600); calm.matches ? still() : render(ez(p, 0.5, 1)); }, 150);
  });
  rgb = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim() || rgb;
  for (let i = 0; i < 32; i++) AL[i] = `rgba(${rgb},${(i / 31 * 0.7).toFixed(2)})`;

  resize();
  build(w < 600);
  if (calm.matches) still(); else go(true);
})();
