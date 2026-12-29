/* La main du graveur : `outil` trace un trait (tremblé, pression, effilé), `tailler`
   pose une passe entière de hachures. Rien ici ne dépend de la page : les cinq passes
   se font en même temps, chacune par un ouvrier. */
import { h2, noise, fbm, clamp, smooth } from './outils.js?v=1.3.0';

export const PASSES = 5;
/* Quatre mains. gravure : l'eau-forte. pinceau et marqueur viennent des carnets de Jérôme
   (lescarnets.fr, 2018-2021). pinceau : des masses noires dont le bord se défait en touches
   courtes, qui suivent la forme et ne se croisent pas. marqueur : trois feutres calibrés,
   un trait égal aux bouts ronds, des hachures dans un seul sens, des tirets au sol.
   ligne : la ligne claire, un trait égal, pas d'ombre. */
export const MAINS = [['gravure', 'Eau-forte'], ['pinceau', 'Feutre pinceau'], ['marqueur', 'Marqueur 3 pointes'], ['ligne', 'Ligne claire']];
export const POINTES = [0.05, 0.3, 0.5];                                  // les feutres, en mm
export const seuilNoir = (style, night) => (style === 'pinceau' ? (night ? 0.6 : 0.5) : style === 'marqueur' ? 0.7 : 2);
/* Les passes du pinceau et du marqueur. th : la valeur où elle commence ; fin : celle où elle
   s'arrête, comptée depuis le noir ; esp : l'écart, en mm ; ep : l'épaisseur (de, à), ou la
   pointe ; long : la longueur (de, à) ; sol : au sol seulement. */
