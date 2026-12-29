/* Les soldats, modelés en 3D (le modeleur vient des passants de Paris 1871).
   soldat(sd, night, fin, pose, camp, o) : camp 0 français (capote relevée, bandes
   molletières, Adrian), 1 allemand (vareuse, bottes, Stahlhelm ou casque à pointe).
   o : { hiver, masque }. Repère : y en haut, z devant lui, 1 = sa taille.
   Une pose = où sont les mains et les pieds. Ajouter une pose = une entrée dans POSES. */
import { h2 } from './outils.js?v=1.1.0';
const hash = (a, b, c = 0) => h2(Math.round(a), Math.round(b * 10), c);

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => add(a, sub(b, a), t);

// une courbe souple par des valeurs données (sans dépassement)
function track(K, c) {
  const n = K.length, x = K.map(k => k[0]), y = K.map(k => k[c]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i] || 1e-6)); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return v => { let i = 0; const up = x[1] > x[0]; while (i < n - 2 && (up ? v > x[i + 1] : v < x[i + 1])) i++; const h = x[i + 1] - x[i] || 1e-6, t = clamp((v - x[i]) / h, 0, 1), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h * m[i + 1]; };
}

/* ─── Les poses ───
   a, b : la main du côté -x, celle du côté +x ; legs : la place des pieds, d'arrière en
   avant ; lean : le buste penché ; abs : la main b tient quelque chose d'extérieur ;
   out : les coudes bien écartés ; no : mains cachées. */
const pocket = s => [-s * 0.98, 0.5, 0.05], hang = s => [-s * 1.22, 0.475, 0.03], flip = f => s => { const p = f(s); return [-p[0], p[1], p[2]]; };
const cote = (x, y, z) => () => [x, y, z];
export const POSES = [
  { n: 'au créneau, en joue', a: cote(-0.01, 0.8, 0.3), b: cote(0.07, 0.775, 0.13), prop: 'arme', legs: [-0.08, 0.06], lean: 0.12, vise: 1 },
  { n: 'arme au pied', a: hang, b: s => [s * 1.35, 0.5, 0.12], prop: 'pied' },
  { n: 'arme à la bretelle', a: hang, b: s => [s * 0.72, 0.68, 0.15], prop: 'bretelle' },
  { n: 'en marche, arme à la bretelle', a: s => [-s * 1.15, 0.5, 0.14], b: s => [s * 0.72, 0.68, 0.15], prop: 'bretelle', legs: [-0.13, 0.15], lean: 0.12, sac: 1 },
  { n: "à l'assaut, baïonnette au canon", a: cote(-0.05, 0.63, 0.28), b: cote(0.13, 0.545, 0.03), prop: 'arme', baio: 1, legs: [-0.25, 0.21], lift: 1, lean: 0.4, wind: 0.07 },
  { n: 'courbé, il avance', a: cote(-0.06, 0.58, 0.25), b: cote(0.14, 0.53, 0.0), prop: 'arme', baio: 1, legs: [-0.17, 0.16], lean: 0.72 },
  { n: 'course', a: s => [-s * 1.1, 0.66, 0.2], b: s => [s * 1.3, 0.52, -0.05], prop: 'armeBasse', legs: [-0.27, 0.2], lift: 1, lean: 0.36, wind: 0.1 },
  { n: 'lance une grenade', a: s => [-s - 0.12, 0.84, 0.22], b: s => [s * 1.35, 1.0, -0.14], prop: 'grenade', legs: [-0.17, 0.15], lean: -0.14 },
  { n: 'touché', a: s => [-s - 0.2, 0.95, 0.02], b: s => [s + 0.22, 0.86, -0.05], open: 1, legs: [-0.05, 0.16], lean: -0.42, nod: -0.5 },
  { n: 'à genou, en joue', a: cote(-0.01, 0.8, 0.3), b: cote(0.07, 0.775, 0.13), prop: 'arme', sit: 0.2, lean: 0.12, vise: 1 },
  { n: 'accroupi contre la paroi', a: cote(-0.05, 0.62, 0.17), b: cote(0.05, 0.6, 0.17), sit: 0.1, lean: 0.3, nod: 0.25 },
  { n: 'assis, son fusil entre les genoux', a: cote(-0.015, 0.68, 0.25), b: cote(0.015, 0.62, 0.25), sit: 0.24, crate: 1, lean: 0.16, prop: 'genoux' },
  { n: 'assis, il écrit une lettre', a: cote(-0.05, 0.56, 0.2), b: cote(0.05, 0.575, 0.2), sit: 0.24, crate: 1, lean: 0.3, nod: 0.5, prop: 'lettre' },
  { n: 'assis, accablé', a: () => [-0.055, 0.89, 0.1], b: () => [0.055, 0.89, 0.1], sit: 0.24, crate: 1, lean: 0.72, open: 1 },
  { n: 'assis, il mange', a: cote(-0.05, 0.63, 0.19), b: cote(0.05, 0.72, 0.17), sit: 0.24, crate: 1, lean: 0.2, prop: 'gamelle' },
  { n: 'endormi, adossé', a: cote(-0.05, 0.55, 0.15), b: cote(0.06, 0.57, 0.15), sit: 0.05, lean: -0.05, nod: 0.6 },
  { n: 'mains en poche', a: pocket, b: flip(pocket), no: 1 },
  { n: 'pipe', a: pocket, b: () => [0.045, 0.835, 0.16], prop: 'pipe', lean: -0.05 },
  { n: 'cigarette', a: hang, b: () => [0.03, 0.85, 0.15] },
  { n: 'jumelles', a: cote(-0.035, 0.895, 0.15), b: cote(0.035, 0.895, 0.15), prop: 'jumelles', out: 1, lean: -0.02, yaw0: 1 },
  { n: 'officier, il montre', a: hang, b: s => [s * 0.75, 0.84, 0.31], legs: [-0.05, 0.08], prop: 'doigt', gradé: 1 },
  { n: 'officier, sifflet et pistolet', a: () => [-0.03, 0.85, 0.15], b: s => [s * 1.3, 0.88, 0.2], prop: 'pistolet', legs: [-0.1, 0.12], gradé: 1 },
  { n: 'officier, la carte', a: () => [-0.13, 0.66, 0.235], b: () => [0.13, 0.665, 0.235], prop: 'journal', nod: 0.3, gradé: 1 },
  { n: 'il creuse', a: cote(-0.06, 0.42, 0.3), b: cote(0.09, 0.58, 0.1), prop: 'pelle', legs: [-0.12, 0.12], lean: 0.6, sansArme: 1 },
  { n: 'corvée, caisse', a: () => [-0.115, 0.55, 0.2], b: () => [0.115, 0.55, 0.2], prop: 'caisse', lean: -0.08, sansArme: 1 },
  { n: 'corvée, sac sur le dos', a: () => [-0.075, 0.77, 0.11], b: () => [0.075, 0.8, 0.1], legs: [-0.1, 0.12], lean: 0.42, prop: 'sac', sansArme: 1 },
  { n: 'servant, un obus dans les bras', a: cote(-0.09, 0.57, 0.18), b: cote(0.09, 0.62, 0.18), prop: 'obus', legs: [-0.06, 0.07], sansArme: 1 },
  { n: 'servant, à genou', a: cote(-0.05, 0.62, 0.28), b: cote(0.06, 0.62, 0.26), sit: 0.18, lean: 0.25, sansArme: 1 },
  { n: 'mitrailleur', a: cote(-0.035, 0.68, 0.27), b: cote(0.035, 0.68, 0.27), sit: 0.12, lean: 0.24, sansArme: 1 },
  { n: 'il se bouche les oreilles', a: cote(-0.075, 0.905, 0.02), b: cote(0.075, 0.905, 0.02), open: 1, out: 1, lean: 0.25, legs: [-0.05, 0.05], sansArme: 1 },
  { n: 'brancardier, devant', a: s => [-s * 1.15, 0.44, -0.04], b: s => [s * 1.15, 0.44, -0.04], legs: [-0.12, 0.13], lean: 0.12, sansArme: 1, croix: 1 },
  { n: 'brancardier, derrière', a: s => [-s * 1.15, 0.44, 0.09], b: s => [s * 1.15, 0.44, 0.09], legs: [-0.13, 0.12], lean: 0.05, sansArme: 1, croix: 1 },
  { n: 'prisonnier, mains en l’air', a: s => [-s * 1.25, 1.03, 0.05], b: s => [s * 1.25, 1.05, 0.05], open: 1, legs: [-0.07, 0.08], sansArme: 1 },
  { n: 'blessé, il boite', a: cote(0.03, 0.66, 0.14), b: s => [s * 1.25, 0.5, 0.17], prop: 'canne', abs: 1, legs: [-0.05, 0.09], lean: 0.25, bande: 1, sansArme: 1 },
  { n: 'couché, en joue', a: cote(-0.02, 0.95, 0.12), b: cote(0.09, 0.85, 0.1), prop: 'armeSol', lie: -1, nod: -1.0, wide: 1 },
  { n: 'à plat ventre', a: s => [-s * 0.7, 1.02, 0.05], b: s => [s * 0.7, 0.98, 0.05], lie: -1, wide: 1 },
  { n: 'mort, face au ciel', a: s => [-s - 0.22, 0.72, -0.05], b: s => [s * 1.05, 0.45, -0.03], lie: 1, wide: 1, mort: 1, nod: -0.3 },
  { n: 'mort, face contre terre', a: s => [-s * 0.9, 1.04, 0.03], b: s => [s * 1.4, 0.56, 0.02], lie: -1, wide: 1, mort: 1 },
  { n: 'mort, sur les fils', a: s => [-s * 0.8, 0.3, 0.33], b: s => [s * 1.3, 0.34, 0.3], lean: 1.35, mort: 1, abs: 1, nod: 0.5, legs: [-0.09, 0.02] },
  { n: 'lanterne', a: hang, b: s => [s * 1.35, 0.52, 0.12], prop: 'lanterne', night: 1, sansArme: 1 },
  { n: 'sous sa toile de tente', cape: 1 },
  { n: 'sous sa toile, en marche', cape: 1, legs: [-0.13, 0.14], lean: 0.16, wind: 0.04 },
];
export const NOMS_POSES = POSES.map(p => p.n), numero = n => POSES.findIndex(p => p.n === n);

