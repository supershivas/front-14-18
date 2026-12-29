/* Le terrain : trois kilomètres sur deux et demi de front, sans une seule donnée en
   mémoire que la formule. Unité : 1 = 5 cm (20 = un mètre). x vers l'est, z vers le sud ;
   les Allemands au nord (z négatif), sur la crête ; les Français au sud.

   sol(x, z)     la hauteur en un point (cratères, tranchées, routes compris)
   grille(...)   la même chose, pour toute une tuile, en une fois
   lignes        les tranchées : { pts, hw, d, camp, type } ; segs : leurs segments */
import { h2, noise, fbm, clamp, smooth } from './outils.js?v=1.1.0';

export const DEMI_X = 30000, DEMI_Z = 24000, EAU = -440;
export const front = x => 1500 * Math.sin(x / 9000) + 800 * Math.sin(x / 3700 + 1);
export const demi = x => 1250 + 1500 * noise(x / 5200, 3, 900);             // la moitié du no man's land : 60 à 140 m
export const ruisseau = x => 15600 + 1300 * Math.sin(x / 6500) + 420 * Math.sin(x / 2300 + 2);
export const VILLAGE = { x: -9000, z: 9300, r: 2900 }, FORT = { x: -17500, z: -13800 }, FERME = { x: 7200 }, BOIS = { x: 15500, z: -2600, rx: 4600, rz: 3300 }, ENTONNOIR = { x: -2600, r: 880 };
export const bord = (x, z) => smooth(DEMI_X + 1500, DEMI_X - 3500, Math.abs(x)) * smooth(DEMI_Z + 1500, DEMI_Z - 3500, Math.abs(z));

export const noiseSol = (x, z) => noise(x / 130, z / 130, 963);
// ─── Les grandes formes ───
export function relief(x, z) {
  let y = 1000 * (fbm(x / 17000 + 5, z / 17000 + 9, 901) - 0.5) + 150 * (noise(x / 2600, z / 2600, 905) - 0.5) + 26 * (noise(x / 520, z / 520, 906) - 0.5);
  const f = z - front(x); y += 760 * smooth(-1500, -15000, f) + 1000 * smooth(20000, 34000, z) + 1500 * fbm(x / 26000, z / 26000, 907) * smooth(24000, 60000, Math.hypot(x * 0.8, z)) ;
  const r = Math.abs(z - ruisseau(x)); if (r < 4200) { const k = smooth(4200, 260, r); y += (EAU + 16 - y) * k; if (r < 210) y -= 62 * smooth(210, 95, r); }
  const v = Math.hypot(x - VILLAGE.x, z - VILLAGE.z); if (v < 4500) y += (VILY - y) * 0.75 * smooth(4500, 2400, v);
  const q = Math.hypot(x - FORT.x, (z - FORT.z) * 1.3); if (q < 5200) y += (FORY - y) * smooth(5200, 2600, q);
  return y;
}
let VILY = 0, FORY = 0; { const a = relief(VILLAGE.x + 6000, VILLAGE.z - 1500), b = relief(FORT.x + 6000, FORT.z); VILY = a; FORY = b + 260; }

// la violence du bombardement, de 0 à 1
export function battu(x, z) {
  const f = z - front(x), w = demi(x), n = noise(x / 1500, z / 1500, 911); let k = Math.abs(f) < w ? 1 : f > 0 ? Math.exp(-(f - w) / 3300) : Math.exp(-(-f - w) / 5200);
  k *= 0.45 + 0.9 * n; const r = Math.abs(z - ruisseau(x)); k = Math.max(k, 0.55 * smooth(3200, 900, Math.hypot(x - VILLAGE.x, z - VILLAGE.z)) * n, 0.85 * smooth(4200, 1500, Math.hypot(x - FORT.x, z - FORT.z)));
  return clamp(k * bord(x, z) * smooth(120, 420, r));
}