const PASSE = {
  pinceau: [null, { th: 0.27, fin: -0.04, esp: 1.5, ep: [0.28, 0.6], long: [1.6, 7] }, { th: 0.37, fin: 0, esp: 0.98, ep: [0.42, 0.85], long: [2, 8] }, { noir: -0.06, fin: 0.05, esp: 0.72, ep: [0.55, 0.95], long: [2.5, 9] }],
  marqueur: [{ th: 0.13, fin: 9, esp: 2.6, pointe: 0, long: [0.5, 3.4], sol: true }, { th: 0.32, fin: 9, esp: 0.52, pointe: 0, long: [3, 13] }, { th: 0.48, fin: 9, esp: 0.8, pointe: 1, long: [3, 12] }, { th: 0.59, fin: 9, esp: 0.5, pointe: 2, long: [2.5, 12] }],
};
// Leur sens, par matière : un seul, à peine tourné d'une passe à l'autre
const SENS = {
  pinceau: { 0: -38, 1: 86, 2: 86, 3: 84, 4: 3, 5: 0, 6: 86, 8: 74, 9: 70, 10: 72, 11: 62, 12: 34, 13: 84, 14: 14, 15: 88 },
  marqueur: { 0: 0, 1: 84, 2: 86, 3: 88, 4: 2, 5: 0, 6: 86, 8: 80, 9: 76, 10: 80, 11: 58, 12: 40, 13: 86, 14: 82, 15: 88 },
};
export const plume = (mm, fine) => 0.185 * mm * (1.3 - fine * 0.6);
export function outil(ctx, mm, tr, n0 = 0, style = 'gravure') {
  const gras = style === 'pinceau', net = style === 'ligne', feutre = style === 'marqueur'; if (net) tr *= 0.3;
  // la main : une déformation lente, commune à tous les traits, pour que rien ne soit droit
  const L1 = 15 * mm, L2 = 4.2 * mm, A1 = 0.85 * mm * tr, A2 = 0.26 * mm * tr;
  const bendX = (x, y) => (noise(x / L1, y / L1, 101) - 0.5) * 2 * A1 + (noise(x / L2, y / L2, 102) - 0.5) * 2 * A2;
  const bendY = (x, y) => (noise(x / L1, y / L1, 103) - 0.5) * 2 * A1 + (noise(x / L2, y / L2, 104) - 0.5) * 2 * A2;
  let nStroke = n0, open = 0; ctx.beginPath();
  const flush = () => { ctx.fill(); ctx.beginPath(); open = 0; };
  /* Le marqueur : une largeur qui ne bouge pas, des bouts ronds. La pointe de 0,05 fait moins
     d'un point à 300 dpi : on lui en laisse un peu plus d'un, sinon le trait se troue. */
  function feutrer(X, Y, n, w) {
    const r = Math.max(0.64, w / 2), g = [], d = []; let a0 = 0, a1 = 0;
    for (let k = 0; k < n; k++) { const a = Math.max(0, k - 1), c = Math.min(n - 1, k + 1), an = Math.atan2(Y[c] - Y[a], X[c] - X[a]), s = Math.sin(an) * r, q = Math.cos(an) * r; if (!k) a0 = an; a1 = an; g.push(X[k] - s, Y[k] + q); d.push(X[k] + s, Y[k] - q); }
    ctx.moveTo(g[0], g[1]); for (let k = 1; k < n; k++) ctx.lineTo(g[k * 2], g[k * 2 + 1]);
    if (r > 1) ctx.arc(X[n - 1], Y[n - 1], r, a1 + Math.PI / 2, a1 - Math.PI / 2, true);
    for (let k = n - 1; k >= 0; k--) ctx.lineTo(d[k * 2], d[k * 2 + 1]);
    if (r > 1) ctx.arc(X[0], Y[0], r, a0 - Math.PI / 2, a0 - Math.PI * 1.5, true);
    if (++open > 250) flush();
  }
  /* Une touche de pinceau : la pointe se pose, s'écrase au premier tiers, file en s'amincissant. */
  const touche = (t, k, id) => (t < 0.3 ? 0.35 + 0.65 * Math.sin(t / 0.3 * Math.PI / 2) : Math.pow(1 - (t - 0.3) / 0.7, 0.7) * 0.94 + 0.06) * (0.8 + 0.4 * noise(k * 0.35, id * 7.3, 105));
  /* Un trait : une suite de points, une épaisseur, effilé aux bouts. taper : 0 (franc) à 1 (fuseau) */
  function stroke(P, w, taper = 0.7) {
    const n = P.length / 2; if (n < 2) return; if (net) taper = 0.12; else if (gras) taper = Math.max(taper, taper > 1 ? 2 : 0.8);
    const id = ++nStroke, X = new Array(n), Y = new Array(n);
    for (let k = 0; k < n; k++) { const x = P[k * 2], y = P[k * 2 + 1]; X[k] = x + bendX(x, y); Y[k] = y + bendY(x, y); }
    if (feutre) { feutrer(X, Y, n, w); return; }
    const lx = [], rx = [];
    for (let k = 0; k < n; k++) {
      const a = Math.max(0, k - 1), c = Math.min(n - 1, k + 1), dx = X[c] - X[a], dy = Y[c] - Y[a], l = Math.hypot(dx, dy) || 1, t = k / (n - 1);
      const press = (1 - taper) + taper * Math.min(1, Math.min(t * 5 + 0.25, (1 - t) * 2.6 + 0.12)), hw = w * 0.5 * (taper > 1 ? touche(t, k, id) : net ? Math.min(1, press + 0.05) : gras ? (0.2 + 0.8 * press) * (0.45 + 1.1 * noise(k * 0.13, id * 7.3, 105)) : press * (0.78 + 0.44 * noise(k * 0.55, id * 7.3, 105)));
      // au pinceau, chaque bord tremble pour lui-même : le poil accroche le grain du papier
      const ga = gras ? hw * (0.8 + 0.4 * noise(k * 0.9, id * 3.1, 106)) : hw, dr = gras ? hw * (0.8 + 0.4 * noise(k * 0.9, id * 3.1, 107)) : hw;
      lx.push(X[k] - dy / l * ga, Y[k] + dx / l * ga); rx.push(X[k] + dy / l * dr, Y[k] - dx / l * dr);
    }
    ctx.moveTo(lx[0], lx[1]); for (let k = 1; k < n; k++) ctx.lineTo(lx[k * 2], lx[k * 2 + 1]); for (let k = n - 1; k >= 0; k--) ctx.lineTo(rx[k * 2], rx[k * 2 + 1]);
    if (++open > 250) flush();
  }

  return { stroke, flush, compte: () => nStroke - n0 };
}

/* Comme dans les carnets : pas de cadre d'ombre autour de la planche, au contraire le sol se
   perd dans le blanc vers les bords, et ses touches vont par bancs, avec du vide entre. */