export function soldat(sd, night, fin = 2, only = -1, camp = 0, opt = {}) {
  const r = n => hash(sd, n, 191), surfs = [], flats = [], lines = [], near = fin > 1, LN = (p, w = 1, l = 1) => lines.push({ p, w, l });
  const pose = POSES[Math.max(0, only)], sit = pose.sit, de = camp === 1;

  // ─── Les outils de modelage ───
  // une nappe : m rangées de n points ; wrap : elle se referme sur elle-même
  const sheet = (P, wrap, ink, kind, mid) => {
    const m = P.length, n = P[0].length, N = P.map(q => q.map(() => null)); let sg = 0;
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = P[Math.max(0, i - 1)][j], b = P[Math.min(m - 1, i + 1)][j], c = P[i][wrap ? (j + n - 1) % n : Math.max(0, j - 1)], d = P[i][wrap ? (j + 1) % n : Math.min(n - 1, j + 1)]; let v = cross(sub(d, c), sub(b, a)); if (Math.hypot(...v) < 1e-9) v = mid ? sub(P[i][j], mid(i)) : [0, 1, 0]; N[i][j] = unit(v); if (mid) sg += dot(N[i][j], unit(sub(P[i][j], mid(i)))); }
    if (sg < 0) for (const q of N) for (const v of q) { v[0] *= -1; v[1] *= -1; v[2] *= -1; }
    surfs.push({ P, N, m, n, wrap, ink, kind }); return P;
  };
  // une forme en tranches : keys = [y, demi-largeur, avant, arrière] ; X place le point
  const loft = (keys, { rings = 12, segs = 20, gap = null, mod = null, X = p => p, ink = 0.3, kind = 8, e = 0.88 } = {}) => {
    const W = track(keys, 1), F = track(keys, 2), B = track(keys, 3), y0 = keys[0][0], y1 = keys[keys.length - 1][0];
    const at = (th, y, k = 1) => { const c = Math.cos(th), s = Math.sin(th), f = F(y), b = B(y), z0 = (f + b) / 2, hz = (f - b) / 2, q = (mod ? mod(th, y) : 1) * k; return X([Math.sign(c) * Math.abs(c) ** e * W(y) * q, y, z0 + Math.sign(s) * Math.abs(s) ** e * hz * q]); };
    const P = []; for (let i = 0; i <= rings; i++) { const y = y0 + (y1 - y0) * i / rings, g = gap ? gap(y) : 0; P.push(Array.from({ length: gap ? segs + 1 : segs }, (_, j) => at(Math.PI / 2 + g + (TAU - 2 * g) * j / segs, y))); }
    sheet(P, !gap, ink, kind, i => { const y = y0 + (y1 - y0) * i / rings; return X([0, y, (F(y) + B(y)) / 2]); }); return at;
  };
  // un boudin le long d'un chemin : R(t) = le rayon ; flat aplatit selon up
  const tube = (path, R, { n = 8, segs = 10, ink = 0.3, kind = 8, flat = 1, up = null, cap = [0, 0], mod = null } = {}) => {
    segs = near ? segs : Math.max(5, Math.round(segs * 0.55)); n = near ? n : Math.max(2, Math.ceil(n * 0.5));
    const K = path.map((p, i) => [i / (path.length - 1), ...p]), t3 = [1, 2, 3].map(c => track(K, c)), C = Array.from({ length: n + 1 }, (_, i) => path.length > 2 ? catmull(path, i / n) : t3.map(f => f(i / n)));
    let ax = up ? unit(up) : null; const P = [], mids = [], ring = (c, d, q, t) => { let a = sub(ax, d.map(v => v * dot(ax, d))); a = unit(Math.hypot(...a) < 1e-4 ? cross(d, [0.3, 0.9, 0.2]) : a); ax = a; const b = cross(d, a); mids.push(c); P.push(Array.from({ length: segs }, (_, j) => { const th = j / segs * TAU, w = q * (mod ? mod(th, t) : 1); return add(add(c, a, Math.cos(th) * w * flat), b, Math.sin(th) * w); })); };
    const D = i => unit(sub(C[Math.min(n, i + 1)], C[Math.max(0, i - 1)])); if (!ax) { const d = D(0); ax = Math.abs(d[1]) < 0.8 ? [0, 1, 0] : [0, 0, 1]; }
    const caps = near ? [0.05, 0.6, 0.9] : [0.1]; if (cap[0]) for (const q of caps) ring(add(C[0], D(0), -R(0) * cap[0] * Math.sqrt(1 - q * q)), D(0), R(0) * q, 0);
    for (let i = 0; i <= n; i++) ring(C[i], D(i), R(i / n), i / n); if (cap[1]) for (const q of [...caps].reverse()) ring(add(C[n], D(n), R(1) * cap[1] * Math.sqrt(1 - q * q)), D(n), R(1) * q, 1);
    sheet(P, true, ink, kind, i => mids[i]); return C;
  };
  const catmull = (p, t) => { const n = p.length - 1, i = Math.min(n - 1, Math.floor(t * n)), u = t * n - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)]; return [0, 1, 2].map(k => { const m0 = (c[k] - a[k]) * 0.42, m1 = (d[k] - b[k]) * 0.42, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m1; }); };
  const rod = (a, b, w, ink = 0.55) => tube([a, b], () => w, { n: 5, segs: 6, ink, kind: 10, cap: [0.6, 0.6] });
  const box = (c, w, h, d, X = p => p, ink = 0.25, kind = 6, planks = 0) => { const q = (a, b, e) => X([c[0] + a * w / 2, c[1] + b * h / 2, c[2] + e * d / 2]); for (const f of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]], [[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]) { const p = f.map(v => q(...v)); flats.push({ p, ink, kind, o: X(c) }); LN([...p, p[0]], 1.1, 1); } for (let i = 1; i < planks; i++) for (const e of [-1.01, 1.01]) { const y = -1 + 2 * i / planks; LN([q(-1, y, e), q(1, y, e)], 0.9, 2); LN([q(e, y, -1), q(e, y, 1)], 0.9, 2); } };

  // ─── La carrure ───
  const s = 0.128 * (0.96 + 0.14 * r(3)), sv = 0.775 + 0.015 * r(4), belly = r(5) ** 3 * 0.03, waist = 0.8 + 0.12 * r(6), hunch = 0.02 * r(7) ** 2, dp = 0.08 + 0.012 * r(9.5);
  const long = r(8), hem = pose.cape ? 0.2 : de && !opt.hiver ? 0.385 : 0.25 + 0.03 * long, flare = de && !opt.hiver ? 1.02 : 1.08 + 0.12 * r(10);     // la vareuse, ou la capote
  const lean = (pose.lean || 0) + (r(12) - 0.5) * 0.08, sway = (r(13) - 0.5) * 0.05, twist = pose.sit || pose.prop === 'arme' ? 0 : (r(13.5) - 0.5) * 0.3, wind = (pose.wind || 0) + 0.02 * r(11);
  const kind = pose.cape ? 'cape' : 'droit';
  const sale = 0.12 * r(15), dark = (de ? 0.4 : 0.13) + sale, pants = (de ? 0.44 : 0.17) + 0.1 * r(15.5), hatInk = (de ? 0.42 : 0.2) + 0.1 * r(16.5);                                                   // l'encre propre de chaque étoffe
  const piv = 0.47, T = p => {                                             // le buste se penche, se tourne et se déhanche
    const k = smooth(0.4, 0.68, p[1]), w = twist * k, x0 = p[0] * Math.cos(w) + p[2] * Math.sin(w), z0 = -p[0] * Math.sin(w) + p[2] * Math.cos(w), a = lean * k, y = p[1] - piv;
    return [x0 + sway * smooth(0.2, 0.8, p[1]), piv + y * Math.cos(a) - z0 * Math.sin(a) + (sit ? sit - 0.43 : 0), z0 * Math.cos(a) + y * Math.sin(a)];
  };

  // ─── Les jambes ───
  const lz = pose.legs || [-0.03 * r(16), 0.03 * r(17)], sw = r(17.5) < 0.5 ? -1 : 1, spread = pose.wide ? 0.1 : 0.055 + 0.03 * r(18), tw = 0.04 + 0.01 * r(18.5);
  const boot = (f, yaw) => { const c = Math.cos(yaw), q = Math.sin(yaw), X = p => [f[0] + p[0] * c + p[2] * q, f[1] + p[1], f[2] - p[0] * q + p[2] * c]; tube([X([0, 0.1, -0.004]), X([0, 0.05, -0.004]), X([0, 0.022, 0.012])], t => 0.033 - 0.004 * t, { n: 4, ink: 0.55, kind: 10 }); tube([X([0, 0.02, -0.022]), X([0, 0.022, 0.02]), X([0, 0.015, 0.066])], t => 0.024 + 0.003 * Math.sin(t * 3.1) - 0.004 * t, { n: 5, flat: 0.75, up: [0, 1, 0], ink: 0.55, kind: 10, cap: [0.7, 1] }); LN(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU; return X([Math.sin(a) * 0.026, 0.006, 0.02 + Math.cos(a) * 0.066]); }), 0.9, 2); };
  const bent = (A, B, la, lb, pole) => { let d = sub(B, A), l = Math.hypot(...d); const m = (la + lb) * 0.996; if (l > m) { B = add(A, unit(d), m); d = sub(B, A); l = m; } const q = (la * la - lb * lb + l * l) / (2 * l || 1), h = Math.sqrt(Math.max(0, la * la - q * q)), u = unit(d), p = unit(sub(pole, u.map(v => v * dot(pole, u)))); return [add(add(A, u, q), p, h), B]; };
  const molletiere = (K, B) => { const P = t => mix(K, B, t); tube([P(0.12), P(0.55), P(1)], t => tw * (1.12 - 0.2 * t + 0.12 * Math.sin(t * 2.6)), { n: 6, ink: de ? 0.62 : 0.26, kind: 10, cap: [0.3, 0] }); if (!de) for (let i = 0; i < 6; i++) { const t = 0.2 + i * 0.13, c = P(t); LN(Array.from({ length: 11 }, (_, q) => { const a = q / 10 * TAU, w = tw * 1.19; return [c[0] + Math.cos(a) * w, c[1] + 0.012 * Math.sin(a), c[2] + Math.sin(a) * w]; }), 0.8, 2); } };
  for (const e of [-1, 1]) {
    const front = e === sw ? 1 : 0, lift = pose.lift && !front ? 0.1 : 0;
    if (sit) { const A = [e * 0.055, sit + 0.01, 0], kn = [e * 0.085, sit + (pose.crate ? 0.015 : 0.12), pose.crate ? 0.2 : 0.17], f = [e * 0.09, 0, pose.crate ? 0.2 + 0.03 * front : 0.1 + 0.08 * front]; tube([A, mix(A, kn, 0.6), kn, mix(kn, [f[0], 0.05, f[2]], 0.5), [f[0], 0.05, f[2]]], t => tw * (1.42 - 0.5 * t), { n: 14, ink: pants, kind: 10 }); boot(f, e * 0.25); molletiere(kn, [f[0], 0.05, f[2]]); continue; }
    const f = [e * spread + (e * 0.01), lift, lz[front]], A = [e * 0.052, 0.45, 0], an = [f[0], f[1] + 0.05, f[2] - (lift ? 0.02 : 0)], [K, B] = bent(A, an, 0.215, 0.2, [e * 0.15, 0, 1]);
    tube([A, mix(A, K, 0.55), K, mix(K, B, 0.5), B], t => tw * (1.4 - 0.42 * t) * (1 + 0.05 * Math.sin(t * 40)), { n: near ? 12 : 4, ink: pants, kind: 10 }); boot(f, e * (0.12 + 0.3 * r(19 + e))); molletiere(K, B);
  }
  if (pose.crate) box([0, (sit - 0.055) / 2, -0.055], 0.24, sit - 0.055, 0.2, p => p, 0.25, 6, 3);

  // ─── Le manteau ───
  const ww = s * (kind === 'droit' ? 0.95 : waist), cape = kind === 'cape', hw = (cape ? s * 1.35 : Math.max(0.12, s * 0.92)) * flare, zf = Math.max(0, ...lz), zb = Math.min(0, ...lz), hd = dp * (cape ? 1.5 : 1.25) * flare;
  const top = [[0.665, s * 0.94, dp + 0.008 + belly * 0.5, -dp * 0.95 - hunch], [0.73, s * 0.98, dp + 0.008, -dp - hunch * 1.4], [sv, s * 0.9, dp * 0.84, -dp * 0.94 - hunch * 1.2], [sv + 0.028, s * 0.76, dp * 0.68, -dp * 0.8 - hunch], [sv + 0.058, s * 0.36 + 0.015, 0.056, -0.066 - hunch * 0.5], [sv + 0.08, 0.05, 0.048, -0.052]];
  let keys;
  if (sit) keys = [[sit * 0.2 + 0.43 - sit + (pose.crate ? 0.03 : -0.07), 0.15, -0.02, -0.2], [0.36, 0.158, 0.05, -0.185], [0.42, 0.155, 0.15, -0.15], [0.47, 0.15, 0.17, -0.125], [0.54, ww * 1.02, dp * 0.98 + belly, -dp * 0.95]];
  else if (cape) keys = [[hem, hw, hd + zf * 0.7, -hd + zb * 0.7], [(hem + 0.6) / 2, (hw + s * 1.18) / 2, (hd + dp) / 2 + 0.02 + zf * 0.35, -(hd + dp) / 2 + zb * 0.35], [0.6, s * 1.2, dp * 1.25 + belly * 0.5, -dp * 1.15]];
  else keys = [[hem, hw, hd + zf * 0.75, -hd + zb * 0.75], [(hem + 0.5) / 2, (hw + ww) / 2 + 0.006, (hd + dp) / 2 + zf * 0.4 + belly * 0.4, -(hd + dp) / 2 + zb * 0.4], [0.485, ww * 1.05, dp + belly * 0.9, -dp * 1.0], [0.55, ww, dp * 0.94 + belly, -dp * 0.86]];
  keys.push(...(cape ? top.map(([y, w, f, b]) => [y, y < sv + 0.02 ? w * 1.22 : w * 1.06, f * 1.12, b * 1.1]) : top));
  const y0 = keys[0][0], nf = 6 + Math.floor(r(32) * 4), ph = r(33) * 6, ph2 = r(34) * 6, yT = cape ? 0.76 : 0.52, amp = cape ? 0.085 : 0.075 + 0.05 * r(35);
  const plis = th => { const a = th + 0.22 * Math.sin(2 * th + ph2); return 0.55 - 1.25 * Math.abs(Math.sin(a * nf / 2 + ph)) ** 0.8 + 0.25 * Math.sin(a * (nf - 2) + ph2); };
  const fold = (th, y) => { const k = smooth(yT, y0, y); let q = 1 + amp * k * plis(th); if (near && !cape) q += 0.014 * Math.sin(th * 3 + y * 70 + ph) * smooth(0.47, 0.53, y) * smooth(0.72, 0.6, y) + 0.01 * Math.sin(y * 150 + 2 * th) * smooth(0.5, 0.55, y) * smooth(0.6, 0.56, y); return q; };
  const Coat = p => { const q = T(p), t = clamp((0.5 - p[1]) / (0.5 - Math.min(y0, 0.4)), 0, 1); if (sit) return q; const bk = smooth(0.12, -0.12, p[2]); return [q[0] + Math.sin(ph + p[1] * 9) * 0.006 * t, q[1] + wind * 0.55 * t ** 2 * bk, q[2] - wind * t ** 1.6 * (0.35 + 1.5 * bk)]; };
  const open = cape ? 0.1 + 0.25 * r(36) : r(36) < 0.35 ? 0.3 : 0.07, slit = y => 0.015 + open * smooth(cape ? 0.8 : 0.5, y0, y) * (sit ? 2.4 : 1);
  const coat = loft(keys, { rings: near ? (fin > 2 ? 40 : 26) : 9, segs: near ? (fin > 2 ? 84 : 52) : 18, gap: slit, mod: fold, X: Coat, ink: dark });
  // les bords : l'ourlet, les pans, le fond de chaque pli
  const rim = (y, k = 1) => Array.from({ length: 61 }, (_, i) => { const g = slit(y); return coat(Math.PI / 2 + g + (TAU - 2 * g) * i / 60, y, k); });
  LN(rim(y0), 1.25, 1); LN(rim(y0 + 0.012, 1.004), 0.6, 3);
  for (const e of [-1, 1]) LN(Array.from({ length: 16 }, (_, i) => { const y = y0 + (0.6 - y0) * i / 15; return coat(Math.PI / 2 + e * slit(y), y, 1.004); }), 1.1, 1);
  for (let i = 0; i < 40; i++) { const th = Math.PI / 2 + 0.25 + (TAU - 0.5) * i / 40, a = plis(th - 0.079), b = plis(th), c = plis(th + 0.079); if (b < a && b <= c && b < -0.1) { const u = 0.35 + 0.5 * r(60 + i); LN(Array.from({ length: 9 }, (_, q) => { const y = y0 + 0.004 + (yT - y0) * u * q / 8; return coat(th + 0.02 * Math.sin(q), y, 1.004); }), 1, i % 3 ? 1 : 2); } }

  // ─── Les bras ───
  const aw = 0.047 * (0.94 + 0.24 * r(37)), LA = 0.165, LB = 0.15, hands = {};
  const hand = (B, d, e, curl, lod) => {                                   // une main : la paume, le pouce, quatre doigts
    const c = T([0, 0.62, 0.02]); let n = sub(c, B); n = unit(sub(n, d.map(v => v * dot(n, d)))); if (!near) { tube([B, add(B, d, 0.05)], t => 0.021 - 0.006 * t, { n: 2, ink: 0.03, kind: 9, cap: [0, 1] }); return; } void lod;
    const u = cross(d, n), at = (a, b, k) => add(add(add(B, d, a), u, b), n, k); tube([at(-0.008, 0, 0), at(0.014, 0, 0), at(0.034, 0, 0.002)], t => 0.0145 + 0.007 * Math.sin(t * 2.2), { n: 5, flat: 0.62, up: n, ink: 0.03, kind: 9, cap: [0, 0.5] });
    for (let i = 0; i < 4; i++) { const b = (i - 1.5) * 0.0098, p0 = at(0.03, b, 0.002), l = [0.024, 0.029, 0.027, 0.021][i], a1 = curl * 1.1, a2 = curl * 2.4, p1 = add(add(p0, d, Math.cos(a1) * l * 0.62), n, Math.sin(a1) * l * 0.62), p2 = add(add(p1, d, Math.cos(a2) * l * 0.62), n, Math.sin(a2) * l * 0.62); tube([p0, p1, p2], t => 0.0056 - 0.001 * t, { n: 5, segs: 7, ink: 0.03, kind: 9, cap: [0, 1] }); }
    const v = e; tube([at(0.006, v * 0.013, 0.004), at(0.02, v * 0.023, 0.01), at(0.034, v * 0.02, 0.012 + 0.012 * curl)], t => 0.0066 - 0.0012 * t, { n: 5, segs: 7, ink: 0.03, kind: 9, cap: [0.5, 1] });
  };
  const arm = (e, tg, abs) => {
    const A = T([e * s * 0.84, sv - 0.028, -hunch * 0.6]), G = abs ? tg : T(tg), pole = pose.back || tg[2] < -0.08 ? [e * 0.75, 0.05, -0.7] : pose.out ? [e * 1, -0.05, -0.45] : tg[1] > 0.95 ? [e * 0.9, -0.2, 0.3] : [e * 0.62, -0.75, -0.4], [E, B] = bent(A, G, LA, LB, pole), d = unit(sub(B, E)), q0 = r(38 + e) * 6;
    tube([A, mix(A, E, 0.5), E, mix(E, B, 0.5), B], t => aw * (1.16 - 0.36 * t + 0.07 * Math.exp(-(((t - 0.5) / 0.1) ** 2))), { n: fin > 2 ? 34 : near ? 20 : 5, segs: fin > 2 ? 26 : 16, ink: dark, cap: [0.75, 0], mod: (th, t) => 1 + (near ? 0.06 * Math.sin(t * 46 + 1.5 * Math.cos(th) + q0) * (0.25 + Math.exp(-(((t - 0.5) / 0.17) ** 2)) + 0.6 * smooth(0.8, 1, t)) : 0) });
    const cu = tube([add(B, d, -0.034), add(B, d, 0.002)], () => aw * 0.93, { n: 2, segs: 16, ink: Math.min(0.75, dark + 0.12) }); void cu; const X = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), Y = cross(d, X); for (const [o, w] of [[-0.034, 0.9], [0.002, 1.1]]) LN(Array.from({ length: 17 }, (_, i) => add(add(add(B, d, o), X, Math.cos(i / 16 * TAU) * aw * 0.94), Y, Math.sin(i / 16 * TAU) * aw * 0.94)), w, 1);
    if (!pose.no) hand(add(B, d, 0.004), d, e, pose.open ? 0.12 + 0.2 * r(39 + e) : pose.prop && e > 0 ? 0.95 : 0.35 + 0.5 * r(39 + e)); return { p: add(B, d, 0.035), d, B, E };
  };
  if (pose.a) { hands.a = arm(-1, pose.a(s), sit && pose.abs ? false : false); hands.b = arm(1, pose.b(s), pose.abs); }

  // ─── Le collet du carrick, le pan de la cape, le col ───
  if (kind === 'carrick') for (const [y, k] of [[0.62, 1.34], [0.68, 1.27], [0.735, 1.2]]) {
    const at = loft([[y, s * k, dp * 1.34 + belly * 0.3, -dp * 1.32 - hunch], [Math.max(y + 0.02, sv - 0.02), s * 1.17, dp * 1.08, -dp * 1.12 - hunch], [sv + 0.03, s * 0.82, dp * 0.82, -dp * 0.94 - hunch], [sv + 0.075, 0.058, 0.056, -0.062]], { rings: near ? 9 : 4, segs: near ? 40 : 14, gap: q => 0.04 + 0.12 * smooth(sv, y, q), mod: (th, q) => 1 + 0.03 * smooth(sv, y, q) * Math.sin(th * 9 + ph + y * 30), X: T, ink: dark });
    LN(Array.from({ length: 41 }, (_, i) => at(Math.PI / 2 + 0.16 + (TAU - 0.32) * i / 40, y, 1.003)), 1.2, 1);
  }
  const cl = r(40), up = cl < 0.5, yc = sv + 0.05;
  if (up) { const at = loft([[yc, 0.068, 0.068, -0.075 - hunch * 0.4], [yc + 0.03, 0.062, 0.062, -0.07], [yc + 0.062 + 0.015 * r(41), 0.074, 0.074, -0.084]], { rings: near ? 6 : 2, segs: near ? 28 : 10, gap: y => 0.35 + 9 * (y - yc) * 0.6, X: T, ink: dark, e: 1 }); for (const e of [-1, 1]) LN([0, 0.5, 1].map(t => { const y = yc + 0.062 * t; return at(Math.PI / 2 + e * (0.35 + 5.4 * (y - yc)), y, 1.01); }), 1, 1); LN(Array.from({ length: 25 }, (_, i) => at(Math.PI / 2 + 0.7 + (TAU - 1.4) * i / 24, yc + 0.062, 1)), 1.1, 1); }
  else if (cl < 0.68) {                                                    // l'écharpe
    tube(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * TAU + 1.2; return T([Math.cos(a) * 0.062, yc + 0.02 + 0.01 * Math.sin(a * 2), Math.sin(a) * 0.062]); }), t => 0.021 + 0.003 * Math.sin(t * 30), { n: 24, ink: 0.1, kind: 10 });
    const e = r(42) < 0.5 ? -1 : 1; tube([T([e * 0.03, yc + 0.01, 0.075]), T([e * 0.045, sv - 0.03, dp + 0.022]), T([e * 0.05, 0.66, dp + 0.03 + belly * 0.5])].map((p, i) => add(p, [0, 0.05, -1], wind * i * 0.1)), t => 0.024 + 0.004 * t, { n: 9, flat: 0.32, up: [0, 0, 1], ink: 0.1, kind: 10 });
  }
  else loft([[yc - 0.022, 0.092, 0.075, -0.098 - hunch], [yc + 0.008, 0.08, 0.07, -0.084 - hunch * 0.6], [yc + 0.03, 0.054, 0.055, -0.06]], { rings: near ? 5 : 2, segs: near ? 28 : 10, gap: () => 0.5, X: T, ink: dark, e: 1 });
  if (cape) { const e = r(43) < 0.5 ? -1 : 1, at = loft([[0.6, s * 1.34, dp * 1.62 + belly * 0.5, -dp * 1.25], [sv - 0.01, s * 1.16, dp * 1.22, -dp * 1.12 - hunch], [sv + 0.03, s * 0.8, dp * 0.86, -dp * 0.95 - hunch], [sv + 0.07, 0.06, 0.06, -0.064]], { rings: near ? 12 : 4, segs: near ? 44 : 14, gap: y => 0.06 + 0.5 * smooth(sv, 0.6, y), mod: (th, y) => 1 + 0.045 * smooth(sv, 0.6, y) * Math.sin(th * 8 + ph), X: T, ink: dark }); LN(Array.from({ length: 41 }, (_, i) => at(Math.PI / 2 + 0.56 + (TAU - 1.12) * i / 40, 0.6, 1.003)), 1.2, 1); void e; }

  // ─── Le devant et le dos : revers, linge, boutons, martingale ───
  if (!cape) {
    const th = (x, y) => Math.PI / 2 - Math.asin(clamp(x / Math.max(0.05, (track(keys, 1))(y)), -0.95, 0.95)) * 1.05, on = (x, y, k = 1.012) => coat(th(x, y), y, k), path = (pts, k) => { const o = []; for (let i = 1; i < pts.length; i++) for (let q = i > 1 ? 1 : 0; q <= 5; q++) o.push(on(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q / 5, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q / 5, k)); return o; };
    if (fin > 0) {
      LN(path([[0.018, sv + 0.04], [0.016, 0.49]], 1.02), 0.9, 1); for (let i = 0; i < 6; i++) { const y = sv - 0.02 - i * 0.046; for (const e of de ? [0] : [-1, 1]) LN(Array.from({ length: 7 }, (_, q) => on(e * 0.034 + Math.cos(q / 6 * TAU) * 0.005, y + Math.sin(q / 6 * TAU) * 0.005, 1.03)), 1, 2); }
      // le ceinturon, ses cartouchières, les bretelles de suspension
      const tour = (y, k) => Array.from({ length: 33 }, (_, i) => coat(Math.PI / 2 + slit(y) + (TAU - 2 * slit(y)) * i / 32, y, k)); sheet([tour(0.532, 1.03), tour(0.556, 1.03)], false, 0.55, 10, () => T([0, 0.545, 0])); LN(tour(0.532, 1.035), 1, 1); LN(tour(0.556, 1.035), 1, 1);
      for (const e of [-1, 1]) { const c = add(on(e * 0.066, 0.542, 1.0), T([0, 0.5, 0.013]).map((v, i) => v - T([0, 0.5, 0])[i])); if (de) for (const d of [-0.022, 0, 0.022]) box(add(c, [d, 0, 0]), 0.02, 0.034, 0.024, p => p, 0.5, 10); else box(c, 0.05, 0.04, 0.03, p => p, 0.45, 10); LN(path([[e * 0.066, 0.56], [e * 0.07, 0.7], [e * 0.062, sv + 0.02]], 1.04), 1.8, 1); }
      // les musettes, le bidon, l'étui du masque : les courroies en croix
      if (!pose.lie) { for (const [e, x, w, h, d] of [[-1, 1.0, 0.045, 0.085, 0.1], [1, 1.02, 0.04, 0.075, 0.085]]) { const c = T([e * ww * x, 0.475, -0.02]); if (e > 0 && de) tube([add(c, [0, 0.03, -0.03]), add(c, [0, -0.06, 0.03])], () => 0.031, { n: 3, segs: 12, ink: 0.4, kind: 10, cap: [0.3, 0.3] }); else box(c, w, h, d, p => p, 0.22, 10); } LN(Array.from({ length: 14 }, (_, i) => { const t = i / 13; return coat(Math.PI / 2 + 0.95 - 1.75 * t, 0.53 + (sv - 0.5) * t, 1.035); }), 1.5, 1); if (!de) LN(Array.from({ length: 14 }, (_, i) => { const t = i / 13; return coat(Math.PI / 2 - 0.95 + 1.75 * t, 0.53 + (sv - 0.5) * t, 1.035); }), 1.5, 1); }
      // les pans de la capote, relevés sur les cuisses
      if (!de && !sit) for (const e of [-1, 1]) LN(path([[e * 0.03, 0.5], [e * 0.1, y0 + 0.03]], 1.02), 1.1, 1);
      if (pose.croix) { const q = T([-s * 1.02, 0.7, 0]); LN([add(q, [-0.05, 0.02, 0]), add(q, [-0.05, -0.02, 0])], 3, 1); LN([add(q, [-0.05, 0, -0.02]), add(q, [-0.05, 0, 0.02])], 3, 1); }
    }
    // l'as de carreau : sac, couverture roulée, gamelle
    if (fin > 0 && (pose.sac || !pose.gradé && !pose.sansArme && !sit && !pose.lie && r(70) < 0.5)) { const X = p => T([p[0], p[1], p[2]]); box([0, 0.69, -dp - 0.055 - hunch], 0.19, 0.2, 0.085, X, 0.35, 10); tube([[-0.11, 0.7, 0], [-0.1, 0.8, 0], [0, 0.815, 0], [0.1, 0.8, 0], [0.11, 0.7, 0]].map(p => X([p[0], p[1], -dp - 0.06 - hunch])), () => 0.03, { n: 16, ink: 0.16, kind: 10, cap: [0.8, 0.8] }); tube([X([0, 0.72, -dp - 0.1 - hunch]), X([0, 0.72, -dp - 0.15 - hunch])], () => 0.045, { n: 2, segs: 14, ink: 0.3, kind: 10, cap: [0.2, 0.2] }); if (r(71) < 0.4) { const q = X([0.1, 0.66, -dp - 0.1]); rod(q, add(q, [0.02, 0.26, -0.02]), 0.008, 0.3); } }
    const bk = (x, y) => coat(-Math.PI / 2 + Math.asin(clamp(x / ww, -0.9, 0.9)), y, 1.012);
    if (kind !== 'carrick') { LN(Array.from({ length: 10 }, (_, i) => bk(0, 0.565 + (sv - 0.55) * i / 9)), 0.9, 1); for (const e of [-1, 1]) LN(Array.from({ length: 8 }, (_, i) => bk(e * ww * (0.32 + 0.4 * (i / 7) ** 2), 0.565 + 0.17 * i / 7)), 0.8, 2); }
    for (const y of [0.558, 0.534]) LN(Array.from({ length: 9 }, (_, i) => bk((i / 4 - 1) * ww * 0.5, y)), 1.1, 1); for (const e of [-0.42, 0.42]) LN(Array.from({ length: 8 }, (_, q) => bk(e * ww + Math.cos(q / 7 * TAU) * 0.006, 0.546 + Math.sin(q / 7 * TAU) * 0.006)), 1.1, 2);
    if (!sit) LN(Array.from({ length: 10 }, (_, i) => coat(-Math.PI / 2 + 0.03, y0 + 0.004 + (0.5 - y0) * i / 9, 1.006)), 1.1, 1);
  }

  // ─── La tête ───
  const hs = 0.054 + 0.004 * r(20), hy = pose.yaw0 ? 0 : (r(21) - 0.5) * 1.2, nod = (pose.nod || 0) + (r(22) - 0.5) * 0.2 - lean * 0.55 + (sit && lean > 0.6 ? 0.45 : 0), tilt = (r(23) - 0.5) * 0.22, hc = T([0, sv + 0.112 + 0.01 * r(24), 0.012 + hunch * 0.6 + (lean > 0.3 ? 0.02 : 0)]), la = lean + nod, tw2 = twist + hy;
  const H = ([x, y, z]) => { const x1 = x * Math.cos(tilt) - y * Math.sin(tilt), y1 = x * Math.sin(tilt) + y * Math.cos(tilt), y2 = y1 * Math.cos(la) - z * Math.sin(la), z2 = y1 * Math.sin(la) + z * Math.cos(la); return [hc[0] + (x1 * Math.cos(tw2) + z2 * Math.sin(tw2)) * hs, hc[1] + y2 * hs, hc[2] + (-x1 * Math.sin(tw2) + z2 * Math.cos(tw2)) * hs]; };
  tube([T([0, sv + 0.02, -0.01]), H([0, -0.5, -0.12])], () => hs * 0.6, { n: 3, ink: 0.06, kind: 9 });
  const jaw = 0.85 + 0.35 * r(25), gauss = (x, y, a, b, w) => Math.exp(-(((x - a) ** 2 + (y - b) ** 2) / (w * w)));
  { const no = 0.2 + 0.34 * r(26), n = fin > 2 ? 46 : near ? 26 : 8, m = fin > 2 ? 72 : near ? 40 : 10, K = [[-1.08, 0.12, 0.58, 0.3], [-0.98, 0.36 * jaw, 0.76, 0.08], [-0.72, 0.52 * jaw, 0.78, -0.38], [-0.42, 0.62 * (0.6 + 0.4 * jaw), 0.75, -0.7], [-0.05, 0.7, 0.73, -0.88], [0.3, 0.74, 0.78, -0.96], [0.62, 0.7, 0.68, -0.9], [0.86, 0.5, 0.42, -0.68], [0.98, 0.26, 0.12, -0.42], [1.02, 0.05, -0.12, -0.2]], W = track(K, 1), F = track(K, 2), B = track(K, 3);
    const face = (x, y, z) => { if (z < 0.2) return 0; let q = 0; for (const e of [-1, 1]) q += -0.17 * gauss(x, y, e * 0.28, 0.12, 0.17) + 0.06 * gauss(x, y, e * 0.4, -0.18, 0.2); q += no * 1.25 * Math.exp(-((x / (0.1 + 0.06 * smooth(0.2, -0.12, y))) ** 2)) * (y > -0.12 ? smooth(0.42, -0.12, y) ** 1.3 : smooth(-0.3, -0.14, y)); for (const e of [-1, 1]) q += 0.05 * gauss(x, y, e * 0.14, -0.16, 0.07); return q + 0.06 * gauss(x * 0.4, y, 0, 0.36, 0.1) - 0.07 * gauss(x * 0.45, y, 0, -0.52, 0.05) + 0.06 * gauss(x * 0.6, y, 0, -0.88, 0.14); };
    const P = [], I = []; for (let i = 0; i <= n; i++) { const y = -1.08 + 2.1 * i / n, z0 = (F(y) + B(y)) / 2, hz = (F(y) - B(y)) / 2; P.push([]); I.push([]); for (let j = 0; j < m; j++) { const a = j / m * TAU, x = Math.cos(a) * W(y), z = z0 + Math.sin(a) * hz; P[i].push(H([x, y, z + face(x, y, z)])); I[i].push(z > 0.2 ? clamp(0.05 + 0.85 * (gauss(x, y, 0.28, 0.13, 0.12) + gauss(x, y, -0.28, 0.13, 0.12)) + 0.5 * gauss(x * 0.4, y, 0, -0.53, 0.05), 0, 0.9) : 0.05); } }
    sheet(P, true, I, 9, i => { const y = -1.08 + 2.1 * i / n; return H([0, y, (F(y) + B(y)) / 2]); }); }
  if (near) { for (const e of [-1, 1]) { tube([H([e * 0.72, 0.24, -0.08]), H([e * 0.82, 0.06, -0.14]), H([e * 0.72, -0.24, -0.06])], t => hs * (0.13 + 0.06 * Math.sin(t * 3.1)), { n: 5, flat: 0.5, up: [e, 0, 0], ink: 0.08, kind: 9, cap: [0.6, 0.6] }); LN([H([e * 0.12, 0.24, 0.8]), H([e * 0.3, 0.33, 0.8]), H([e * 0.48, 0.24, 0.66])], 1.5, 2); LN([H([e * 0.16, 0.08, 0.66]), H([e * 0.29, 0.15, 0.68]), H([e * 0.42, 0.08, 0.6])], 1.1, 2); LN([H([e * 0.2, -0.24, 0.84]), H([e * 0.34, -0.42, 0.74])], 0.8, 3); } LN([H([-0.26, -0.53, 0.72]), H([0, -0.51, 0.79]), H([0.26, -0.53, 0.72])], 1.3, 2); }

  // ─ cheveux, barbe ─
  const bare = pose.bare === 1 || pose.mort && r(27) > 0.45, hair = 0.22 + 0.5 * r(28), beard = opt.masque ? 1 : de ? 0.3 + 0.7 * r(29) : r(29), hi = 0.2 + 0.5 * r(30);
  const mane = (keysH, mod, gp = 0.9) => loft(keysH, { rings: near ? 14 : 4, segs: near ? 48 : 12, gap: y => gp * smooth(0.62, 0.3, y), mod, X: H, ink: hi, kind: 10, e: 1 });
  if (hair < 0.72) {
    const lg = 0.05, wild = false;
    mane([[lg, lg < -1 ? 0.92 : 0.72, 0.1, lg < -1 ? -1.18 : -0.92], [0.1, 0.84, 0.5, -1.08], [0.5, 0.86, 0.78, -1.1], [0.85, 0.66, 0.62, -0.86], [1.06, 0.34, 0.26, -0.5], [1.12, 0.04, -0.08, -0.16]], (a, y) => 1 + (wild ? 0.2 : 0.045) * (0.4 + Math.sin(a * 11 + y * 5 + ph) * (wild ? Math.sin(a * 5 + ph2 + y * 9) : 1)) * smooth(1.12, 0.9, y));
    for (let i = 0; i < 16; i++) { const a = 0.5 * Math.PI + 1.0 + (TAU - 2) * i / 15; LN(Array.from({ length: 6 }, (_, q) => { const y = 0.95 - (0.95 - Math.max(lg, -0.3)) * (0.15 + 0.8 * r(70 + i)) * q / 5, k = 0.9 * Math.sqrt(Math.max(0.05, 1 - (Math.max(0, y) / 1.15) ** 2)); return H([Math.cos(a) * k, y, -0.12 + Math.sin(a) * k * 1.0]); }), 0.7, 2); }
    if (false) tube([H([0, -0.35, -0.98]), H([0.05, -0.8, -1.25]), H([0, -1.5, -1.3])], t => hs * (0.2 - 0.1 * t), { n: 7, ink: hi, kind: 10, cap: [0.6, 0.8] });
    if (wild && bare) for (let i = 0; i < 9; i++) { const a = r(80 + i) * TAU, q = 0.35 + 0.45 * r(90 + i), b = [Math.cos(a) * q, 0.92 + 0.12 * (1 - q), -0.1 + Math.sin(a) * q]; tube([H(b), H([b[0] * 1.25, b[1] + 0.22, b[2] * 1.2]), H([b[0] * 1.6 + 0.12, b[1] + 0.3 + 0.2 * r(100 + i), b[2] * 1.5])], t => hs * (0.17 - 0.14 * t), { n: 5, segs: 7, ink: hi, kind: 10 }); }
  } else if (hair < 0.86) for (const e of [-1, 1]) tube([H([e * 0.7, 0.34, 0.05]), H([e * 0.86, 0.1, -0.3]), H([e * 0.66, -0.1, -0.72])], () => hs * 0.22, { n: 6, ink: hi, kind: 10, cap: [0.8, 0.8] });
  if (beard < 0.2) { const l = 0.5 + 1.0 * r(31); loft([[-1.0 - l, 0.06, 0.72, 0.5], [-1.0 - l * 0.5, 0.34, 0.92, 0.2], [-0.95, 0.56, 0.98, -0.1], [-0.6, 0.66, 0.9, -0.2], [-0.3, 0.72, 0.6, -0.12]], { rings: near ? 10 : 3, segs: near ? 26 : 8, mod: a => 1 + 0.06 * Math.sin(a * 13 + ph), X: H, ink: hi, kind: 10, e: 1 }); for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.14; LN([H([x, -0.7, 0.94 - Math.abs(x) * 0.5]), H([x * 0.8, -0.95 - l * 0.35, 0.96 - Math.abs(x) * 0.5]), H([x * 0.3, -0.98 - l * 0.8, 0.8])], 0.7, 2); } }
  if (beard < 0.42) for (const e of [-1, 1]) tube([H([e * 0.03, -0.36, 0.84]), H([e * 0.26, -0.42, 0.84]), H([e * (0.5 + 0.3 * r(31.5)), -0.34 + 0.2 * r(32.5), 0.66])], t => hs * (0.12 - 0.08 * t), { n: 6, segs: 7, ink: hi, kind: 10, cap: [0.5, 0.6] });
  else if (beard < 0.56) for (const e of [-1, 1]) tube([H([e * 0.72, 0.1, 0.1]), H([e * 0.72, -0.35, 0.24]), H([e * 0.6, -0.66, 0.38])], t => hs * (0.13 + 0.08 * t), { n: 6, ink: hi, kind: 10, cap: [0.6, 0.8] });

  // ─── Les casques : un profil tourné ───
  const coiffe = h => {
    const m = near ? 40 : 14, tourne = (pr, f, ink = hatInk) => { const P = pr.map(([q, y], i) => Array.from({ length: m }, (_, j) => { const a = j / m * TAU, [dq, dy] = f ? f(a, i) : [1, 0]; return h([Math.cos(a) * q * dq, y + dy, -0.12 + Math.sin(a) * q * dq * 1.2]); })); sheet(P, true, ink, 10, i => h([0, pr[i][1] - 0.2, -0.12])); return P; }, boucle = (P, w, l = 1) => LN([...P, P[0]], w, l), t = r(47);
    if (pose.gradé && t < 0.5 && !opt.masque) { const y = de ? 1.05 : 1.25; tourne(de ? [[0.88, 0.3], [0.9, 0.55], [1.16, 0.95], [0.9, 1.1], [0.02, 1.14]] : [[0.88, 0.3], [0.87, 0.8], [0.8, y], [0.4, y + 0.04], [0.02, y + 0.04]], null, 0.35); const V = [0, 1, 2].map(i => Array.from({ length: 13 }, (_, j) => { const a = Math.PI * (0.16 + 0.68 * j / 12), q = 0.86 + 0.4 * i / 2 * Math.sin((a - 0.4) / 2.34 * Math.PI); return h([Math.cos(a) * 0.9, 0.34 - 0.08 * i, -0.12 + Math.sin(a) * q * 1.16]); })); sheet(V, false, 0.6, 10, () => h([0, -0.4, 0])); LN(V[2], 1.2, 1); return; }
    if (!de) {                                                             // l'Adrian : bombe, bords, cimier, grenade
      boucle(tourne([[1.42, 0.3], [1.2, 0.36], [0.98, 0.44]], a => [1, 0.07 * Math.cos(2 * a) - 0.05 * Math.sin(a)])[0], 1.3); const P = tourne([[0.98, 0.42], [0.98, 0.7], [0.9, 1.02], [0.7, 1.26], [0.4, 1.4], [0.02, 1.44]]); boucle(P[0], 1.2);
      const c = Array.from({ length: 12 }, (_, i) => { const a = -0.35 + i / 11 * 2.9; return h([0, 0.5 + Math.sin(a + 0.25) * 0.97, -0.12 + Math.cos(a + 0.25) * 1.02]); }); tube(c, x => hs * (0.06 + 0.12 * Math.sin(x * 3.1)), { n: 11, segs: 7, ink: hatInk * 0.8, kind: 10 }); if (near) { LN([h([-0.12, 0.6, 1.1]), h([0, 0.86, 1.06]), h([0.12, 0.6, 1.1]), h([-0.12, 0.6, 1.1])], 1.1, 2); }
    } else if (t < 0.13) {                                                 // le casque à pointe, sous son manchon
      boucle(tourne([[1.25, 0.24], [1.05, 0.32], [0.95, 0.4]], a => [1, -0.12 * Math.max(0, Math.sin(a))])[0], 1.2); tourne([[0.95, 0.36], [0.96, 0.75], [0.8, 1.12], [0.45, 1.32], [0.02, 1.38]]); tube([h([0, 1.3, -0.12]), h([0, 1.55, -0.12]), h([0, 2.0, -0.12])], x => hs * (0.2 - 0.17 * x), { n: 5, segs: 9, ink: 0.4, kind: 10 });
    } else {                                                               // le Stahlhelm : la visière, puis la jupe qui descend sur la nuque
      const av = a => Math.max(0, Math.sin(a)), jupe = a => smooth(0.35, -0.2, Math.sin(a)); boucle(tourne([[1.24, 0.3], [1.12, 0.38], [1.03, 0.6]], (a, i) => [1 + 0.12 * av(a) * (1 - i / 2) + 0.06 * jupe(a) * (1 - i / 2), (1 - i / 2) * (0.1 * av(a) - 0.62 * jupe(a))])[0], 1.4); tourne([[1.03, 0.58], [1.0, 0.86], [0.86, 1.14], [0.56, 1.34], [0.02, 1.42]]); for (const e of [-1, 1]) tube([h([e * 0.96, 0.78, 0.14]), h([e * 1.14, 0.78, 0.14])], () => hs * 0.1, { n: 2, segs: 7, ink: 0.4, kind: 10, cap: [0, 1] });
    }
    if (near) LN([h([-0.78, 0.3, 0.1]), h([-0.6, -0.6, 0.4]), h([0, -1.12, 0.55]), h([0.6, -0.6, 0.4]), h([0.78, 0.3, 0.1])], 1, 2);
  };
  if (opt.masque && !pose.mort) { tube([H([0, 0.3, 0.45]), H([0, -0.25, 0.75]), H([0, -0.75, 0.9]), H([0, -1.0, 1.15])], x => hs * (0.78 - 0.42 * x), { n: 8, segs: 18, ink: 0.36, kind: 10, cap: [0.3, 0.4] }); for (const e of [-1, 1]) for (const q of [0.2, 0.26]) LN(Array.from({ length: 15 }, (_, i) => H([e * 0.34 + Math.cos(i / 14 * TAU) * q, 0.12 + Math.sin(i / 14 * TAU) * q, 1.2])), 1.2, 1); }
  if (pose.bande) sheet([0.2, 0.42, 0.7, 0.92].map((y, i) => Array.from({ length: 20 }, (_, j) => { const a = j / 20 * TAU, w = 0.92 - 0.1 * i; return H([Math.cos(a) * w, y, -0.12 + Math.sin(a) * w * 1.16]); })), true, 0, 9, () => H([0, 0.5, -0.1]));
  else if (!bare) coiffe(H);

  // ─── Ce qu'ils tiennent ───
  const h = hands.b?.p || [0, 0.5, 0.1], g = hands.a?.p || h, prop = pose.prop;
  // le fusil : la crosse, le fût, le canon, la culasse ; p = la main, d = le sens, q = ce qui dépasse derrière
  const lebel = (p, d, q, baio) => { const at = t => add(p, d, t - q), b = add(at(0), [0, -0.022, 0]); tube([b, add(at(0.13), [0, -0.012, 0]), at(0.22), at(0.33), at(0.6)], t => 0.021 - 0.011 * Math.min(1, t * 1.9), { n: 9, segs: 8, flat: 1.2, up: Math.abs(d[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], ink: 0.34, kind: 10, cap: [0.3, 0] }); rod(at(0.3), at(de ? 0.72 : 0.75), 0.0072, 0.6); rod(add(at(0.24), [0, 0.006, 0]), add(at(0.24), [0.028, 0.006, 0]), 0.0048, 0.6); for (const t of [0.45, 0.6]) tube([at(t), at(t + 0.012)], () => 0.0125, { n: 1, segs: 8, ink: 0.6, kind: 10 }); if (baio) rod(at(de ? 0.7 : 0.73), at(de ? 0.9 : 1.02), 0.0042, 0.12); };
  if (prop === 'canne0') rod([h[0], h[1] + 0.03, h[2]], [h[0], 0, h[2] + 0.01], 0.0075), tube([[h[0], h[1] + 0.02, h[2]], [h[0], h[1] + 0.045, h[2]]], () => 0.014, { n: 2, ink: 0.4, kind: 10, cap: [1, 1] });
  else if (prop === 'canne') { rod([h[0], h[1] + 0.015, h[2]], [h[0] + 0.01, 0, h[2] + 0.05], 0.0075); tube([[h[0], h[1] + 0.02, h[2] - 0.035], [h[0], h[1] + 0.03, h[2]], [h[0], h[1] + 0.01, h[2] + 0.02]], () => 0.0085, { n: 5, segs: 7, ink: 0.55, kind: 10, cap: [1, 0] }); }
  else if (prop === 'doigt') rod(add(h, hands.b.d, 0.01), add(h, hands.b.d, 0.055), 0.0058, 0.03);
  else if (prop === 'arme') lebel(h, unit(sub(add(g, [0, 0.012, 0]), h)), 0.2, pose.baio);
  else if (prop === 'armeBasse') lebel(h, unit([-0.05, 0.25, 1]), 0.28, r(72) < 0.6);
  else if (prop === 'armeSol') lebel(h, unit([-0.02, 1, 0.03]), 0.2, 0);
  else if (prop === 'pied') lebel([h[0], h[1], h[2]], unit([0.0, 1, 0.02]), h[1] - 0.005, 0);
  else if (prop === 'genoux') lebel([0, h[1], h[2] + 0.01], unit([0.02, 1, -0.03]), h[1] - 0.01, 0);
  else if (prop === 'bretelle') { lebel(add(h, [0.02, 0.02, -0.16]), unit([0.06, 1, -0.16]), 0.22, 0); LN([add(h, [0.02, -0.08, -0.13]), h, add(h, [0.0, 0.1, -0.04]), add(h, [0.03, 0.2, -0.19])], 1.6, 1); }
  else if (prop === 'grenade') { if (de) { rod(add(h, [0, -0.02, 0]), add(h, [0, 0.13, -0.03]), 0.009, 0.25); tube([add(h, [0, 0.12, -0.028]), add(h, [0, 0.18, -0.04])], () => 0.024, { n: 2, segs: 10, ink: 0.5, kind: 10, cap: [0.2, 0.2] }); } else tube([add(h, [0, 0.0, 0.01]), add(h, [0, 0.03, 0.01]), add(h, [0, 0.055, 0.01])], t => 0.012 + 0.014 * Math.sin(t * 3.1), { n: 6, segs: 10, ink: 0.5, kind: 10 }); }
  else if (prop === 'pistolet') { const d = unit([0, 0.35, 1]); rod(h, add(h, d, 0.1), 0.008, 0.6); rod(h, add(h, [0, -0.04, -0.01]), 0.009, 0.5); }
  else if (prop === 'jumelles') for (const e of [-1, 1]) { const m = H([e * 0.3, 0.12, 1.0]); tube([m, add(m, unit(sub(H([0, 0.12, 3]), H([0, 0.12, 0]))), 0.075)], t => 0.012 + 0.008 * t, { n: 3, segs: 10, ink: 0.6, kind: 10, cap: [0.2, 0.2] }); }
  else if (prop === 'pelle') { const d = unit(sub(g, h)), t = add(g, d, 0.2); rod(add(h, d, -0.08), t, 0.009, 0.3); box(add(t, d, 0.05), 0.09, 0.012, 0.1, p => p, 0.5, 10); }
  else if (prop === 'gamelle') { tube([add(g, [0.02, 0.0, 0.02]), add(g, [0.02, 0.05, 0.02])], () => 0.045, { n: 2, segs: 14, ink: 0.35, kind: 10, cap: [0.1, 0.1] }); rod(h, H([0, -0.5, 0.95]), 0.004, 0.3); }
  else if (prop === 'lettre') { const c = add(mix(g, h, 0.5), [0, 0.0, 0.01]); box(c, 0.1, 0.004, 0.12, p => add(c, [p[0] - c[0], (p[1] - c[1]) + (p[2] - c[2]) * 0.4, (p[2] - c[2]) * 0.9]), 0, 9); }
  else if (prop === 'obus') { const c = mix(g, h, 0.5); tube([add(c, [-0.17, -0.02, 0.03]), add(c, [0.1, 0.03, 0.03]), add(c, [0.16, 0.042, 0.03]), add(c, [0.24, 0.057, 0.03])], t => 0.036 * (t < 0.6 ? 1 : 1 - (t - 0.6) * 2.2), { n: 9, segs: 12, ink: 0.35, kind: 10, cap: [0.1, 0.1] }); }
  else if (prop === 'journal') { const c = mix(g, h, 0.5), f = (v, u) => add(c, [(u - 0.5) * 0.32, (v - 0.42) * 0.2, 0.025 - Math.abs(u - 0.5) * 0.09 + (v - 0.5) * 0.05]); sheet(Array.from({ length: 9 }, (_, i) => Array.from({ length: 13 }, (_, j) => f(i / 8, j / 12))), false, 0, 9, () => add(c, [0, 0, -1])); const ed = []; for (const [a, b, d, e] of [[0, 0, 0, 1], [0, 1, 1, 0], [1, 1, 0, -1], [1, 0, -1, 0]]) for (let i = 0; i <= 6; i++) ed.push(f(a + d * i / 6, b + e * i / 6)); LN(ed, 1.2, 1); LN([f(0, 0.5), f(1, 0.5)], 1, 1); const pt = (v, a, b, w, l) => LN([0, 0.5, 1].map(t => add(f(v, a + (b - a) * t), [0, 0, 0.003])), w, l), pb = (v, a, b, w, l) => LN([0, 0.5, 1].map(t => add(f(v, a + (b - a) * t), [0, 0, -0.003])), w, l); for (const q of [pt, pb]) for (const o of [0.04, 0.54]) { q(0.88, o, o + 0.4, 2.2, 1); for (let i = 0; i < 9; i++) for (const m of [0, 0.21]) q(0.76 - i * 0.075, o + m, o + m + 0.12 + 0.07 * r(110 + i), 0.55, 2); } }
  else if (prop === 'livre') { const c = add(mix(g, h, 0.5), [0, 0.03, 0.0]); for (const e of [-1, 1]) box([0, 0, 0], 0.085, 0.012, 0.11, ([x, y, z]) => { const a = 0.35 * e, X = (x + e * 0.043), q = z * 0.8 - y * 0.6; return add(c, [X * Math.cos(a) - y * Math.sin(a) * 0, Math.abs(X) * 0.35 + z * 0.6 + y * 0.8, q]); }, 0.12, 9); }
  else if (prop === 'montre') { const c = add(h, [-0.02, 0.012, 0.012]); tube([add(c, [0, -0.002, 0]), add(c, [0, 0.003, 0.002])], () => 0.0135, { n: 1, segs: 14, ink: 0, kind: 9, cap: [0.2, 0.2] }); LN([c, T([-0.01, 0.55, dp + belly + 0.02]), T([-s * 0.45, 0.56, dp * 0.9 + belly])], 1, 1); }
  else if (prop === 'caisse') { const c = add(mix(g, h, 0.5), [0, 0.065, 0.03]); box(c, 0.26, 0.16, 0.17, p => p, 0.22, 6, 3); }
  else if (prop === 'fusil') { const a = add(h, [0, -0.12, 0.03]), b = [h[0] + 0.03, 1.12, h[2] - 0.32], d = unit(sub(b, a)); tube([a, add(a, d, 0.1), add(a, d, 0.2)], t => 0.022 - 0.01 * t, { n: 5, flat: 0.5, up: [1, 0, 0], ink: 0.4, kind: 10, cap: [0.5, 0] }); rod(add(a, d, 0.18), b, 0.0085, 0.5); rod(b, add(b, d, 0.1), 0.0035, 0.3); LN(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return coat(Math.PI / 2 + 0.7 - 1.5 * t, 0.56 + (sv - 0.54) * t, 1.03); }), 1.6, 1); }
  else if (prop === 'pique') { rod([h[0], 0, h[2]], [h[0], 1.2, h[2] - 0.01], 0.0085, 0.4); tube([[h[0], 1.18, h[2] - 0.01], [h[0], 1.23, h[2] - 0.01], [h[0], 1.31, h[2] - 0.01]], t => 0.016 * Math.sin(0.5 + t * 2.6), { n: 7, flat: 0.35, up: [0, 0, 1], ink: 0.2, kind: 10 }); }
  else if (prop === 'sac') { const c = T([0, 0.78, -dp - 0.12]), q = th => 1 + 0.05 * Math.sin(th * 7 + ph) + 0.03 * Math.sin(th * 3); loft([[-0.17, 0.05, 0.06, -0.06], [-0.14, 0.13, 0.12, -0.13], [-0.03, 0.17, 0.13, -0.17], [0.08, 0.13, 0.11, -0.12], [0.15, 0.055, 0.08, 0.0], [0.17, 0.03, 0.08, 0.04], [0.2, 0.06, 0.1, 0.02]], { rings: near ? 20 : 5, segs: near ? 34 : 10, mod: q, X: ([x, y, z]) => add(c, [x, y * 0.95 + z * 0.15, z - y * 0.25]), ink: 0.12, kind: 10, e: 1 }); }
  else if (prop === 'rat' || prop === 'ratSol') { const sol = prop === 'ratSol', c = sol ? [h[0] + 0.02, 0.018, h[2] + 0.11] : add(h, [0, -0.16, 0.01]), P = p => (sol ? add(c, [p[0], p[2], p[1]]) : add(c, p)); tube([P([0, 0.055, 0]), P([0, 0.02, 0]), P([0, -0.03, 0.003]), P([0, -0.065, 0.004])], t => [0.008, 0.022, 0.017, 0.005][Math.min(3, Math.round(t * 3))] * 1.0, { n: 9, ink: 0.6, kind: 10, cap: [0.5, 1] }); tube([P([0, 0.06, 0]), P([0.012, 0.11, 0]), sol ? P([-0.02, 0.17, -0.012]) : h], () => 0.003, { n: 6, segs: 5, ink: 0.3, kind: 10 }); for (const e of [-1, 1]) { LN([P([e * 0.014, -0.02, 0.01]), P([e * 0.03, -0.032, 0.02])], 1.2, 1); LN([P([e * 0.016, 0.03, 0.01]), P([e * 0.032, 0.022, 0.02])], 1.2, 1); } }
  else if (prop === 'pipe') { const m = H([0.12, -0.5, 0.78]), b = add(h, [-0.005, 0.02, 0.025]); rod(m, b, 0.0042, 0.4); tube([add(b, [0, -0.012, 0]), add(b, [0, 0.022, 0.004])], t => 0.0115 + 0.003 * t, { n: 3, ink: 0.5, kind: 10, cap: [1, 0] }); for (let i = 0; i < 3; i++) LN(Array.from({ length: 12 }, (_, q) => add(b, [0.014 * Math.sin(q * 0.8 + i * 2) + i * 0.006, 0.03 + q * 0.02, 0.01 * Math.cos(q * 0.7 + i)])), 0.6, 1); }
  else if (prop === 'longueVue') { const m = H([0.28, 0.12, 0.85]), d = unit(sub(add(mix(g, h, 0.3), [0, 0.03, 0]), m)); tube([m, add(m, d, 0.12)], () => 0.011, { n: 3, ink: 0.35, kind: 10, cap: [0.3, 0] }); tube([add(m, d, 0.1), add(m, d, 0.24)], () => 0.0155, { n: 4, ink: 0.5, kind: 10, cap: [0.2, 0.2] }); }
  else if (prop === 'parapluie') { const b = add(h, [-0.01, 0.42, -0.05]), d = unit(sub(b, h)), X = unit(cross([0, 0, 1], d)), Z = cross(d, X); rod(add(h, d, -0.07), add(b, d, 0.05), 0.006); const R = 0.3 + 0.05 * r(51), m = near ? 40 : 16, P = Array.from({ length: near ? 11 : 5 }, (_, i, n = near ? 10 : 4) => { const t = i / n; return Array.from({ length: m }, (_, j) => { const a = j / m * TAU, w = Math.abs(Math.sin(a * 4)) ** 0.8, q = R * Math.sin(t * 1.35) * (1 - 0.09 * w * t * t); return add(add(add(b, X, Math.cos(a) * q), Z, Math.sin(a) * q), d, -0.17 * (1 - Math.cos(t * 1.35)) * 1.25 + 0.025 * w * t * t); }); }); sheet(P, true, 0.5, 10, () => add(b, d, -0.3)); LN([...P[P.length - 1], P[P.length - 1][0]], 1.3, 1); for (let i = 0; i < 8; i++) LN(P.map(q => add(q[Math.round(i * m / 8) % m], d, 0.002)), 1, 1); }
  else if (prop === 'violon') { const a = T([-s * 0.45, sv + 0.075, 0.055]), d = unit(sub(g, a)), u = unit(cross(d, [0, 1, 0])), n = cross(u, d), V = (t, w, k) => add(add(add(a, d, t), u, w), n, k), pr = [[0, 0.01], [0.012, 0.03], [0.035, 0.034], [0.055, 0.022], [0.07, 0.023], [0.09, 0.03], [0.108, 0.018], [0.112, 0.006]]; for (const k of [0.009, -0.009]) sheet(pr.map(([t, w]) => [-1, -0.5, 0, 0.5, 1].map(q => V(t, q * w, k))), false, 0.35, 10, () => V(0.05, 0, 0)); sheet(pr.map(([t, w]) => [V(t, w, -0.009), V(t, w, 0.009)]), false, 0.45, 10, () => V(0.05, 0, 0)); sheet(pr.map(([t, w]) => [V(t, -w, -0.009), V(t, -w, 0.009)]), false, 0.45, 10, () => V(0.05, 0, 0)); LN([...pr.map(([t, w]) => V(t, w, 0.0095)), ...[...pr].reverse().map(([t, w]) => V(t, -w, 0.0095))], 1.1, 1); rod(V(0.08, 0, 0.012), add(g, d, 0.03), 0.006, 0.6); rod(add(h, [0.05, -0.03, -0.02]), add(V(0.085, 0, 0.02), [-0.1, 0.05, 0.06]), 0.003, 0.5); }
  else if (prop === 'lanterne') { const c = add(h, [0, -0.075, 0.005]); LN([add(c, [-0.022, 0.03, 0]), add(c, [0, 0.07, 0]), add(c, [0.022, 0.03, 0])], 1.3, 1); box(c, 0.044, 0.06, 0.044, p => p, 1.5, 2); box(add(c, [0, -0.036, 0]), 0.056, 0.012, 0.056, p => p, 0.6); tube([add(c, [0, 0.03, 0]), add(c, [0, 0.055, 0])], t => 0.036 * (1 - 0.85 * t), { n: 3, ink: 0.6, kind: 10 }); }
  if (false) { const e = r(53) < 0.5 ? -1 : 1, c = [e * (s * 1.12), 0.42, 0.02]; box(c, 0.04, 0.12, 0.17, p => p, 0.4, 10); LN(Array.from({ length: 14 }, (_, i) => { const t = i / 13; return coat(Math.PI / 2 - e * (0.75 - 1.5 * t), 0.5 + (sv - 0.48) * t, 1.035); }), 1.5, 1); }
  // couché : tout le corps bascule, sur le ventre ou sur le dos
  if (pose.lie) { const l = pose.lie, V = v => (l > 0 ? [v[0], v[2], -v[1]] : [v[0], -v[2], v[1]]), P = v => { const q = V([v[0], v[1] - 0.5, v[2]]); q[1] += l > 0 ? 0.1 : 0.085; return q; }; for (const f of surfs) { f.P = f.P.map(q => q.map(P)); f.N = f.N.map(q => q.map(V)); } for (const f of flats) { f.p = f.p.map(P); f.o = P(f.o); } for (const f of lines) f.p = f.p.map(P); }
  return { surfs, flats, lines, size: 34.5 + 3.5 * r(54), head: pose.lie ? 0.2 : hc[1], pose: pose.n, dark, lie: pose.lie || 0 };
}