// ─── Les tranchées ───
export const lignes = [], segs = []; const SC = 500, carte = new Map(), cl = (i, j) => i * 4096 + j;
function ligne(pts, o) {
  const L = { pts, ...o, n: lignes.length }; lignes.push(L); let u = 0;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], l = Math.hypot(bx - ax, bz - az); if (l < 1) continue;
    // par endroits, la terre s'est effondrée
    const e = o.type === 'creux' ? 0 : smooth(0.7, 0.8, noise(ax / 700, az / 700, 921)) * battu(ax, az), s = { ax, az, bx, bz, l, hw: L.hw, d: L.d * (1 - 0.72 * e), casse: e, L, k, u }; u += l; segs.push(s); s.id = segs.length;
    for (let i = Math.floor((Math.min(ax, bx) - 90) / SC); i <= Math.floor((Math.max(ax, bx) + 90) / SC); i++) for (let j = Math.floor((Math.min(az, bz) - 90) / SC); j <= Math.floor((Math.max(az, bz) + 90) / SC); j++) { const q = cl(i, j); if (!carte.has(q)) carte.set(q, []); carte.get(q).push(s); }
  }
}
export const LIGNES = { fr: [0, 2000, 6600], de: [0, 2500, 8200] };
export const zLigne = (camp, n, x) => (camp === 'fr' ? front(x) + demi(x) + LIGNES.fr[n] + (n ? 300 * Math.sin(x / 2100 + n) : 0) : front(x) - demi(x) - LIGNES.de[n] - (n ? 340 * Math.sin(x / 2400 + n) : 0));
for (const camp of ['fr', 'de']) for (let n = 0; n < 3; n++) {
  const s = camp === 'fr' ? 1 : -1, pts = []; let x = -DEMI_X + 1500, k = 0;
  // une baie de tir, un pare-éclats, une baie de tir…
  while (x < DEMI_X - 1500) {
    if (Math.abs(x - ENTONNOIR.x) < 0) break; const b = (n < 2 ? 175 : 300) + 50 * h2(k, n, 930 + s), t = (n < 2 ? 78 : 60), r = n < 2 ? 72 : 46, z = zLigne(camp, n, x), z2 = zLigne(camp, n, x + b);
    pts.push([x, z], [x + b, z2], [x + b, z2 + s * r], [x + b + t, z2 + s * r]); x += b + t; k++;
  }
  ligne(pts, { hw: n ? 10.5 : 11.5, d: camp === 'de' ? 45 : 41, camp, type: 'ligne', rang: n });
}
export const BOYAUX = [];
for (const camp of ['fr', 'de']) for (let k = 0, x = -DEMI_X + 3200; x < DEMI_X - 3000; k++, x += 2300 + 900 * h2(k, 5, 940)) {
  // un boyau en zigzag, de la première ligne à l'arrière
  const s = camp === 'fr' ? 1 : -1, z0 = zLigne(camp, 0, x), fin = (camp === 'fr' ? 10200 : 11200) - demi(x) - 800, pts = [[x, z0]]; let q = 0, z = 0;
  while (z < fin) { z += 170 + 70 * h2(k, q, 941); q++; pts.push([x + (q % 2 ? 1 : -1) * (70 + 50 * h2(k, q, 942)) + 260 * Math.sin(z / 1500 + k), z0 + s * z]); }
  ligne(pts, { hw: 9, d: 37, camp, type: 'boyau' }); BOYAUX.push({ x, z: z0, camp, k });
  // une sape vers le poste d'écoute
  if (k % 2 === 0) { const l = 420 + 420 * h2(k, 7, 943), P = [[x + 700, zLigne(camp, 0, x + 700)]]; for (let q = 1; q <= 3; q++) P.push([x + 700 + (q % 2 ? 60 : -40), P[0][1] - s * l * q / 3]); const [a, b] = P[3]; ligne(P, { hw: 8.5, d: 34, camp, type: 'sape' }); ligne([[a - 55, b], [a + 55, b]], { hw: 11, d: 34, camp, type: 'poste' }); }
}
// ─── Les routes ───
export const ROUTES = [];
{ const a = []; for (let z = 24000; z >= -24000; z -= 400) a.push([VILLAGE.x + 700 + 900 * Math.sin((z - VILLAGE.z) / 6000), z]); ROUTES.push({ pts: a, hw: 62, nom: 'nord' }); const b = []; for (let x = -31000; x <= 31000; x += 400) b.push([x, 11100 + 500 * Math.sin(x / 5200) + (x - VILLAGE.x) * 0.02]); ROUTES.push({ pts: b, hw: 55, nom: 'rocade' }); }
{ // le chemin creux, entre les lignes
  const x0 = VILLAGE.x + 11000, P = []; for (let q = 0; q <= 14; q++) P.push([x0 + q * 330, front(x0) + 500 - 620 * Math.sin(q / 14 * 3)]); ligne(P, { hw: 52, d: 30, type: 'creux', camp: '' }); }
