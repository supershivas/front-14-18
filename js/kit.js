/* La boîte à outils des objets : tout se bâtit dans un repère local (x en long, z en
   travers, y en haut), une fois en volume (out.mesh), une fois en traits. */
import { h2, clamp, TAU } from './outils.js?v=1.3.0';
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// des lettres d'un trait, dans une case de 4 × 6
const L = { A: '0,0 2,6 4,0|1,2 3,2', B: '0,0 0,6 3,6 3,3.4 0,3.2 4,3 4,0 0,0', C: '4,5 3,6 1,6 0,4 0,2 1,0 3,0 4,1', D: '0,0 0,6 2.5,6 4,4 4,2 2.5,0 0,0', E: '4,0 0,0 0,6 4,6|0,3 3,3', F: '0,0 0,6 4,6|0,3 3,3', G: '4,5 3,6 1,6 0,4 0,2 1,0 4,0 4,3 2.4,3', H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '2,0 2,6', J: '3,6 3,1 2,0 .6,.6', K: '0,0 0,6|4,6 0,3 4,0', L: '0,6 0,0 4,0', M: '0,0 0,6 2,2 4,6 4,0', N: '0,0 0,6 4,0 4,6', O: '1,0 0,2 0,4 1,6 3,6 4,4 4,2 3,0 1,0', P: '0,0 0,6 3.4,6 4,4.6 3.4,3 0,3', Q: '1,0 0,2 0,4 1,6 3,6 4,4 4,2 3,0 1,0|2.5,1.5 4.3,-.6', R: '0,0 0,6 3.4,6 4,4.6 3.4,3 0,3|2,3 4,0', S: '4,5 3,6 1,6 0,4.6 4,1.6 3,0 1,0 0,1', T: '2,0 2,6|0,6 4,6', U: '0,6 0,1.4 1,0 3,0 4,1.4 4,6', V: '0,6 2,0 4,6', W: '0,6 1,0 2,4 3,0 4,6', X: '0,0 4,6|0,6 4,0', Y: '2,0 2,3 0,6|2,3 4,6', Z: '0,6 4,6 0,0 4,0', 0: '1,0 0,2 0,4 1,6 3,6 4,4 4,2 3,0 1,0', 1: '.8,4.6 2,6 2,0', 2: '0,5 1,6 3,6 4,4.6 0,0 4,0', 3: '0,6 4,6 2,3.6 4,2 3,0 0,.4', 4: '3,0 3,6 0,2 4,2', 5: '4,6 .6,6 .4,3.4 3,3.6 4,2 3,0 0,.4', 6: '3.6,6 1,4 0,2 1,0 3,0 4,1.6 3,3 .4,2.6', 7: '0,6 4,6 1.4,0', 8: '2,3.2 .4,4.6 2,6 3.6,4.6 2,3.2 4,1.6 2,0 0,1.6 2,3.2', 9: '4,4 1,3 0,4.6 1,6 3,6 4,4 3,0', '-': '.8,3 3.2,3', "'": '2,6 1.6,4.6', '.': '1.8,0 2.2,.3' };
const GL = Object.fromEntries(Object.entries(L).map(([c, s]) => [c, s.split('|').map(p => p.split(' ').map(q => q.split(',').map(Number)))]));