/* Les contours d'un modèle vu de `eye` (dans son repère) : là où la surface se dérobe
   au regard. Rend des lignes brisées. */
export function contours(S, eye) {
  const out = [];
  for (const f of S.surfs) {
    const { P, N, m, n, wrap } = f, v = new Float32Array(m * n), pts = new Map(), link = new Map();
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const p = P[i][j], q = N[i][j]; v[i * n + j] = (eye[0] - p[0]) * q[0] + (eye[1] - p[1]) * q[1] + (eye[2] - p[2]) * q[2]; }
    const at = k => P[(k / n) | 0][k % n], cut = (a, b) => { if (a > b) [a, b] = [b, a]; const id = a * 65536 + b; if (!pts.has(id)) { const t = v[a] / (v[a] - v[b]); pts.set(id, mix(at(a), at(b), t)); link.set(id, []); } return id; };
    const tri = (a, b, c) => { const s = [v[a] > 0, v[b] > 0, v[c] > 0]; if (s[0] === s[1] && s[1] === s[2]) return; const e = []; if (s[0] !== s[1]) e.push(cut(a, b)); if (s[1] !== s[2]) e.push(cut(b, c)); if (s[0] !== s[2]) e.push(cut(a, c)); link.get(e[0]).push(e[1]); link.get(e[1]).push(e[0]); };
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < (wrap ? n : n - 1); j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; tri(a, b, d); tri(a, d, c); }
    const seen = new Set(), walk = s => { const l = [pts.get(s)]; seen.add(s); let k = s; for (;;) { const q = link.get(k).find(z => !seen.has(z)); if (q === undefined) break; seen.add(q); l.push(pts.get(q)); k = q; } if (l.length > 2 && link.get(k).includes(s)) l.push(l[0]); if (l.length > 1) out.push(l); };
    for (const [k, l] of link) if (l.length === 1 && !seen.has(k)) walk(k); for (const k of link.keys()) if (!seen.has(k)) walk(k);
  }
  return out;
}