const dSeg = (x, z, s) => { const dx = s.bx - s.ax, dz = s.bz - s.az, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / (s.l * s.l)); return Math.hypot(x - s.ax - dx * t, z - s.az - dz * t); };
export const autour = (x, z) => carte.get(cl(Math.floor(x / SC), Math.floor(z / SC))) || [];
export function tranchee(x, z, sauf) { let b = null, m = 1e9; for (const s of autour(x, z)) { if (s.L === sauf) continue; const e = dSeg(x, z, s) - s.hw; if (e < m) { m = e; b = s; } } return b ? { e: m, s: b } : null; }
const routeCarte = new Map(); for (const r of ROUTES) for (let k = 1; k < r.pts.length; k++) { const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k], s = { ax, az, bx, bz, l: Math.hypot(bx - ax, bz - az), hw: r.hw }; for (let i = Math.floor((Math.min(ax, bx) - 200) / SC); i <= Math.floor((Math.max(ax, bx) + 200) / SC); i++) for (let j = Math.floor((Math.min(az, bz) - 200) / SC); j <= Math.floor((Math.max(az, bz) + 200) / SC); j++) { const q = cl(i, j); if (!routeCarte.has(q)) routeCarte.set(q, []); routeCarte.get(q).push(s); } }
export const route = (x, z) => { let m = 1e9; for (const s of routeCarte.get(cl(Math.floor(x / SC), Math.floor(z / SC))) || []) m = Math.min(m, dSeg(x, z, s) - s.hw); return m; };

// ─── Les cratères : chaque case de 25 m a les siens, toujours les mêmes ───
const memo = new Map();
export function crateres(i, j) {
  const q = cl(i, j); let l = memo.get(q); if (l) return l; l = []; const cx = (i + 0.5) * SC, cz = (j + 0.5) * SC, k = battu(cx, cz);
  if (k > 0.015) for (const [n, r0, r1, p, sd] of [[12, 16, 42, 0.5, 951], [3.8, 45, 92, 0.46, 952], [0.4, 105, 185, 0.38, 953]]) {
    const w = n * k * (0.6 + 0.8 * h2(i, j, sd)), m = Math.floor(w) + (h2(i, j, sd + 10) < w % 1 ? 1 : 0);
    for (let a = 0; a < m; a++) { const x = (i + h2(i * 31 + a, j, sd + 20)) * SC, z = (j + h2(i * 31 + a, j, sd + 30)) * SC, r = r0 + (r1 - r0) * h2(i * 31 + a, j, sd + 40) ** 1.6; if (r > 100 && Math.abs(z - ruisseau(x)) < 500) continue; l.push({ x, z, r, p: r * p * (0.75 + 0.4 * h2(i * 31 + a, j, sd + 50)), t: h2(i * 31 + a, j, sd + 60) }); }
  }
  // l'entonnoir de mine
  { const x = ENTONNOIR.x, z = front(x); if (Math.abs(cx - x) < 1500 && Math.abs(cz - z) < 1500 && Math.floor(x / SC) === i && Math.floor(z / SC) === j) l.push({ x, z, r: ENTONNOIR.r, p: 330, t: -1, mine: true }); }
  memo.set(q, l); return l;
}
const ENT = { x: ENTONNOIR.x, z: front(ENTONNOIR.x), r: ENTONNOIR.r, p: 330, t: -1, mine: true };
function ramasse(x0, x1, z0, z1) {
  const l = [], s = new Set(), i0 = Math.floor((x0 - 240) / SC), i1 = Math.floor((x1 + 240) / SC), j0 = Math.floor((z0 - 240) / SC), j1 = Math.floor((z1 + 240) / SC);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const c of crateres(i, j)) if (!c.mine && c.x + c.r * 1.35 > x0 && c.x - c.r * 1.35 < x1 && c.z + c.r * 1.35 > z0 && c.z - c.r * 1.35 < z1) l.push(c);
  if (ENT.x + ENT.r * 1.4 > x0 && ENT.x - ENT.r * 1.4 < x1 && ENT.z + ENT.r * 1.4 > z0 && ENT.z - ENT.r * 1.4 < z1) l.push(ENT);
  for (let i = Math.floor(x0 / SC); i <= Math.floor(x1 / SC); i++) for (let j = Math.floor(z0 / SC); j <= Math.floor(z1 / SC); j++) for (const g of carte.get(cl(i, j)) || []) s.add(g);
  return [l.sort((a, b) => a.t - b.t), [...s]];
}
// un cratère efface ce qu'il y avait, creuse son bol et rejette une lèvre
function creuse(o, c, dx, dz) {
  const g = Math.atan2(dz, dx), q = Math.hypot(dx, dz) / (c.r * (1 + 0.09 * Math.sin(g * 3 + c.t * 40) + 0.06 * Math.sin(g * 7 + c.t * 90))); if (q >= 1.35) return o;
  const lev = c.p * 0.3, b = q < 1 ? -c.p * (1 - q ** 2.3) + lev * q ** 4 : lev * smooth(1.35, 1, q), w = q < 0.75 ? 1 : smooth(1.3, 0.75, q); return o * (1 - w) + (c.o0 ??= avant(c)) * w + b;
}
// la hauteur qu'avait le sol au centre du cratère, juste avant l'obus
function avant(c) { if (c.mine) return 0; let o = 0; for (const d of ramasse(c.x, c.x, c.z, c.z)[0]) { if (d.t >= c.t) break; o = creuse(o, d, c.x - d.x, c.z - d.z); } return Math.max(-340, o); }
/* le profil d'une tranchée : e = la distance à sa paroi, et tout autour le parapet */
function tailleT(o, e, d) { if (e > 62) return o; const cal = smooth(6, 62, e), par = 11 * smooth(5, 14, e) * smooth(56, 24, e) * Math.min(1, d / 38); return o * cal + par - d * (e <= 0 ? 1 : smooth(8, 0, e)) * 1; }