export function kit(out, o, ry, bend = p => p) {
  const c = Math.cos(ry), s = Math.sin(ry), W = p => { const q = bend(p); return [o[0] + q[0] * c + q[2] * s, o[1] + q[1], o[2] - q[0] * s + q[2] * c]; };
  const M = out.mesh, vis = out.lod, k = {
    W, M, lod: vis, out,
    line: (pts, w = 1) => { if (!M) out.line(pts.map(W), w); },
    face(pts, ink = 0.3, kind = 6, w = 0.9, two = true) { const q = pts.map(W); if (M) for (let i = 1; i < q.length - 1; i++) out.tri(q[0], q[i], q[i + 1], null, ink, kind); else if (w) out.line([...q, q[0]], w); void two; },
    // une boîte posée sur (x, y, z)
    box(x, y, z, w, h, d, ink = 0.3, { flare = 0, kind = 6, rz = 0, ry: r2 = 0, rx = 0, lw = 0.9, top = ink * 0.6 } = {}) {
      const cr = Math.cos(rz), sr = Math.sin(rz), c2 = Math.cos(r2), s2 = Math.sin(r2), cx = Math.cos(rx), sx = Math.sin(rx);
      const P = (a, b, e) => { const f = 1 + flare * b, px = a * w / 2 * f, py0 = b * h, pz0 = e * d / 2 * f, py = py0 * cx - pz0 * sx, pz = py0 * sx + pz0 * cx, qx = px * cr - py * sr, qy = px * sr + py * cr; return W([x + qx * c2 + pz * s2, y + qy, z - qx * s2 + pz * c2]); };
      const V = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]].map(v => P(...v)), mid = V.reduce((a, b) => add(a, b, 0.125), [0, 0, 0]);
      if (M) for (const [a, b, d2, e, i] of [[0, 1, 5, 4, ink], [2, 3, 7, 6, ink], [1, 2, 6, 5, ink], [3, 0, 4, 7, ink], [4, 5, 6, 7, top], [0, 1, 2, 3, ink]]) out.quad(V[a], V[b], V[d2], V[e], sub(mix(V[a], V[d2], 0.5), mid), i, kind);
      else if (lw) for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) out.line([V[a], V[b]], lw);
    },
    // une perche carrée entre deux points ; de loin, un simple trait
    beam(a, b, t = 1.2, ink = 0.4, w = 0.9, kind = 6) {
      a = W(a); b = W(b); const u = unit(sub(b, a)), p = unit(cross(u, Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])).map(v => v * t / 2), q = cross(u, p), at = (o2, i, j) => add(add(o2, p, i), q, j), R = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      if (M) for (let i = 0; i < 4; i++) { const A = R[i], B = R[(i + 1) % 4]; out.quad(at(a, ...A), at(a, ...B), at(b, ...B), at(b, ...A), add([0, 0, 0].map((_, m) => p[m] * (A[0] + B[0])), q, A[1] + B[1]), ink, kind); }
      else if (t < 2.4 && vis < 2) out.line([a, b], w * 1.2); else for (const A of R) out.line([at(a, ...A), at(b, ...A)], w);
    },
    // une nappe lisse : des rangées de points
    nappe(P, wrap, ink = 0.2, kind = 14) {
      if (!M) return; const Q = P.map(r => r.map(W)), m = Q.length, n = Q[0].length, mid = Q.map(r => r.reduce((a, b) => add(a, b, 1 / n), [0, 0, 0])); let sg = 0;
      const enc = typeof ink === 'function' ? i => ink((i + 0.5) / (m - 1)) : () => ink, N = Q.map((r, i) => r.map((p, j) => { let v = cross(sub(r[wrap ? (j + 1) % n : Math.min(n - 1, j + 1)], r[wrap ? (j + n - 1) % n : Math.max(0, j - 1)]), sub(Q[Math.min(m - 1, i + 1)][j], Q[Math.max(0, i - 1)][j])); v = Math.hypot(...v) < 1e-7 ? unit(sub(p, mid[Math.min(m - 2, Math.max(1, i))])) : unit(v); sg += dot(v, sub(p, mid[i])); return v; })), f = sg < 0 && wrap ? -1 : 1;
      for (const r of N) for (const v of r) { v[0] *= f; v[1] *= f; v[2] *= f; }
      for (let i = 0; i < m - 1; i++) for (let j = 0; j < (wrap ? n : n - 1); j++) { const l = (j + 1) % n; out.tri3(Q[i][j], Q[i][l], Q[i + 1][l], N[i][j], N[i][l], N[i + 1][l], enc(i), kind); out.tri3(Q[i][j], Q[i + 1][l], Q[i + 1][j], N[i][j], N[i + 1][l], N[i + 1][j], enc(i), kind); }
    },
    // un boudin le long d'un chemin ; R = rayon ou fonction de t
    tube(path, R, { ink = 0.3, kind = 14, n = 8, m = 0, cap = true, plat = 1 } = {}) {
      if (!M) return; const r = typeof R === 'function' ? R : () => R; if (vis < 2) { n = 5; m = Math.min(m, 3); }
      const C = m ? Array.from({ length: m + 1 }, (_, i) => cat(path, i / m)) : path, P = []; let ax = [0.13, 1, 0.08];
      C.forEach((p, i) => { const d = unit(sub(C[Math.min(C.length - 1, i + 1)], C[Math.max(0, i - 1)])); let a = sub(ax, d.map(v => v * dot(ax, d))); a = Math.hypot(...a) < 0.05 ? unit(cross(d, [1, 0.1, 0.2])) : unit(a); ax = a; const b = cross(d, a), q = r(i / (C.length - 1)), ring = (e, f) => P.push(Array.from({ length: n }, (_, j) => { const t = j / n * TAU; return add(add(add(p, d, f), a, Math.cos(t) * e * plat), b, Math.sin(t) * e); })); if (i === 0 && cap) ring(0.01, -q * 0.25); ring(q, 0); if (i === C.length - 1 && cap) ring(0.01, q * 0.25); });
      k.nappe(P, true, ink, kind);
    },
    // un geste : un seul trait, épais au départ, effilé au bout ; r = sa demi-largeur, jeu = ce qu'il peut traverser
    geste: (pts, r, jeu = 30) => { if (!M) out.geste(pts.map(W), r, jeu); },
    // un cylindre à arêtes franches, entre deux points
    cyl(a, b, r0, r1 = r0, { ink = 0.4, kind = 13, n = 12, lw = 1, fond = ink } = {}) {
      if (vis < 2) n = Math.min(n, 7); const u = unit(sub(b, a)), p = unit(cross(u, Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), q = cross(u, p), at = (c2, r, t) => add(add(c2, p, Math.cos(t) * r), q, Math.sin(t) * r), R2 = (c2, r) => Array.from({ length: n }, (_, i) => at(c2, r, i / n * TAU));
      if (M) { k.nappe([R2(a, r0), R2(b, r1)], true, ink, kind); for (const [c2, r, g] of [[a, r0, -1], [b, r1, 1]]) { const K = R2(c2, r).map(W), m = W(c2); for (let i = 0; i < n; i++) out.tri(m, K[i], K[(i + 1) % n], sub(W(add(c2, u, g)), m), fond, kind); } return; }
      if (!lw) return; for (const [c2, r] of [[a, r0], [b, r1]]) if (r > 0.3) out.line(Array.from({ length: 21 }, (_, i) => W(at(c2, r, i / 20 * TAU))), lw);
      // les deux génératrices qu'on voit de profil
      const m = W(mix(a, b, 0.5)), e = out.oeil ? sub(out.oeil, m) : [0, 0, 1], U = unit(sub(W(b), W(a))), l = cross(U, unit(e)); if (Math.hypot(...l) > 0.1) { const f = unit(l); for (const g of [-1, 1]) out.line([add(W(a), f, g * r0), add(W(b), f, g * r1)], lw); }
    },
    // un profil (x, y) étiré entre z0 et z1 : coques de chars, joues, cercueils
    prisme(F, z0, z1, ink = 0.35, { kind = 13, lw = 1.1, top = ink * 0.7 } = {}) {
      const ar = F.reduce((s2, p, i) => { const q = F[(i + 1) % F.length]; return s2 + p[0] * q[1] - q[0] * p[1]; }, 0); if (ar < 0) F = [...F].reverse();
      if (M) { for (const [z, g] of [[Math.min(z0, z1), -1], [Math.max(z0, z1), 1]]) { const n = sub(W([0, 0, g]), W([0, 0, 0])); for (const t of oreilles(F)) out.tri(...t.map(i => W([F[i][0], F[i][1], z])), n, ink, kind); } F.forEach((p, i) => { const q = F[(i + 1) % F.length], n = [q[1] - p[1], p[0] - q[0], 0]; out.quad(W([p[0], p[1], z0]), W([q[0], q[1], z0]), W([q[0], q[1], z1]), W([p[0], p[1], z1]), sub(W(n), W([0, 0, 0])), n[1] > 0.7 * Math.hypot(...n) ? top : ink, kind); }); return; }
      for (const z of [z0, z1]) out.line2([...F, F[0]].map(p => W([p[0], p[1], z])), lw); F.forEach((p, i) => { const a = F[(i + F.length - 1) % F.length], b = F[(i + 1) % F.length], u = unit([p[0] - a[0], p[1] - a[1], 0]), v = unit([b[0] - p[0], b[1] - p[1], 0]); if (dot(u, v) < 0.93) out.line([W([p[0], p[1], z0]), W([p[0], p[1], z1])], lw * 0.9); });
    },
    rivets(a, b, n, w = 1) { if (M || vis < 2) return; for (let i = 0; i <= n; i++) { const p = mix(a, b, i / n); k.line([[p[0] - 0.25, p[1], p[2]], [p[0] + 0.25, p[1] + 0.2, p[2]]], 1.5 * w); } },
    // une roue à rais, dans le plan x-y
    wheel(x, y, z, r, { rais = 12, ink = 0.42, ep = 1.6 } = {}) {
      const N = vis > 1 ? 20 : 10, P = (a, q, e) => [x + Math.cos(a) * q, y + Math.sin(a) * q, z + e], t = r > 9 ? 1.7 : 1.2, h = ep / 2;
      if (M) for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU, m = (a + b) / 2, d = (g, zz) => sub(W([Math.cos(m) * g, Math.sin(m) * g, zz]), W([0, 0, 0])), Q = (r0, e0, r1, e1, nn) => out.quad(W(P(a, r0, e0)), W(P(b, r0, e0)), W(P(b, r1, e1)), W(P(a, r1, e1)), nn, ink, 6); Q(r - t, h, r, h, d(0, 1)); Q(r - t, -h, r, -h, d(0, -1)); Q(r, -h, r, h, d(1, 0)); Q(r - t, -h, r - t, h, d(-1, 0)); }
      else { const ring = (q, e) => k.line(Array.from({ length: 25 }, (_, i) => P(i / 24 * TAU, q, e)), 1); ring(r, h); if (vis > 0) { ring(r, -h); ring(r - t, h); ring(r * 0.2, h + 1); } }
      if (vis > 0) for (let i = 0; i < rais; i++) { const a = (i + 0.3) / rais * TAU; k.beam(P(a, r * 0.14, 0), P(a, r - t, 0), 0.8, 0.45, 0.8); } k.cyl([x, y, z - ep], [x, y, z + ep], r * 0.17, r * 0.17, { n: 8 });
    },
    // un sac de terre
    sac(x, y, z, l, h, d, ry2 = 0, sd = 0) {
      if (!M) { if (vis < 2) return; const c2 = Math.cos(ry2), s2 = Math.sin(ry2), P = (a, b, e) => [x + a * c2 + e * s2, y + b, z - a * s2 + e * c2]; for (const e of [-1, 1]) { k.line([0, 1, 2, 3, 4].map(i => P((i / 4 - 0.5) * l * 0.8, h * (0.42 + 0.12 * h2(sd, i, 7)), e * d * 0.52)), 0.55); k.line([P(l * 0.34, h * 0.86, e * d * 0.46), P(l * 0.3, h * 0.5, e * d * 0.52), P(l * 0.35, h * 0.16, e * d * 0.48)], 0.55); } return; } const c2 = Math.cos(ry2), s2 = Math.sin(ry2), f = 0.9 + 0.2 * h2(sd, 1, 5), T = [[-1, 0.25], [-0.86, 0.78], [-0.3, 1], [0.35, 1], [0.88, 0.76], [1, 0.25]];
      k.nappe(T.map(([t, q], i) => Array.from({ length: 7 }, (_, j) => { const a = j / 7 * TAU, co = Math.cos(a), si = Math.sin(a), px = t * l / 2, pz = Math.sign(co) * Math.abs(co) ** 0.55 * d / 2 * q * f, py = h / 2 + Math.sign(si) * Math.abs(si) ** 0.55 * h / 2 * q + 0.5 * Math.sin(i * 2 + sd); return [x + px * c2 + pz * s2, y + py, z - px * s2 + pz * c2]; })), true, 0.1 + 0.16 * h2(sd, 2, 5), 14);
    },
    // une boule bosselée : feuillage, fumée, terre soulevée
    boule(p, r, { ink = 0.1, kind = 12, sd = 0, bos = 0.22, sy = 1, n = 0 } = {}) {
      if (!M) return; const a = n || (vis > 1 ? 16 : vis ? 11 : 8), m = Math.max(4, Math.round(a * 0.6)), q0 = sd * 1.7; k.nappe(Array.from({ length: m + 1 }, (_, i) => { const f = -Math.PI / 2 + Math.PI * i / m; return Array.from({ length: a }, (_, j) => { const g = j / a * TAU, w = r * (1 + bos * (Math.sin(g * 3 + q0 + i) * 0.5 + Math.sin(g * 2 - q0 * 2 + f * 5) * 0.6 + (kind === 11 ? 0.55 * Math.sin(g * 5 + f * 9 + q0 * 3) : 0))); return [p[0] + Math.cos(f) * Math.cos(g) * w, p[1] + Math.sin(f) * w * sy, p[2] + Math.cos(f) * Math.sin(g) * w]; }); }), true, ink, kind);
    },
    /* un mur percé : L × H, épaisseur t, dressé dans le plan x-y à z. plein(u, v) dit où
       il reste de la pierre ; les bords cassés sont irréguliers. */
    mur(L2, H, t, plein, { pas = 9, ink = 0.08, kind = 1, z = 0, x0 = -L2 / 2, y0 = 0, sd = 1, joints = 1, lisse = false } = {}) {
      const nu = Math.max(1, Math.round(L2 / pas)), nv = Math.max(1, Math.round(H / pas)), du = L2 / nu, dv = H / nv, on = new Uint8Array((nu + 2) * (nv + 2)), I = (i, j) => (j + 1) * (nu + 2) + i + 1;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) on[I(i, j)] = plein((i + 0.5) * du, (j + 0.5) * dv, i, j) ? 1 : 0;
      const V = (i, j, e) => { const b = !lisse && i > 0 && i < nu && j > 0, g = b && !(on[I(i, j)] && on[I(i - 1, j)] && on[I(i, j - 1)] && on[I(i - 1, j - 1)]) ? 1 : 0; return [x0 + i * du + g * (h2(i, j, sd) - 0.5) * du * 0.55, y0 + j * dv + g * (h2(i, j, sd + 1) - 0.5) * dv * 0.6, z + e * t / 2]; };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        if (!on[I(i, j)]) continue; const C2 = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        if (M) for (const e of [-1, 1]) out.quad(...C2.map(p => W(V(...p, e))), sub(W([0, 0, e]), W([0, 0, 0])), ink, kind);
        [[i, j - 1, 0, 1, 0, -1], [i + 1, j, 1, 2, 1, 0], [i, j + 1, 2, 3, 0, 1], [i - 1, j, 3, 0, -1, 0]].forEach(([a, b, p, q, nx, ny]) => { if (on[I(a, b)]) return; const A = C2[p], B = C2[q]; if (M) out.quad(W(V(...A, -1)), W(V(...B, -1)), W(V(...B, 1)), W(V(...A, 1)), sub(W([nx, ny, 0]), W([0, 0, 0])), ny > 0 ? 0 : ink * 1.6, kind); else if (b >= 0) for (const e of [-1, 1]) k.line([V(...A, e), V(...B, e)], 1.1); });
        // quelques joints, çà et là
        if (!M && joints && vis > 0 && h2(i, j, sd + 2) < (vis > 1 ? 0.5 : 0.16) * joints) for (const e of [-1.03, 1.03]) { const u = x0 + (i + 0.1) * du, v = y0 + (j + 0.25 + 0.5 * h2(i, j, sd + 3)) * dv, l = du * 0.8; k.line([[u, v, z + e * t / 2], [u + l, v, z + e * t / 2]], 0.6); if (vis > 1) { k.line([[u + l * 0.3, v, z + e * t / 2], [u + l * 0.3, v + dv * 0.3, z + e * t / 2]], 0.6); k.line([[u + l * 0.7, v, z + e * t / 2], [u + l * 0.7, v - dv * 0.3, z + e * t / 2]], 0.55); } }
      }
    },
    // un texte peint, en hauteur h, centré, sur le plan z
    texte(t, x, y, z, h, w = 1.1, dos = false) { if (M || vis < 1) return; const e = h / 6, W2 = t.length * 5.4 * e; [...t].forEach((c2, i) => { for (const p of GL[c2] || []) k.line(p.map(q => { const u = -W2 / 2 + (i * 5.4 + q[0]) * e; return [x + (dos ? -u : u), y + q[1] * e, z]; }), w); }); },
    // un tas de gravats
    gravats(x, z, R, h, sd, n = 24, dalle = 1) { for (let i = 0; i < (vis > 1 ? n : vis ? n / 2 : n / 5); i++) { const a = h2(sd, i, 6) * TAU, q = Math.sqrt(h2(sd, i, 7)), y = h * (1 - q) - 3, s2 = (4 + 9 * h2(sd, i, 8)) * dalle; k.box(x + Math.cos(a) * q * R, y, z + Math.sin(a) * q * R, s2 * 1.4, s2 * 0.7, s2, 0.1, { kind: 1, rz: (h2(sd, i, 9) - 0.5) * 1.3, ry: a * 3, rx: (h2(sd, i, 10) - 0.5) }); } if (M) k.nappe([[1, 0], [0.8, 0.25], [0.5, 0.6], [0.2, 0.9], [0.02, 1]].map(([q, y], i) => Array.from({ length: 12 }, (_, j) => { const a = j / 12 * TAU, w = q * R * (0.85 + 0.3 * h2(sd + i, j, 11)); return [x + Math.cos(a) * w, y * h - 6, z + Math.sin(a) * w]; })), true, 0.15, 4); },
  };
  return k;
}
function cat(p, t) { const n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)]; return [0, 1, 2].map(k => { const m0 = (c[k] - a[k]) / 2, m1 = (d[k] - b[k]) / 2, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m1; }); }
function oreilles(F) { const I = F.map((_, i) => i), T = [], X = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let g = 0; while (I.length > 3 && g++ < 300) { for (let i = 0; i < I.length; i++) { const a = I[(i + I.length - 1) % I.length], b = I[i], c = I[(i + 1) % I.length]; if (X(F[a], F[b], F[c]) <= 1e-9) { if (Math.abs(X(F[a], F[b], F[c])) < 1e-9) { I.splice(i, 1); break; } continue; } if (I.some(p => p !== a && p !== b && p !== c && X(F[a], F[b], F[p]) >= 0 && X(F[b], F[c], F[p]) >= 0 && X(F[c], F[a], F[p]) >= 0)) continue; T.push([a, b, c]); I.splice(i, 1); break; } } if (I.length === 3) T.push([...I]); return T; }

