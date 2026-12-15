/* Home: the prosthetic arm as a real solid.
   Every one of the 45 pieces is a small mesh with faces and thickness. A tiny
   WebGL renderer draws them with a depth buffer, flat light from the top left
   and thin outlines on the creases and the silhouette, so the arm stays whole
   and in register through the full turn. One loop, 22 seconds:
   upright, a whole twist on its own length, down to horizontal, apart into its
   pieces with a dashed leader back to each home, together again, upright.
   No library and no images. Reduced motion shows it whole, upright and still. */
(function () {
  'use strict';
  var stage = document.querySelector('.arm-stage');
  var canvas = stage && stage.querySelector('.arm-canvas');
  var svg = stage && stage.querySelector('.arm-svg');
  if (!canvas || !svg) return;

  var NS = 'http://www.w3.org/2000/svg';
  var W = 440, H = 360, PX = 128, PY = 292, ZR = 400;
  // The loop length and the curves are the site's motion tokens (site.css).
  var M = window.motion, LOOP = (M && M.loop('arm')) || 22;
  var RAD = Math.PI / 180, YAW = 20 * RAD, PITCH = 10 * RAD;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- small vector and matrix kit (matrices are column-major, as GL wants) ---- */
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function scl(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function I4() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function mul(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function T(x, y, z) { var m = I4(); m[12] = x; m[13] = y; m[14] = z; return m; }
  function RX(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; }
  function RY(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; }
  function RZ(a) { var c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  function ap(m, p) {
    return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
      m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
      m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
  }
  var VIEW;
  function chain() { var m = I4(); for (var i = 0; i < arguments.length; i++) m = mul(m, arguments[i]); return m; }

  VIEW = mul(RX(PITCH), RY(YAW));

  /* ---- solids: every face is a flat convex polygon with an outward normal ---- */
  // Materials: 0 shell, 1 metal, 2 pad, 3 servo, 4 copper (cable and tendons).
  function centroid(ps) { var c = [0, 0, 0]; ps.forEach(function (p) { c = add(c, p); }); return scl(c, 1 / ps.length); }
  function newell(ps) {
    var n = [0, 0, 0];
    for (var i = 0; i < ps.length; i++) {
      var a = ps[i], b = ps[(i + 1) % ps.length];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
    }
    return n;
  }
  function orient(ps, dir) { return dot(newell(ps), dir) < 0 ? ps.slice().reverse() : ps; }
  function loft(rings, m, inward, noCaps) {
    var out = [], n = rings[0].length;
    for (var i = 0; i < rings.length - 1; i++) {
      var a = rings[i], b = rings[i + 1], mid = scl(add(centroid(a), centroid(b)), 0.5);
      for (var j = 0; j < n; j++) {
        var k = (j + 1) % n, q = [a[j], a[k], b[k], b[j]], out1 = sub(centroid(q), mid);
        out.push({ p: orient(q, inward ? scl(out1, -1) : out1), m: m });
      }
    }
    if (!noCaps) {
      var L = rings.length;
      out.push({ p: orient(rings[0], sub(centroid(rings[0]), centroid(rings[1]))), m: m });
      out.push({ p: orient(rings[L - 1], sub(centroid(rings[L - 1]), centroid(rings[L - 2]))), m: m });
    }
    return out;
  }
  // 2D profiles, counter-clockwise.
  function ell(rx, rz, n) { var o = []; for (var i = 0; i < n; i++) { var a = i / n * 2 * Math.PI; o.push([rx * Math.cos(a), rz * Math.sin(a)]); } return o; }
  function rr(w, d, r, n) {
    r = Math.min(r, w / 2 - 0.01, d / 2 - 0.01); n = n || 3;
    var o = [], cs = [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 90], [-w / 2 + r, -d / 2 + r, 180], [w / 2 - r, -d / 2 + r, 270]];
    cs.forEach(function (c) { for (var i = 0; i <= n; i++) { var a = (c[2] + 90 * i / n) * RAD; o.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } });
    return o;
  }
  function xf(faces, m) { return faces.map(function (f) { return { p: f.p.map(function (p) { return ap(m, p); }), m: f.m }; }); }
  // A section in the XZ plane swept along Y.
  function onY(prof, y, cx, cz) { return prof.map(function (p) { return [p[0] + (cx || 0), y, p[1] + (cz || 0)]; }); }
  // A section in the XY plane swept along Z.
  function onZ(prof, z) { return prof.map(function (p) { return [p[0], p[1], z]; }); }
  function cylY(r, y0, y1, n, m) { var c = ell(r, r, n); return loft([onY(c, y0), onY(c, y1)], m); }
  function cylX(r, x0, x1, n, m) { return xf(cylY(r, x0, x1, n, m), RZ(-Math.PI / 2)); }
  function cylZ(r, z0, z1, n, m) { return xf(cylY(r, z0, z1, n, m), RX(Math.PI / 2)); }
  function block(x0, x1, y0, y1, z0, z1, m, r) {
    return loft([onY(rr(x1 - x0, z1 - z0, r || 0.01, 2), y0, (x0 + x1) / 2, (z0 + z1) / 2),
      onY(rr(x1 - x0, z1 - z0, r || 0.01, 2), y1, (x0 + x1) / 2, (z0 + z1) / 2)], m);
  }
  function slab(prof, z0, z1, m) { return loft([onZ(prof, z0), onZ(prof, z1)], m); }
  function annulusY(ro, ri, y0, y1, n, m) {
    var o = ell(ro, ro, n), i = ell(ri, ri, n), out = loft([onY(o, y0), onY(o, y1)], m, false, true)
      .concat(loft([onY(i, y0), onY(i, y1)], m, true, true));
    [[y0, -1], [y1, 1]].forEach(function (e) {
      for (var j = 0; j < n; j++) {
        var k = (j + 1) % n;
        out.push({ p: orient([[o[j][0], e[0], o[j][1]], [o[k][0], e[0], o[k][1]], [i[k][0], e[0], i[k][1]], [i[j][0], e[0], i[j][1]]], [0, e[1], 0]), m: m });
      }
    });
    return out;
  }
  function tube(pts, r, n, m) {
    var rings = [], ref = [0, 0, 1], prevN = null;
    for (var i = 0; i < pts.length; i++) {
      var t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
      var nn = prevN ? norm(sub(prevN, scl(t, dot(prevN, t)))) : norm(cross(t, Math.abs(t[2]) > 0.9 ? [1, 0, 0] : ref));
      var bb = cross(t, nn), ring = [];
      for (var j = 0; j < n; j++) { var a = j / n * 2 * Math.PI; ring.push(add(pts[i], add(scl(nn, r * Math.cos(a)), scl(bb, r * Math.sin(a))))); }
      rings.push(ring); prevN = nn;
    }
    return loft(rings, m);
  }
  function bez(p, steps) {
    var o = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps, u = 1 - t;
      o.push(p.length === 3
        ? [0, 1, 2].map(function (k) { return u * u * p[0][k] + 2 * u * t * p[1][k] + t * t * p[2][k]; })
        : [0, 1, 2].map(function (k) { return u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]; }));
    }
    return o;
  }
  // A finger-like link along a direction in the XY plane, from s0 to s1, tapering.
  function link(base, ang, s0, s1, w0, w1, d, zc, m) {
    var f = loft([onY(rr(w0, d, 2.2), s0, 0, zc), onY(rr(w1, d * 0.94, 2.2), s1, 0, zc)], m);
    return xf(f, chain(T(base[0], base[1], 0), RZ(ang)));
  }
  // A hinge barrel with its pin across the link, at a joint.
  function hinge(c, ang, r, len, zc) {
    return xf(cylX(r, -len / 2, len / 2, 14, 0).concat(cylX(1.3, -len / 2 - 2.2, len / 2 + 2.2, 10, 1)),
      chain(T(c[0], c[1], zc), RZ(ang)));
  }

  /* ---- the 45 pieces, in the arm's own frame: x across, y along the arm from
     the pivot, z towards the viewer. Offsets are where each piece sits when the
     arm is taken apart; none of them moves below the arm when it lies down. ---- */
  var P = [];
  function piece(id, part, off, faces) { P.push({ id: id, part: part, off: off, faces: faces }); }
  var ZC = -1;

  // Forearm shell: a tapered oval body with a lug at the pivot.
  var shellRings = [[12, 32, 20], [15, 34, 21], [52, 25, 16], [55, 23, 14]].map(function (r) { return onY(ell(r[1], r[2], 28), r[0]); });
  piece('forearm:shell', 'forearm', [0, 0], loft(shellRings, 0).concat(block(-7, 7, -5, 14, -13, 13, 0, 3), cylZ(4, -15, 15, 16, 1)));
  piece('forearm:cover', 'forearm', [-92, 30], xf(slab(rr(28, 20, 3), -1.3, 1.3, 0).concat(
    [[-11, -7], [11, -7], [-11, 7], [11, 7]].reduce(function (a, s) { return a.concat(xf(cylZ(1.4, 1.3, 2.3, 10, 1), T(s[0], s[1], 0))); }, [])),
  chain(T(0, 30, 18.2), RX(-7.7 * RAD))));

  // Servo and horn, inside the shell until it comes apart.
  piece('servo:body', 'servo', [-100, 2], block(-17, 17, 16, 42, -9, 9, 3, 1.5).concat(
    block(-23, 23, 35, 38, -8, 8, 3, 0.5), xf(cylZ(5, 9, 10.5, 18, 1), T(0, 30, 0))));
  piece('servo:horn', 'servo', [-98, 44], cylY(2.4, 42, 46, 12, 1).concat(
    xf(slab(rr(20, 4.4, 2.2), -1, 1, 1), chain(T(6, 46.5, 0), RX(Math.PI / 2)))));

  // Cables from the servo to the wrist, one each side.
  piece('cable:run-a', 'cable', [-74, 56], tube(bez([[-8, 44, 0], [-17, 56, 0], [-20, 65, 0], [-13, 74, 0]], 12), 1.6, 10, 4)
    .concat(block(-25, -18, 55, 64, -3, 3, 3, 1)));
  piece('cable:run-b', 'cable', [-96, 92], tube(bez([[8, 44, 0], [17, 56, 0], [20, 65, 0], [13, 74, 0]], 12), 1.6, 10, 4));

  // Tendons: four cords from the wrist up through the palm to the fingers.
  piece('tendons:bundle', 'tendons', [-118, 118], [
    [[-4, 70, -2], [-16, 116, -2], [-24, 158, -2]], [[-1, 70, -2], [-5, 118, -2], [-4, 162, -2]],
    [[2, 70, -2], [6, 118, -2], [16, 162, -2]], [[5, 70, -2], [20, 112, -2], [30, 152, -2]]
  ].reduce(function (a, c) { return a.concat(tube(bez(c, 14), 0.9, 10, 4)); }, []));

  // Wrist gimbal: outer ring, cross ring, yoke and eight bolts.
  piece('wrist:ring', 'wrist', [-176, 0], xf(annulusY(22, 13, -3.5, 3.5, 32, 0), chain(T(0, 78, 0), RX(Math.PI / 2))));
  piece('wrist:cross', 'wrist', [-176, 40], xf(annulusY(8, 5.5, -2.5, 2.5, 24, 0).concat(
    cylY(2.6, -3.6, 3.6, 12, 1)), chain(T(0, 78, 0), RX(Math.PI / 2))).concat(
    xf(cylX(1.8, -12.8, -7.6, 12, 1).concat(cylX(1.8, 7.6, 12.8, 12, 1), cylY(1.8, -12.8, -7.6, 12, 1), cylY(1.8, 7.6, 12.8, 12, 1)), T(0, 78, 0))));
  piece('wrist:yoke', 'wrist', [-184, 76], block(-29, -23, 52, 82, -5, 5, 0, 1.5).concat(
    block(23, 29, 52, 82, -5, 5, 0, 1.5), block(-29, 29, 48, 53, -5, 5, 0, 1), xf(cylX(2.6, -32, -29, 12, 1).concat(cylX(2.6, 29, 32, 12, 1)), T(0, 78, 0))));
  piece('wrist:bolts', 'wrist', [-174, 116], [0, 1, 2, 3, 4, 5, 6, 7].reduce(function (a, i) {
    var t = i / 8 * 2 * Math.PI;
    return a.concat(xf(cylZ(1.9, 3.5, 5, 6, 1), T(17.5 * Math.cos(t), 78 + 17.5 * Math.sin(t), 0)));
  }, []));

  // Palm: back plate, front plate with the knuckle bar, and the sensor pad.
  piece('palm:back', 'palm', [-196, 104], slab(([[-24, 100], [-12, 95], [0, 94], [12, 95], [24, 100], [36, 152], [33, 162], [24, 165], [-23, 165], [-33, 162], [-36, 152]]), -9, -2, 0));
  piece('palm:plate', 'palm', [-262, 2], slab(([[-19, 105], [-9, 101], [0, 100], [9, 101], [19, 105], [31, 150], [28, 158], [19, 160], [-19, 160], [-28, 158], [-30, 150]]), -2, 5, 0)
    .concat(xf(loft([onZ(rr(74, 10, 4), -7), onZ(rr(74, 10, 4), 3)], 0), T(1, 163, 0)),
      [[-24, 160], [24, 160], [-14, 110], [14, 110]].reduce(function (a, s) { return a.concat(xf(cylZ(1.6, 5, 6, 10, 1), T(s[0], s[1] - 4, 0))); }, [])));
  piece('palm:sensor', 'palm', [-246, 66], xf(slab(rr(24, 22, 5), 5, 7.5, 2).concat(slab(rr(16, 14, 4), 7.5, 8.6, 2), cylZ(3, 8.6, 9.2, 14, 1)), T(0, 133, 0)));

  // Fingers: knuckle, three links, two hinges and a pad each.
  [['index', -26, [168, 208, 234, 252], [15, 12.6, 11, 10], -9],
    ['middle', -5, [168, 213, 241, 260], [15, 12.6, 11, 10], -6],
    ['ring', 16, [168, 208, 234, 252], [15, 12.6, 11, 10], -3],
    ['little', 32, [168, 198, 218, 232], [12, 10.6, 9.7, 9], 0]].forEach(function (f) {
    var x = f[1], j = f[2], w = f[3], d = 8.5, r = [4.6, 4.2, 3.8], s = 6.5, o = f[4];
    piece('fingers:' + f[0] + '-link1', 'fingers', [o, s], link([x, 0], 0, j[0] + r[0] * 0.7, j[1] - r[1] * 0.7, w[0], w[1], d, ZC, 0));
    piece('fingers:' + f[0] + '-pip', 'fingers', [o, 2 * s], hinge([x, j[1]], 0, r[1], w[1] - 1.2, ZC));
    piece('fingers:' + f[0] + '-link2', 'fingers', [o, 3 * s], link([x, 0], 0, j[1] + r[1] * 0.7, j[2] - r[2] * 0.7, w[1], w[2], d, ZC, 0));
    piece('fingers:' + f[0] + '-dip', 'fingers', [o, 4 * s], hinge([x, j[2]], 0, r[2], w[2] - 1.2, ZC));
    piece('fingers:' + f[0] + '-link3', 'fingers', [o, 5 * s], link([x, 0], 0, j[2] + r[2] * 0.7, j[3], w[2], w[3], d, ZC, 0));
    piece('fingers:' + f[0] + '-pad', 'fingers', [o, 5 * s + 13], xf(slab(rr(w[3] - 3, 6.5, 2.6), 3.1, 5.2, 2), T(x, j[3] - 5, 0)));
    piece('fingers:' + f[0] + '-knuckle', 'fingers', [o, f[0] === 'little' ? -14 : -9], hinge([x, j[0]], 0, r[0], w[0] - 1, ZC));
  });

  // Thumb: two links on a pin, swung out from the side of the palm.
  (function () {
    var b = [-24, 119], p = [-44, 139], t = [-61, 168];
    var a1 = Math.atan2(-(p[0] - b[0]), p[1] - b[1]), l1 = Math.hypot(p[0] - b[0], p[1] - b[1]);
    var a2 = Math.atan2(-(t[0] - p[0]), t[1] - p[1]), l2 = Math.hypot(t[0] - p[0], t[1] - p[1]);
    piece('fingers:thumb-link1', 'fingers', [-4, -16], link(b, a1, -5, l1 - 3.4, 15, 13, 9, ZC, 0)
      .concat(xf(cylZ(5.6, -6, 4.5, 18, 0).concat(cylZ(1.8, 4.5, 6, 12, 1)), T(b[0], b[1], 0))));
    piece('fingers:thumb-pin', 'fingers', [-17, -7], hinge(p, a1 + (a2 - a1) / 2, 3.9, 12, ZC));
    piece('fingers:thumb-link2', 'fingers', [-10, 4], link(p, a2, 3.4, l2, 11, 9.5, 8, ZC, 0)
      .concat(xf(slab(rr(6.5, 6.5, 2.6), 3, 5.1, 2), chain(T(p[0], p[1], 0), RZ(a2), T(0, l2 - 5, 0)))));
  })();

  // The stand: a disc, a post and a clevis with the pivot pin. It does not move.
  var STAND = cylY(46, -48, -42, 40, 0).concat(
    cylY(30, -42, -40, 32, 0), cylY(7, -40, -12, 16, 1), block(-9, 9, -16, -10, -20, 20, 0, 1.5),
    block(-8, 8, -12, 8, -20, -15, 0, 3), block(-8, 8, -12, 8, 15, 20, 0, 3), cylZ(3.2, -22, 22, 14, 1));

  /* ---- compile: triangles, outline edges and a hull sample for each piece ---- */
  var COS_CREASE = Math.cos(40 * RAD);
  function compile(faces) {
    var tri = [], edges = {}, pts = {}, list = [];
    function key(p) { return Math.round(p[0] * 50) + ',' + Math.round(p[1] * 50) + ',' + Math.round(p[2] * 50); }
    faces.forEach(function (f, fi) {
      var nn = newell(f.p);
      if (Math.hypot(nn[0], nn[1], nn[2]) < 1e-6) { f.dead = true; return; }
      f.n = norm(nn);
      for (var i = 1; i < f.p.length - 1; i++) [f.p[0], f.p[i], f.p[i + 1]].forEach(function (p) { tri.push(p[0], p[1], p[2], f.n[0], f.n[1], f.n[2], f.m); });
      f.p.forEach(function (a, i) {
        var b = f.p[(i + 1) % f.p.length], ka = key(a), kb = key(b);
        pts[ka] = a;
        if (ka === kb) return;
        var k = ka < kb ? ka + '|' + kb : kb + '|' + ka;
        (edges[k] || (edges[k] = { a: a, b: b, f: [] })).f.push(fi);
      });
    });
    var ed = [];
    Object.keys(edges).forEach(function (k) {
      var e = edges[k], n1 = faces[e.f[0]].n, n2 = e.f.length > 1 ? faces[e.f[1]].n : n1;
      var hard = faces[e.f[0]].m === 4 ? -1 : e.f.length !== 2 || dot(n1, n2) < COS_CREASE ? 1 : 0;
      [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]].forEach(function (c) {
        ed.push(e.a[0], e.a[1], e.a[2], e.b[0], e.b[1], e.b[2], n1[0], n1[1], n1[2], n2[0], n2[1], n2[2], hard, c[0], c[1]);
      });
    });
    Object.keys(pts).forEach(function (k) { list.push(pts[k]); });
    return { tri: tri, ed: ed, pts: list };
  }
  var BUILT = P.map(function (p) {
    var c = compile(p.faces), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    p.pts = c.pts; p.c = centroid(c.pts);
    c.pts.forEach(function (q) { for (var k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); } });
    p.small = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) < 16;
    return c;
  });

  /* Where each piece sits in the taken-apart view, as a point in the drawing
     (440 by 360) with the arm lying down. The offset along and across the arm
     is solved from it, so the layout fits the frame and nothing lands on the
     arm. The fingers are not listed: they slide out along their own length. */
  var PLACE = {
    'palm:sensor': [226, 46], 'palm:back': [302, 47], 'palm:plate': [388, 49],
    'wrist:ring': [170, 126], 'wrist:cross': [214, 126], 'wrist:yoke': [250, 126], 'wrist:bolts': [292, 126], 'tendons:bundle': [370, 124],
    'servo:body': [158, 206], 'forearm:cover': [196, 206], 'servo:horn': [226, 202],
    'cable:run-a': [318, 206], 'cable:run-b': [360, 204]
  };
  (function () {
    var lie = mul(VIEW, RZ(-90 * RAD)), o = toScreen(lie, [0, 0, 0]), ex = sub(toScreen(lie, [1, 0, 0]), o), ey = sub(toScreen(lie, [0, 1, 0]), o);
    var det = ex[0] * ey[1] - ex[1] * ey[0];
    P.forEach(function (p) {
      var t = PLACE[p.id];
      if (!t) return;
      var h = toScreen(lie, p.c), dx = t[0] - h[0], dy = t[1] - h[1];
      p.off = [(dx * ey[1] - dy * ey[0]) / det, (ex[0] * dy - ex[1] * dx) / det];
    });
  })();
  var STAND_C = compile(STAND);

  /* ---- the loop ---- */
  // A cubic-bezier curve as a function, solved the way CSS does it.
  function bezier(c) {
    var at = function (t, a, b) { return 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t; };
    return function (x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 24; i++) { var v = at(t, c[0], c[2]); if (Math.abs(v - x) < 1e-6) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
      return at(t, c[1], c[3]);
    };
  }
  var MOVE = bezier(M ? M.curve('move') : [0.45, 0, 0.2, 1]), OUT = bezier(M ? M.curve('out') : [0.2, 0.7, 0.2, 1]);
  function seg(u, a, b, f) { return (f || MOVE)((u - a) / (b - a)); }
  function pose(sec) {
    var u = ((sec % LOOP) + LOOP) % LOOP / LOOP;
    return {
      twist: 180 * seg(u, 0.06, 0.21) + 180 * seg(u, 0.23, 0.36),
      turn: 91.4 * seg(u, 0.23, 0.365) - 1.4 * seg(u, 0.365, 0.38) - 91.2 * seg(u, 0.76, 0.865) + 1.2 * seg(u, 0.865, 0.88),
      apart: seg(u, 0.44, 0.52, OUT) - seg(u, 0.62, 0.735),
      leaders: 0.6 * (seg(u, 0.46, 0.52, OUT) - seg(u, 0.64, 0.70))
    };
  }
  function armMatrix(s) { return chain(RZ(-s.turn * RAD), RY(s.twist * RAD)); }
  function pieceMatrix(arm, p, apart) { return mul(arm, T(p.off[0] * apart, p.off[1] * apart, 0)); }
  function toScreen(mv, p) { var v = ap(mv, p); return [PX + v[0], PY - v[1], v[2]]; }

  /* ---- theme colours from the page's own custom properties ---- */
  function rgb(s) {
    s = (s || '').trim();
    if (s[0] === '#') {
      if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
      return [1, 3, 5].map(function (i) { return parseInt(s.substr(i, 2), 16) / 255; });
    }
    var m = s.match(/[\d.]+/g);
    return m ? m.slice(0, 3).map(function (v) { return +v / 255; }) : [0.5, 0.5, 0.5];
  }
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return a[i] + (b[i] - a[i]) * t; }); }
  var COL;
  function readColours() {
    var cs = getComputedStyle(stage), v = function (n) { return rgb(cs.getPropertyValue(n)); };
    var top = v('--face-top'), side = v('--face-side'), dark = v('--face-dark'), ink = v('--ink'), acc = v('--accent'), muted = v('--muted');
    var darkTheme = dot(rgb(cs.getPropertyValue('--canvas')), [0.3, 0.6, 0.1]) < 0.4;
    if (darkTheme) { dark = mix(dark, side, 0.45); side = mix(side, top, 0.3); top = mix(top, ink, 0.2); }
    COL = {
      stops: [
        [dark, side, top],
        [mix(dark, ink, darkTheme ? 0.05 : 0.45), mix(side, ink, darkTheme ? 0.12 : 0.38), mix(top, ink, darkTheme ? 0.3 : 0.2)],
        [mix(dark, acc, 0.3), mix(side, acc, 0.3), mix(top, acc, 0.22)],
        [mix(dark, ink, darkTheme ? 0.02 : 0.32), mix(side, ink, darkTheme ? 0.06 : 0.28), mix(top, ink, darkTheme ? 0.16 : 0.24)],
        [mix(dark, acc, 0.6), mix(side, acc, 0.75), mix(top, acc, 0.6)]
      ],
      edge: mix(ink, side, darkTheme ? 0.3 : 0.08),
      accent: acc, leader: muted
    };
    COL.packed = [].concat.apply([], COL.stops.map(function (st) { return [].concat(st[0], st[1], st[2]); }));
    dirty = true;
  }

  /* ---- the static drawing around the arm: centre lines and the quarter arc ---- */
  var staticG = svg.querySelector('.arm-static');
  function drawStatic() {
    if (!staticG) return;
    var line = function (pts, cls) {
      var e = document.createElementNS(NS, 'polyline');
      e.setAttribute('points', pts.map(function (p) { var s = toScreen(VIEW, p); return s[0].toFixed(1) + ',' + s[1].toFixed(1); }).join(' '));
      if (cls) e.setAttribute('class', cls);
      staticG.append(e);
    };
    staticG.replaceChildren();
    line([[0, -54, 0], [0, 286, 0]], 'cl');
    line([[0, 0, 0], [312, 0, 0]], 'cl');
    var arc = [];
    for (var a = 0; a <= 90; a += 3) arc.push([272 * Math.sin(a * RAD), 272 * Math.cos(a * RAD), 0]);
    line(arc, 'arc');
    for (a = 15; a < 90; a += 15) line([[266 * Math.sin(a * RAD), 266 * Math.cos(a * RAD), 0], [278 * Math.sin(a * RAD), 278 * Math.cos(a * RAD), 0]]);
  }

  /* ---- hit areas: one outline per piece, inside its part's focusable group ---- */
  var hitPaths = {};
  svg.querySelectorAll('.arm-piece').forEach(function (el) { hitPaths[el.getAttribute('data-piece')] = el; });
  P.forEach(function (p) {
    var step = Math.max(1, Math.floor(p.pts.length / 60));
    p.sample = p.pts.filter(function (_, i) { return i % step === 0; });
  });
  function hull(pts) {
    pts.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var crossZ = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); };
    var lo = [], hi = [];
    pts.forEach(function (p) { while (lo.length > 1 && crossZ(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); });
    for (var i = pts.length - 1; i >= 0; i--) { var p = pts[i]; while (hi.length > 1 && crossZ(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    return lo.slice(0, -1).concat(hi.slice(0, -1));
  }
  function updateHits(s) {
    var arm = mul(VIEW, armMatrix(s));
    P.forEach(function (p) {
      var el = hitPaths[p.id];
      if (!el) return;
      var mv = pieceMatrix(arm, p, s.apart), h = hull(p.sample.map(function (q) { return toScreen(mv, q); }));
      el.setAttribute('d', 'M' + h.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z');
    });
  }

  /* ---- highlight the part being read: each part's tint eases in and out on
     the quick token, and only asks for frames while it is changing ---- */
  var hiPart = null, glow = {}, glowAt = 0;
  function stepGlow() {
    var now = performance.now(), q = M ? M.ms('quick') : 160, dt = glowAt ? now - glowAt : 0, moving = false;
    glowAt = now;
    ['fingers', 'palm', 'wrist', 'forearm', 'servo', 'cable', 'tendons'].forEach(function (k) {
      var to = k === hiPart ? 1 : 0, v = glow[k] || 0;
      v = q > 0 ? (to > v ? Math.min(to, v + dt / q) : Math.max(to, v - dt / q)) : to;
      glow[k] = v;
      if (v !== to) moving = true;
    });
    return moving;
  }
  function fading() {
    return ['fingers', 'palm', 'wrist', 'forearm', 'servo', 'cable', 'tendons'].some(function (k) { return (glow[k] || 0) !== (k === hiPart ? 1 : 0); });
  }
  svg.querySelectorAll('[data-part]').forEach(function (g) {
    var on = function () { hiPart = g.getAttribute('data-part'); kick(); };
    var off = function () { if (hiPart === g.getAttribute('data-part')) hiPart = null; kick(); };
    g.addEventListener('pointerenter', on); g.addEventListener('focus', on); g.addEventListener('click', on);
    g.addEventListener('pointerleave', off); g.addEventListener('blur', off);
  });

  /* ---- WebGL renderer ---- */
  var gl = null, R = null;
  var VS_FACE = 'attribute vec3 aP;attribute vec3 aN;attribute float aM;uniform mat4 uMV;uniform mat4 uP;uniform mat3 uNM;varying vec3 vN;varying float vM;' +
    'void main(){vN=uNM*aN;vM=aM;gl_Position=uP*uMV*vec4(aP,1.0);}';
  var FS_FACE = 'precision mediump float;varying vec3 vN;varying float vM;uniform vec3 uL;uniform vec3 uS[15];uniform vec3 uAcc;uniform float uHi;' +
    'void main(){vec3 n=normalize(vN);float k=0.08+0.84*max(dot(n,uL),0.0);vec3 a;vec3 b;vec3 c;' +
    'if(vM<0.5){a=uS[0];b=uS[1];c=uS[2];}else if(vM<1.5){a=uS[3];b=uS[4];c=uS[5];}else if(vM<2.5){a=uS[6];b=uS[7];c=uS[8];}else if(vM<3.5){a=uS[9];b=uS[10];c=uS[11];}else{a=uS[12];b=uS[13];c=uS[14];}' +
    'vec3 col=k<0.5?mix(a,b,k*2.0):mix(b,c,k*2.0-1.0);gl_FragColor=vec4(mix(col,uAcc,uHi*0.28),1.0);}';
  var VS_EDGE = 'attribute vec3 aA;attribute vec3 aB;attribute vec3 aN1;attribute vec3 aN2;attribute vec3 aE;uniform mat4 uMV;uniform mat4 uP;uniform mat3 uNM;uniform vec2 uVP;uniform float uW;' +
    'void main(){vec3 n1=uNM*aN1;vec3 n2=uNM*aN2;bool f1=n1.z>0.0;bool f2=n2.z>0.0;bool draw=aE.x>-0.5&&((aE.x>0.5&&(f1||f2))||(f1!=f2));' +
    'vec4 a=uP*uMV*vec4(aA,1.0);vec4 b=uP*uMV*vec4(aB,1.0);vec2 d=(b.xy-a.xy)*uVP;float l=length(d);vec2 dir=l>1e-4?d/l:vec2(1.0,0.0);' +
    'vec4 p=aE.y<0.5?a:b;p.xy+=(vec2(-dir.y,dir.x)*aE.z+dir*(aE.y<0.5?-1.0:1.0))*uW*2.0/uVP;p.z-=0.0015;gl_Position=draw?p:vec4(2.0,2.0,2.0,1.0);}';
  var FS_FLAT = 'precision mediump float;uniform vec4 uC;void main(){gl_FragColor=uC;}';
  var VS_LEAD = 'attribute vec3 aC;attribute vec3 aO;attribute vec2 aE;uniform mat4 uMV;uniform mat4 uP;uniform vec2 uVP;uniform float uW;uniform float uT;varying float vD;' +
    'void main(){vec4 a=uP*uMV*vec4(aC,1.0);vec4 b=uP*uMV*vec4(aC+aO*uT,1.0);vec2 d=(b.xy-a.xy)*uVP*0.5;float l=length(d);vec2 dir=l>1e-4?d/l:vec2(1.0,0.0);' +
    'vec4 p=aE.x<0.5?a:b;vD=aE.x*l;p.xy+=vec2(-dir.y,dir.x)*aE.y*uW*2.0/uVP;p.z-=0.003;gl_Position=p;}';
  var FS_LEAD = 'precision mediump float;uniform vec4 uC;uniform float uDash;varying float vD;void main(){if(mod(vD,uDash*3.2)>uDash)discard;gl_FragColor=uC;}';

  function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  function program(vs, fs, attrs) {
    var p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    attrs.forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('arm shader');
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i), name = info.name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
    return { p: p, u: u, n: attrs.length };
  }
  function buffer(list) {
    var all = [], ranges = [], stride = list.stride;
    list.items.forEach(function (arr) { ranges.push([all.length / stride, arr.length / stride]); for (var i = 0; i < arr.length; i++) all.push(arr[i]); });
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all), gl.STATIC_DRAW);
    return { b: b, ranges: ranges, count: all.length / stride };
  }
  function bind(buf, layout, stride) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.b);
    var off = 0;
    for (var i = 0; i < 6; i++) gl.disableVertexAttribArray(i);
    layout.forEach(function (size, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, off * 4); off += size; });
  }
  function initGL() {
    try {
      gl = canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
    } catch (e) { gl = null; }
    if (!gl) return false;
    try {
      var lead = [];
      P.forEach(function (p) {
        if (!p.off[0] && !p.off[1]) return;
        [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]].forEach(function (c) { lead.push(p.c[0], p.c[1], p.c[2], p.off[0], p.off[1], 0, c[0], c[1]); });
      });
      R = {
        face: program(VS_FACE, FS_FACE, ['aP', 'aN', 'aM']),
        edge: program(VS_EDGE, FS_FLAT, ['aA', 'aB', 'aN1', 'aN2', 'aE']),
        lead: program(VS_LEAD, FS_LEAD, ['aC', 'aO', 'aE']),
        tri: buffer({ stride: 7, items: BUILT.map(function (b) { return b.tri; }).concat([STAND_C.tri]) }),
        ed: buffer({ stride: 15, items: BUILT.map(function (b) { return b.ed; }).concat([STAND_C.ed]) }),
        ld: buffer({ stride: 8, items: [lead] })
      };
    } catch (e) { gl = null; return false; }
    return true;
  }

  var PROJ = [1 / (W / 2), 0, 0, 0, 0, 1 / (H / 2), 0, 0, 0, 0, -1 / ZR, 0, (PX - W / 2) / (W / 2), (H / 2 - PY) / (H / 2), 0, 1];
  var LIGHT = norm([-0.5, 0.75, 0.43]);
  function nm(m) { return [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]; }
  var dpr = 1;
  function drawGL(s) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    var arm = mul(VIEW, armMatrix(s)), mvs = P.map(function (p) { return pieceMatrix(arm, p, s.apart); }).concat([VIEW]);
    var parts = P.map(function (p) { return p.part; }).concat(['stand']), vp = [canvas.width, canvas.height];

    var f = R.face; gl.useProgram(f.p); bind(R.tri, [3, 3, 1], 7);
    gl.uniformMatrix4fv(f.u.uP, false, PROJ); gl.uniform3fv(f.u.uL, LIGHT);
    gl.uniform3fv(f.u.uS, COL.packed);
    gl.uniform3fv(f.u.uAcc, COL.accent);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    R.tri.ranges.forEach(function (r, i) {
      gl.uniformMatrix4fv(f.u.uMV, false, mvs[i]); gl.uniformMatrix3fv(f.u.uNM, false, nm(mvs[i]));
      gl.uniform1f(f.u.uHi, glow[parts[i]] || 0);
      gl.drawArrays(gl.TRIANGLES, r[0], r[1]);
    });
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.disable(gl.CULL_FACE);
    var e = R.edge; gl.useProgram(e.p); bind(R.ed, [3, 3, 3, 3, 3], 15);
    gl.uniformMatrix4fv(e.u.uP, false, PROJ); gl.uniform2fv(e.u.uVP, vp); gl.uniform1f(e.u.uW, 0.55 * dpr);
    R.ed.ranges.forEach(function (r, i) {
      if (!LEVEL.outlines && i < P.length && P[i].small) return;
      gl.uniformMatrix4fv(e.u.uMV, false, mvs[i]); gl.uniformMatrix3fv(e.u.uNM, false, nm(mvs[i]));
      gl.uniform4fv(e.u.uC, mix(COL.edge, COL.accent, glow[parts[i]] || 0).concat(1));
      gl.drawArrays(gl.TRIANGLES, r[0], r[1]);
    });

    if (s.leaders > 0.004 && R.ld.count) {
      var l = R.lead; gl.useProgram(l.p); bind(R.ld, [3, 3, 2], 8);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.uniformMatrix4fv(l.u.uP, false, PROJ); gl.uniformMatrix4fv(l.u.uMV, false, arm);
      gl.uniform2fv(l.u.uVP, vp); gl.uniform1f(l.u.uW, 0.45 * dpr); gl.uniform1f(l.u.uT, s.apart); gl.uniform1f(l.u.uDash, 2.2 * dpr);
      gl.uniform4fv(l.u.uC, scl(COL.leader, s.leaders).concat(s.leaders));
      gl.drawArrays(gl.TRIANGLES, 0, R.ld.count);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
  }

  /* ---- fallback without WebGL: the same meshes, sorted back to front ---- */
  var ctx2d = null;
  function css(c, a) { return 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + (a == null ? 1 : a) + ')'; }
  function draw2D(s) {
    var c = ctx2d, k = canvas.width / W;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.setTransform(k, 0, 0, k, 0, 0);
    c.lineJoin = 'round'; c.lineWidth = 0.6 / (k / dpr);
    var arm = mul(VIEW, armMatrix(s)), all = [];
    P.map(function (p) { return { f: p.faces, mv: pieceMatrix(arm, p, s.apart), hi: (glow[p.part] || 0) > 0.5 }; })
      .concat([{ f: STAND, mv: VIEW }]).forEach(function (g) {
        var r = nm(g.mv);
        g.f.forEach(function (f) {
          if (f.dead || !f.n) return;
          var n = [r[0] * f.n[0] + r[3] * f.n[1] + r[6] * f.n[2], r[1] * f.n[0] + r[4] * f.n[1] + r[7] * f.n[2], r[2] * f.n[0] + r[5] * f.n[1] + r[8] * f.n[2]];
          if (n[2] <= 0) return;
          var sp = f.p.map(function (p) { return toScreen(g.mv, p); }), z = 0;
          sp.forEach(function (q) { z += q[2]; });
          var kk = 0.08 + 0.84 * Math.max(dot(n, LIGHT), 0), st = COL.stops[f.m];
          var col = kk < 0.5 ? mix(st[0], st[1], kk * 2) : mix(st[1], st[2], kk * 2 - 1);
          all.push({ z: z / sp.length, sp: sp, col: g.hi ? mix(col, COL.accent, 0.28) : col, hi: g.hi });
        });
      });
    all.sort(function (a, b) { return a.z - b.z; });
    all.forEach(function (f) {
      c.beginPath(); f.sp.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); c.closePath();
      c.fillStyle = c.strokeStyle = css(f.col); c.fill(); c.stroke();
    });
  }

  /* ---- size, timing and the frame loop ---- */
  var mode = 'none';
  /* Frame budget. The arm draws only when its picture changes, so the holds in
     the loop cost nothing; at most 30 frames a second on a touch screen (60 with
     a mouse); and if its frames run long on this device it steps down, in order:
     pixel ratio, then the small outlines, then the frame rate. It never steps
     back up during a visit, so it cannot see-saw. */
  var touch = matchMedia('(pointer: coarse)').matches;
  var LEVELS = [
    { dpr: 2, outlines: true, fps: touch ? 30 : 60 },
    { dpr: 1.5, outlines: true, fps: 30 },
    { dpr: 1, outlines: true, fps: 30 },
    { dpr: 1, outlines: false, fps: 24 },
    { dpr: 1, outlines: false, fps: 20 }
  ];
  var level = 0, LEVEL = LEVELS[0], cost = 0, slow = 0, drawn = 0, skipped = 0, same = 0, lastKey = '', dirty = true, lastDraw = 0;
  var BUDGET = 6; // ms of script per drawn frame
  function measure(ms, gap) {
    cost = cost ? cost * 0.85 + ms * 0.15 : ms;
    // Late frames (the page could not keep up) count as slow as well.
    if (cost > BUDGET || gap > 2.2 * (1000 / LEVEL.fps)) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 12 && level < LEVELS.length - 1) {
      level++; LEVEL = LEVELS[level]; slow = 0; cost = 0;
      resize(); dirty = true;
    }
  }
  function resize() {
    var r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, LEVEL.dpr);
    dirty = true;
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  var clock = 0, last = 0, held = null, raf = 0, visible = true, frame = 0;
  function render(now) {
    stepGlow();
    var s = pose(held != null ? held : (reduced.matches ? 0 : clock));
    if (reduced.matches && held == null) { s.apart = 0; s.leaders = 0; }
    var key = [s.twist, s.turn, s.apart, s.leaders].map(function (v) { return v.toFixed(3); }).join() + '|' + JSON.stringify(glow);
    if (key === lastKey && !dirty && held == null) { skipped++; same++; return s; }
    same = 0;
    if (now && held == null && !dirty && now - lastDraw < 1000 / LEVEL.fps - 2) { skipped++; return s; }
    var t0 = performance.now(), gap = lastDraw && now ? now - lastDraw : 0;
    lastKey = key; dirty = false; lastDraw = now || t0; drawn++;
    if (mode === 'gl') drawGL(s); else if (mode === '2d') draw2D(s);
    if (frame++ % 3 === 0 || held != null || reduced.matches) updateHits(s);
    if (now && held == null) measure(performance.now() - t0, gap);
    return s;
  }
  function tick(now) {
    raf = 0;
    if (last) clock += Math.min(0.1, (now - last) / 1000);
    last = now;
    render(now);
    if (running() || fading()) raf = requestAnimationFrame(tick);
    if (!running()) last = 0;
    if (!fading()) glowAt = 0;
  }
  // The arm also holds still while its tab is fading out.
  function running() { return visible && !document.hidden && !reduced.matches && held == null && mode !== 'none' && !stage.closest('.tab-out, .tab-parked'); }
  function kick() {
    if (mode === 'none') return;
    if (running() || fading()) { if (!raf) raf = requestAnimationFrame(tick); }
    else if (!stage.closest('.tab-out, .tab-parked') && stage.offsetParent !== null) render();
  }

  function start() {
    resize();
    if (initGL()) mode = 'gl';
    else if ((ctx2d = canvas.getContext('2d'))) mode = '2d';
    readColours(); drawStatic();
    stage.classList.add('is-solid');
    kick();
  }
  start();

  new ResizeObserver(function () { resize(); kick(); }).observe(canvas);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; kick(); }).observe(stage);
  document.addEventListener('visibilitychange', kick);
  // A tab change (Home parked, shown, or fading) is not something the
  // visibility observer can see, so it says so itself.
  document.addEventListener('tabchange', kick);
  new MutationObserver(kick).observe(document.querySelector('main') || document.body, { attributes: true, attributeFilter: ['class'] });
  reduced.addEventListener && reduced.addEventListener('change', kick);
  var recolour = function () { readColours(); kick(); };
  new MutationObserver(recolour).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolour);
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); mode = 'none'; });
  canvas.addEventListener('webglcontextrestored', function () { if (initGL()) { mode = 'gl'; dirty = true; kick(); } });

  /* Hook for the local check suite: hold the loop at a time, or let it run. */
  window.__arm = {
    seek: function (sec) { held = sec; return render(); },
    run: function () { held = null; kick(); },
    mode: function () { return mode; },
    // True while nothing moves: the arm is off screen, paused, or in a hold.
    still: function () { return !running() || same > 6; },
    stats: function () { return { drawn: drawn, skipped: skipped, level: level, dpr: dpr, fps: LEVEL.fps, outlines: LEVEL.outlines, cost: +cost.toFixed(2) }; },
    level: function (n) { level = Math.max(0, Math.min(LEVELS.length - 1, n)); LEVEL = LEVELS[level]; resize(); kick(); return level; },
    info: function () {
      var s = pose(held != null ? held : clock), arm = mul(VIEW, armMatrix(s));
      if (reduced.matches && held == null) { s.apart = 0; s.leaders = 0; }
      var box = function (pts, mv) {
        var b = [1e9, 1e9, -1e9, -1e9];
        pts.forEach(function (q) { var p = toScreen(mv, q); b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); });
        return b;
      };
      var pieces = P.map(function (p) { return { id: p.id, part: p.part, off: p.off, box: box(p.pts, pieceMatrix(arm, p, s.apart)), home: box(p.pts, arm) }; });
      return { pose: s, pieces: pieces, stand: box(STAND_C.pts, VIEW) };
    }
  };
})();