// la terre retournée n'est jamais plate : des mottes, des bourrelets
const mottes = (x, z, k) => (k < 0.04 ? 0 : k * (9 * (noise(x / 47, z / 47, 961) - 0.5) + 5.5 * (noise(x / 19, z / 19, 962) - 0.5)));
export function sol(x, z) {
  const [C, S] = ramasse(x, x, z, z); let o = 0; for (const c of C) o = creuse(o, c, x - c.x, z - c.z);
  o += mottes(x, z, battu(x, z)); let e = 1e9, d = 0; for (const s of S) { const q = dSeg(x, z, s) - s.hw; if (q < e) { e = q; d = s.d; } }
  const r = route(x, z); if (r < 40) o *= 0.35 + 0.65 * smooth(-10, 40, r) * 1; return relief(x, z) + tailleT(o, e, d);
}
/* Une tuile de n × n points, au pas donné. De loin, les tranchées s'élargissent pour
   rester visibles entre deux mailles. Rend aussi la terre remuée (0 à 1). */
export function grille(x0, z0, pas, n) {
  const N = n * n, Y = new Float32Array(N), E = new Float32Array(N).fill(1e9), Dp = new Float32Array(N), Rm = new Float32Array(N), [C, S] = ramasse(x0, x0 + (n - 1) * pas, z0, z0 + (n - 1) * pas), large = Math.max(0, pas * 0.95 - 10);
  const zone = (a, b, c, d, f) => { for (let j = Math.max(0, Math.ceil((c - z0) / pas)); j <= Math.min(n - 1, Math.floor((d - z0) / pas)); j++) for (let i = Math.max(0, Math.ceil((a - x0) / pas)); i <= Math.min(n - 1, Math.floor((b - x0) / pas)); i++) f(j * n + i, x0 + i * pas, z0 + j * pas); };
  for (const c of C) { if (c.r < pas * 0.8) continue; const R = c.r * 1.36; zone(c.x - R, c.x + R, c.z - R, c.z + R, (k, x, z) => { Y[k] = creuse(Y[k], c, x - c.x, z - c.z); }); }
  if (pas < 150) for (const s of S) { const R = 64 + s.hw + large; zone(Math.min(s.ax, s.bx) - R, Math.max(s.ax, s.bx) + R, Math.min(s.az, s.bz) - R, Math.max(s.az, s.bz) + R, (k, x, z) => { const e = dSeg(x, z, s) - s.hw - large; if (e < E[k]) { E[k] = e; Dp[k] = s.d / (1 + large / 40); } }); }
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const x = x0 + i * pas, z = z0 + j * pas, r = route(x, z); if (pas < 30) Y[k] += mottes(x, z, battu(x, z)); if (r < 40) Y[k] *= 0.35 + 0.65 * smooth(-10, 40, r); Rm[k] = Math.min(1, (E[k] < 60 ? 0.7 : 0) + Math.abs(Y[k]) / 14); Y[k] = relief(x, z) + tailleT(Y[k], E[k], Dp[k]); }
  return { Y, Rm };
}
export function pente(x, z, e = 9) { const a = sol(x - e, z), b = sol(x + e, z), c = sol(x, z - e), d = sol(x, z + e), l = Math.hypot(a - b, 2 * e, c - d); return [(a - b) / l, 2 * e / l, (c - d) / l]; }