/* Un arbre : des branches qui se divisent. Rend [{ a, b, r }]. casse : hauteur où
   l'obus a tranché le tronc (0 = arbre entier). */
export function branches(sd, { H = 160, R = 7, prof = 6, casse = 0, port = 0.55 } = {}) {
  let n = 0; const r = () => h2(sd, n++, 77), out = []; const pousse = (p, d, l, rad, q) => {
    const e = add(p, d, l); if (casse && e[1] > casse * H && q < prof) { const t = clamp((casse * H - p[1]) / (e[1] - p[1] || 1), 0.12, 1); out.push({ a: p, b: add(p, d, l * t), r: rad, bout: true }); return; }
    out.push({ a: p, b: e, r: rad }); if (q <= 0 || l < 5) return; const m = 2 + (r() < 0.4 ? 1 : 0), p1 = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), p2 = cross(d, p1), a0 = r() * TAU;
    for (let k = 0; k < m; k++) { const a = a0 + k / m * TAU + (r() - 0.5) * 0.8, w = (0.35 + r() * 0.6) * port * 1.5, u = add(p1.map(v => v * Math.cos(a)), p2, Math.sin(a)); pousse(e, unit(add(add(d.map(v => v * Math.cos(w)), u, Math.sin(w)), [0, 1, 0], 0.16)), l * (0.64 + r() * 0.16), rad * 0.63, q - 1); }
  };
  if (port < 0.3 || casse) {                                              // un fût droit, des branches étagées ; l'obus coupe tout ça à sa hauteur
    const m = 9, top = H * (casse || 1), pli = [(r() - 0.5) * 0.16, (r() - 0.5) * 0.16]; let p = [0, -8, 0]; for (let i = 1; i <= m; i++) { const y = top * i / m, e = [pli[0] * y + (r() - 0.5) * H * 0.012, y, pli[1] * y + (r() - 0.5) * H * 0.012]; out.push({ a: p, b: e, r: R * (1 - 0.8 * top * (i - 1) / m / H), r2: R * (1 - 0.8 * y / H), bout: !!casse && i === m }); p = e;
      const g = y / H; if (g < 0.16) continue; for (let k = 0; k < (casse ? 1 : 4); k++) { if (casse && r() < 0.42) continue; const a = r() * TAU, l = casse ? H * (0.03 + 0.13 * r() ** 2) : H * 0.24 * (1.12 - g) * (0.7 + 0.5 * r()), u = casse ? 0.3 + 0.7 * r() : 1.7, d = unit([Math.cos(a), u, Math.sin(a)]), f = add(e, d, l), w = R * (1 - 0.8 * g) * 0.4; out.push({ a: e, b: f, r: w, bout: !!casse && w > 1.5 }); if (!casse || r() < 0.3) for (let q = 0; q < 2; q++) { const b = a + (r() - 0.5) * 1.8, h = add(f, unit([Math.cos(b), u * 1.1, Math.sin(b)]), l * 0.6); out.push({ a: f, b: h, r: w * 0.55 }); if (!casse) out.push({ a: h, b: add(h, unit([Math.cos(b + 0.7), u, Math.sin(b + 0.7)]), l * 0.4), r: w * 0.3 }); } } }
    return out;
  }
  pousse([0, -8, 0], unit([(r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2]), H * 0.3, R, prof); return out;
}