export function carnet(b, T, { W, H, mm, gs, style, night }) {
  if (style !== 'pinceau' && style !== 'marqueur') return T;
  const { w, h, D, K } = b, V = new Float32Array(T.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, k = K[i], c = Math.abs(2 * x / w - 1), v = y / h; let t = T[i]; if (!k || k === 2) { V[i] = t; continue; }
    if (!night && t > 0) t -= (smooth(0.62, 1.15, c) * 0.13 + smooth(0.7, 1.1, v) * (k === 4 ? 0.1 : 0.2)) * smooth(2600, 200, D[i]);
    if (k === 4) { const X = x / gs / mm, Y = y / gs / mm; t += (noise(X / 34, Y / 7, 410) - 0.5) * 0.26 + (noise(X / 11, Y / 2.6, 411) - 0.5) * 0.1; const m = Math.max(smooth(0.72, 1.02, c + (noise(Y / 9, 1, 412) - 0.5) * 0.3), smooth(0.8, 1.02, v + (noise(X / 14, 2, 413) - 0.5) * 0.2)); t -= m * (night ? 0.12 : 0.34);
      // la nuit, le sol n'est pas un gris égal : de grandes masses noires, et la lune par flaques
      if (night) { const g = smooth(0.3, 0.7, fbm(X / 62 + 0.25 * noise(Y / 9, 3, 415), Y / 13, 414)); t += (style === 'pinceau' ? 0.8 : 0.5) * (g - 0.5) + (style === 'pinceau' ? 0.03 + 0.08 * smooth(0.5, 1, v) : 0); } }
    V[i] = t < 0 ? 0 : t;
  }
  return V;
}

// b : le relevé ; T : les valeurs ; L : la passe, de 0 (les gris) à 4 (les noirs)
/* Les aplats : tout ce qui dépasse le seuil devient noir. Le bord suit un pinceau : il
   ondule ; les touches de la passe 3 le défont, dans le sens de la forme. Au sol, le noir
   monte par coups de pinceau serrés : l'aplat ne vient que tout au fond. */
function aplats(ctx, b, T, { W, H, mm, gs, style, night, dark }) {
  const { w, h, K, N } = b, S = new Float32Array(w * h), th = seuilNoir(style, night) - (dark - 0.5) * 0.1, net = style === 'ligne', r = Math.max(1, Math.round(w / 700));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (net) { S[i] = K[i] === 2 && N[((h - 1 - y) * w + x) * 4 + 3] > 108 && N[((h - 1 - y) * w + x) * 4 + 3] < 150 ? 1 : night && !K[i] ? 0.22 + 0.6 * T[i] : 0; continue; }
    if (!K[i]) { S[i] = night ? 0.26 + 0.6 * T[i] : 0; continue; } let s = 0, n = 0; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { const X = x + a, Y = y + c; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (K[j] !== K[i]) continue; s += T[j]; n++; } S[i] = s / n; }
  // la nuit, une petite nuée noire toute seule ferait une tache : on ne garde que les grandes masses
  if (night && !net) {
    const vu = new Uint8Array(w * h);
    for (let i0 = 0; i0 < w * h; i0++) {
      if (vu[i0] || K[i0] || S[i0] < th - 0.01) continue; const ile = [i0]; vu[i0] = 1; let bord = false;
      for (let q = 0; q < ile.length; q++) { const i = ile[q], x = i % w; if (x === 0 || x === w - 1 || i < w) bord = true; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !vu[j] && !K[j] && S[j] >= th - 0.01) { vu[j] = 1; ile.push(j); } }
      if (!bord && ile.length < w * h * 0.03) for (const i of ile) S[i] = th - 0.02;
    }
  }
  const im = ctx.createImageData(W, H), p = im.data, lim = net ? 0.5 : th; let n = 0;
  for (let y = 0; y < H; y++) { const v = Math.min(h - 1.001, Math.max(0, y * gs - 0.5)), j = v | 0, q = v - j; for (let x = 0; x < W; x++) {
    const u = Math.min(w - 1.001, Math.max(0, x * gs - 0.5)), i = u | 0, m = u - i, o = j * w + i, t = (S[o] * (1 - m) + S[o + 1] * m) * (1 - q) + (S[o + w] * (1 - m) + S[o + w + 1] * m) * q; if (t < lim - 0.13) continue;
    let noir = net ? t > lim : false; if (!net) { const e = t - lim - (noise(x / (2.6 * mm), y / (2.6 * mm), 401) - 0.5) * (K[o] ? 0.09 : 0.02); noir = e > (K[o] === 4 ? 0.1 : 0); }
    if (noir) { p[(y * W + x) * 4 + 3] = 255; n++; }
  } }
  ctx.putImageData(im, 0, 0); return n ? 1 : 0;
}
export function tailler(ctx, b, T, L, { W, H, mm, gs, fine, tr, style = 'gravure', night = false, dark = 0.5 }) {
  T = carnet(b, T, { W, H, mm, gs, style, night });
  const gras = style === 'pinceau', feutre = style === 'marqueur', ps = PASSE[style]?.[L]; if (L === 0 && (gras || style === 'ligne')) return aplats(ctx, b, T, { W, H, mm, gs, style, night, dark }); if (style !== 'gravure' && !ps) return 0;
  const { w: gw, h: gh, D, K, N, R, Up, Fw } = b, base = plume(mm, fine), { stroke, flush, compte } = outil(ctx, mm, tr, 100000 * (L + 1), style);
  const n_ = (i, c) => { const y = (i / gw) | 0; return N[((gh - 1 - y) * gw + i - y * gw) * 4 + c] / 127.5 - 1; };       // la normale, lue dans le relevé
  // ── les hachures ──
  /* Par matière, l'angle (en degrés) de chaque passe dans le plan de la surface :
     0 = l'horizontale du mur, 90 = la verticale (ou la pente d'un toit). */
  const ANG = { 0: [2, 9, -8, 16, -14], 1: [58, 98, 8, -40, 24], 8: [16, 64, -26, 90, 42], 9: [24, -30, 70, 0, 45], 10: [10, 58, -34, 88, 36], 2: [86, 38, 2, -40, 62], 3: [88, 60, 4, -40, 30], 4: [2, 22, -20, 62, -40], 5: [0, 7, -9, 14, -12], 6: [86, 45, 4, -42, 66], 11: [20, 70, -30, 100, 45], 12: [14, 52, -24, 84, 34], 13: [84, 40, 4, -42, 64], 14: [12, 60, -30, 92, 40], 15: [86, 78, 96, 82, 90] };
  const lim = seuilNoir(style, night) - (gras ? (dark - 0.5) * 0.1 : 0), th = ps ? ps.th ?? lim + ps.noir : [0.13, 0.33, 0.52, 0.7, 0.86][L], sp0 = (ps ? ps.esp : 0.43) * mm * (1.4 - fine * 0.8), noir = ps ? lim + ps.fin : 9, MG = 2.5 * mm, CELLP = Math.max(2, sp0 * 0.42), ow = Math.ceil((W + 2 * MG) / CELLP) + 2, oh = Math.ceil((H + 2 * MG) / CELLP) + 2, ox = x => ((x + MG) / CELLP) | 0;
  const dirAt = (x, y, i, layer, o) => {                               // le sens du trait en ce point, à l'écran
    const k = K[i], a0 = ps ? (SENS[style][k] ?? 86) + (L - 1) * (feutre ? 5 : 3) : (ANG[k] || ANG[1])[layer];
    // la main travaille par plaques : d'une plaque à l'autre, l'angle change un peu
    const Q = 13 * mm, gx = x / Q + (noise(y / Q, 1, 120 + layer) - 0.5) * 1.2, gy = y / Q + (noise(x / Q, 2, 120 + layer) - 0.5) * 1.2, pt = (h2(Math.floor(gx), Math.floor(gy), 130 + layer) - 0.5) * 22;
    const an = (a0 + pt * (feutre ? 0.5 : 1) * (k === 5 || k === 0 ? 0.35 : 1) + (noise(x / (7 * mm), y / (7 * mm), 140 + layer) - 0.5) * 20 * (0.4 + 0.6 * tr)) * Math.PI / 180;
    if (!k) { const c = (fbm(x / (46 * mm), y / (24 * mm), 150) - 0.5) * 1.3; const t = an + c; o[0] = Math.cos(t); o[1] = Math.sin(t); return; }
    const n0 = n_(i, 0), n1 = n_(i, 1), n2 = n_(i, 2); let tx, ty, tz;
    if (ps && k === 4) {                                                 // au sol, de l'horizontale à la courbe de niveau, sans cassure
      const l = Math.hypot(R[0], R[2]) || 1, q = Math.hypot(n0, n2) || 1, g = (n2 * R[0] - n0 * R[2] < 0 ? -1 : 1) / q, m = smooth(0.6, 0.97, n1); tx = R[0] / l * m + n2 * g * (1 - m); tz = R[2] / l * m - n0 * g * (1 - m); const e = Math.hypot(tx, tz) || 1; tx /= e; tz /= e; ty = 0;
    } else if (n1 > 0.92 || n1 < -0.92) { const l = Math.hypot(R[0], R[2]) || 1; tx = R[0] / l; ty = 0; tz = R[2] / l; } else { const l = Math.hypot(n0, n2) || 1; tx = n2 / l; ty = 0; tz = -n0 / l; }
    const bx = n1 * tz - n2 * ty, by = n2 * tx - n0 * tz, bz = n0 * ty - n1 * tx, c = Math.cos(an), s = Math.sin(an) * (by < 0 ? -1 : 1);
    const vx = tx * c + bx * s, vy = ty * c + by * s, vz = tz * c + bz * s;
    const X = (x / W * 2 - 1) * b.tx, Y = (1 - y / H * 2) * b.ty, r = vx * R[0] + vy * R[1] + vz * R[2], u = vx * Up[0] + vy * Up[1] + vz * Up[2], f = vx * Fw[0] + vy * Fw[1] + vz * Fw[2];
    const sx = r - X * f, sy = -(u - Y * f), l = Math.hypot(sx, sy) || 1; o[0] = sx / l; o[1] = sy / l;
  };
  /* La valeur telle que la main la lit : au pinceau, le ciel de nuit suit la même échelle que
     ses aplats, pour se défaire en touches ; au marqueur, le sol garde plus de blanc. */
  const val = i => (gras && night && !K[i] ? L === 3 ? 0.44 + 0.6 * T[i] : 0 : feutre && L && K[i] === 4 ? T[i] - 0.05 : T[i]);
  const st = 0.46 * mm, dir = [1, 0];
    const occ = new Int32Array(ow * oh), minL = (ps ? ps.long[0] * 0.6 : L > 1 ? 1.7 : 1.2) * mm;
    const idx = (x, y) => Math.max(0, Math.min(gh - 1, (y * gs) | 0)) * gw + Math.max(0, Math.min(gw - 1, (x * gs) | 0));
    const space = (t, i) => { const e = t - th; return sp0 * (1.8 - 0.9 * clamp(e / 0.3)) * (L > 1 && !ps ? 1.15 : 1) * (K[i] === 0 ? 1.5 : 1) * (1 + 0.3 * smooth(1500, 18000, D[i])); };
    const free = (x, y, r, id) => { const cx = ox(x), cy = ox(y), m = Math.max(1, Math.round(r / CELLP - 0.3)); for (let a = -m; a <= m; a++) for (let c = -m; c <= m; c++) { if (a * a + c * c > m * m + 0.6) continue; const X = cx + a, Y = cy + c; if (X < 0 || Y < 0 || X >= ow || Y >= oh) continue; const o = occ[Y * ow + X]; if (o && o !== id) return false; } return true; };
    let id = 0; const queue = [];
    const grow = (x, y, sgn, id2, max, i0) => {
      const P = []; let i = i0, px = 0, py = 0, len = 0;
      dirAt(x, y, i, L, dir); px = dir[0] * sgn; py = dir[1] * sgn;
      while (len < max) {
        const x2 = x + px * st, y2 = y + py * st; if (x2 < -MG || y2 < -MG || x2 >= W + MG || y2 >= H + MG) break;
        const j = idx(x2, y2);
        if (j !== i) {
          if (K[j] !== K[i] || n_(j, 0) * n_(i, 0) + n_(j, 1) * n_(i, 1) + n_(j, 2) * n_(i, 2) < 0.93) break;                     // le bord d'un volume
          if (K[j] && Math.abs(D[j] - D[i]) > 4 + D[i] * 0.03) break;
        }
        const t = val(j); if (t < th - 0.03 + (h2(id2, 3, 160) - 0.5) * 0.07) break;                                // la lumière revient
        if (!free(x2, y2, space(t, j) * 0.62, id2)) break;
        x = x2; y = y2; i = j; len += st; P.push(x, y);
        dirAt(x, y, i, L, dir); const s = dir[0] * px + dir[1] * py < 0 ? -1 : 1; px = dir[0] * s; py = dir[1] * s;
      }
      return P;
    };
    const plant = (x, y) => {
      if (x < -MG || y < -MG || x >= W + MG || y >= H + MG) return;
      const i = idx(x, y), t = val(i); if (t < th + (ps && !K[i] && !night ? 0.4 : 0) || t > noir + (K[i] ? gras && L === 3 && K[i] === 4 ? 0.2 : 0 : 0.2) || ps?.sol && K[i] !== 4) return;       // le jour, le ciel reste blanc
      const sp = space(t, i); if (!free(x, y, sp * 0.8, -1)) return;
      const far = 1 - 0.5 * smooth(1500, 16000, D[i]); id++; const max = ps ? (ps.long[0] + (ps.long[1] - ps.long[0]) * h2(id, 1, L) ** 1.6) * mm * (K[i] === 0 ? 2 : gras && K[i] === 4 ? 1.35 * far : far) : (K[i] === 0 ? 11 + 26 * h2(id, 1, L) : K[i] === 5 ? 6 + 22 * h2(id, 1, L) : 3.5 + 8.5 * h2(id, 1, L)) * mm;
      const a = grow(x, y, -1, id, max * 0.5, i), c = grow(x, y, 1, id, max * 0.5, i);
      const P = []; for (let k = a.length - 2; k >= 0; k -= 2) P.push(a[k], a[k + 1]); P.push(x, y); for (const q of c) P.push(q);
      if (P.length * st / 2 < (K[i] > 7 ? 0.6 * mm : minL)) { occ[ox(y) * ow + ox(x)] = id; return; }
      for (let k = 0; k < P.length; k += 2) occ[ox(P[k + 1]) * ow + ox(P[k])] = id;
      const wd = ps ? (feutre ? POINTES[ps.pointe] : (ps.ep[0] + (ps.ep[1] - ps.ep[0]) * clamp((t - th) / 0.14)) * (1.3 - fine * 0.6) * far) * mm : base * (0.55 + 0.7 * clamp((t - th) / 0.4)) * (L > 1 ? 0.86 : 1) * (K[i] ? far : 0.62);
      // au sol, le feutre fait aussi des vaguelettes, comme on griffonne une vague ou un caillou
      if (ps?.sol && P.length > 12 && h2(id, 5, L) < 0.4) for (let k = 0, q = h2(id, 6, L) * 6; k < P.length; k += 2) P[k + 1] -= Math.abs(Math.sin(k * 0.27 + q)) * 0.6 * mm;
      stroke(P, wd, gras ? 2 : 0.85);
      // les voisins : à un écart, de part et d'autre — c'est ce qui fait une taille régulière
      for (const f of [0.2, 0.55, 0.85]) { const k = Math.min(P.length / 2 - 2, Math.max(0, Math.floor(P.length / 2 * f))) * 2; if (k < 0) continue; const dx = P[k + 2] - P[k], dy = P[k + 3] - P[k + 1], l = Math.hypot(dx, dy) || 1, s = sp * 1.02; queue.push(P[k] - dy / l * s, P[k + 1] + dx / l * s, P[k] + dy / l * s, P[k + 1] - dx / l * s); }
    };
    const G0 = sp0 * 1.6, rows = Math.ceil(H / G0), cols = Math.ceil(W / G0);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        plant((c + h2(c, r, 170 + L)) * G0, (r + h2(c, r, 180 + L)) * G0);
        for (let head = 0; head < queue.length; head += 2) { plant(queue[head], queue[head + 1]); if (head > 60000) { queue.splice(0, head + 2); head = -2;  } }
        queue.length = 0;
      }
      
    }
    flush();
  return compte();
}
