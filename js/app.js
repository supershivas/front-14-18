/* Le front 14-18 : la caméra, les réglages, les points de vue, les hommes et les objets
   qu'on pose, et le passage de l'esquisse (pendant qu'on bouge) à la gravure. */
import { loadThree } from './three-lib.js?v=1.3.0';
import { makeGraveur } from './gravure.js?v=1.3.0';
import { makePlan } from './plan.js?v=1.3.0';
import * as T from './terrain.js?v=1.3.0';
import { SAISONS, MOMENTS } from './champ.js?v=1.3.0';
import { A_POSER } from './objets.js?v=1.3.0';
import { NOMS_POSES } from './soldats.js?v=1.3.0';
import { TEMPS } from './meteo.js?v=1.3.0';
import { MAINS } from './tailles.js?v=1.3.0';
import { startUpdateCheck, loadVersion, loadChangelog } from './app-update.js?v=1.3.0';

const $ = id => document.getElementById(id), DPI = 300, WAIT = 200;
const icon = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

// Les points de vue : at = où l'on est (x, z, hauteur au-dessus du sol), to = ce qu'on regarde
const F = T.front, zl = T.zLigne, SPOTS = [
  { name: "L'assaut", at: [-14927, -1374, 38], to: [-14960, -2300, 58], fov: 58 },
  { name: 'La tranchée', at: [-17512, 2263, 35], to: [-17652, 2309, 24], fov: 72 },
  { name: 'Le parapet', at: [-3900, zl('fr', 0, -3900) + 60, 70], to: [-3600, F(-3600) - 400, 10], fov: 62 },
  { name: "L'entonnoir", at: [T.ENTONNOIR.x + 1250, F(T.ENTONNOIR.x) + 700, 190], to: [T.ENTONNOIR.x, F(T.ENTONNOIR.x), 60], fov: 60 },
  { name: 'Le bois haché', at: [13500, F(13500) + 900, 34], to: [15800, F(15000) - 900, 70], fov: 58 },
  { name: 'Le village', at: [T.VILLAGE.x + 640, 11900, 40], to: [T.VILLAGE.x + 200, 9300, 120], fov: 60 },
  { name: "L'église", at: [T.VILLAGE.x - 1580, T.VILLAGE.z + 560, 40], to: [T.VILLAGE.x - 560, T.VILLAGE.z + 260, 170], fov: 62 },
  { name: 'La batterie de 75', at: [1600, 11640, 42], to: [2250, 11880, 26], fov: 56 },
  { name: 'Le char embourbé', at: [1500, F(1700) + T.demi(1700) * 0.45 + 190, 26], to: [1720, F(1700) + T.demi(1700) * 0.45, 22], fov: 58 },
  { name: 'Les croix', at: [T.VILLAGE.x - 1580, T.VILLAGE.z + 2140, 36], to: [T.VILLAGE.x - 700, T.VILLAGE.z + 700, 60], fov: 58 },
  { name: 'La relève', at: [-7735, 13010, 34], to: [-7690, 13500, 34], fov: 46 },
  { name: 'Le fort', at: [T.FORT.x + 620, T.FORT.z + 760, 50], to: [T.FORT.x - 60, T.FORT.z, 90], fov: 66 },
  { name: 'La ligne allemande', at: [4200, zl('de', 0, 4200) - 130, 105], to: [5600, F(5600) + 200, 0], fov: 60 },
  { name: 'Le pont détruit', at: [-7130, 13690, 46], to: [-7660, 14013, 0], fov: 60 },
  { name: 'Vu du ballon', at: [-1200, F(-1200) + 3000, 1250], to: [-2100, F(-2100) - 600, 0], fov: 62 },
];
const RATIOS = [['4:3', 4 / 3], ['3:4', 3 / 4], ['Carré', 1], ['16:9', 16 / 9], ['Bandeau', 2.6], ['Panorama', 4]];
const v = { pos: [0, 30, 0], yaw: 0, pitch: 0, fov: 55, ratio: 4 / 3, mm: 180, sunA: 255, sunH: 20, night: false, dark: 0.5, fine: 0.5, tremble: 1, trame: false, rendu: true, things: 0.7, folk: 0.7, morts: 0.35, obus: 0.6, fusees: true, style: 'gravure', saison: 'automne', moment: 'assaut', meteo: 'clair', force: 0.5, vent: 0.3, seed: 1, cast: [], objets: [], gone: [], vues: [] };
const CLE = 'front-14-18', REGLAGES = ['style', 'things', 'folk', 'morts', 'obus', 'fusees', 'saison', 'moment', 'mm', 'dark', 'fine', 'tremble', 'trame', 'rendu', 'ratio', 'meteo', 'force', 'vent', 'night', 'sunA', 'sunH', 'seed'], LISTES = ['cast', 'objets', 'gone', 'vues'];
let quand = 0; const reprendre = s => { if (!s || typeof s !== 'object') return; for (const k of REGLAGES) if (typeof s[k] === typeof v[k]) v[k] = s[k]; if (!MAINS.some(t => t[0] === v.style)) v.style = 'gravure'; if (!SAISONS.some(t => t[0] === v.saison)) v.saison = 'automne'; if (!MOMENTS.some(t => t[0] === v.moment)) v.moment = 'assaut'; const n = q => Number.isFinite(q); if (Array.isArray(s.cast)) v.cast = s.cast.filter(p => [p?.x, p?.z, p?.a, p?.sd, p?.pose].every(n) && NOMS_POSES[p.pose]); if (Array.isArray(s.objets)) v.objets = s.objets.filter(p => [p?.x, p?.z, p?.a, p?.sd].every(n) && A_POSER.some(a => a[0] === p.type)); if (Array.isArray(s.gone)) v.gone = s.gone.filter(n); if (Array.isArray(s.vues)) v.vues = s.vues.filter(q => Array.isArray(q?.pos) && q.pos.every(n) && typeof q.nom === 'string'); quand = +s.quand || 0; };
try { reprendre(JSON.parse(localStorage.getItem(CLE))); } catch { /* rien de gardé */ }
const tempsConnu = () => { if (!TEMPS.some(t => t[0] === v.meteo)) v.meteo = 'clair'; }; tempsConnu();
const garde = () => Object.fromEntries([...REGLAGES, ...LISTES].map(k => [k, v[k]]));
/* Gardé ici tout de suite, puis dans l'espace privé de l'auteur : le même travail se
   retrouve au téléphone et à l'ordinateur. */
let distant = null, attente = 0;
const keep = () => { quand = Date.now(); const d = { ...garde(), quand }; try { localStorage.setItem(CLE, JSON.stringify(d)); } catch { /* plein */ } if (distant) { clearTimeout(attente); attente = setTimeout(() => distant.set(JSON.parse(JSON.stringify(d))).catch(e => console.warn('Sauvegarde en ligne impossible', e)), 1500); } };
async function synchro() {
  try { const db = await window.claude?.use?.('db'), user = await window.claude?.use?.('user'); if (!db || !user) return; const id = await user.id(); if (!id) return; distant = db.doc(`data/users/${id}/scene`);
    const lire = async () => { const s = await distant.get(); if (s.exists && (+s.data().quand || 0) > quand) { reprendre(JSON.parse(JSON.stringify(s.data()))); try { localStorage.setItem(CLE, JSON.stringify({ ...garde(), quand })); } catch { /* plein */ } choisir(null); vues(); layout(); sync(); touch(); say('Travail retrouvé'); } }; await lire(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lire().catch(() => {}); });
  } catch (e) { console.warn('Pas de sauvegarde en ligne', e); }
}

let graveur, plan = null, sel = null, job = null, timer = 0, dirty = true, done = false, spot = 0;
const stage = $('stage'), plate = $('plate'), sketch = $('sketch'), proof = $('proof'), ink = document.createElement('canvas'), ctx = ink.getContext('2d', { willReadFrequently: true });
const say = t => { $('status').textContent = t; };
const plateSize = () => { const w = Math.round(v.mm / 25.4 * DPI); return [w, Math.round(w / v.ratio)]; };

function layout() {
  const split = stage.classList.contains('split'), x0 = split ? stage.clientWidth / 2 : 0, W = stage.clientWidth - x0, H = stage.clientHeight, m = W < 600 ? 10 : 28, foot = 60, w = Math.max(40, Math.min(W - m * 2, (H - m - foot) * v.ratio)), h = w / v.ratio;
  Object.assign(plate.style, { width: w + 'px', height: h + 'px', left: x0 + (W - w) / 2 + 'px', top: m + (H - m - foot - h) / 2 + 'px' });
}
// Quelque chose a changé : l'esquisse tout de suite, la gravure dès que ça se calme
function touch() {
  plan?.draw(); dirty = true; done = false; job = null; graveur?.arreter(); proof.hidden = true; $('save').disabled = true; $('bar').style.width = '0';
  clearTimeout(timer); if (v.rendu) timer = setTimeout(engrave, WAIT);
}
function engrave() {
  if (held.size || drag) { timer = setTimeout(engrave, WAIT); return; }
  const [w, h] = plateSize(); ink.width = w; ink.height = h;
  job = graveur.graver({ ...v, pos: [...v.pos] }, ctx, w, h, DPI); say('Gravure…');
}
// L'épreuve : la planche (300 dpi) réduite proprement à la taille de l'écran, sans moiré
let shown = 0;
function print() {
  const k = Math.min(devicePixelRatio || 1, 3), w = Math.round(plate.clientWidth * k), h = Math.round(plate.clientHeight * k);
  let src = ink, sw = ink.width, sh = ink.height;
  while (sw > w * 2) { const c = document.createElement('canvas'); c.width = sw >> 1; c.height = sh >> 1; const g = c.getContext('2d'); g.drawImage(src, 0, 0, c.width, c.height); src = c; sw = c.width; sh = c.height; }
  proof.width = w; proof.height = h; const g = proof.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); proof.hidden = false;
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (held.size) move(dt);
  if (dirty && !(job && !held.size && !drag)) { dirty = false; const k = Math.min(devicePixelRatio || 1, 2), w = Math.max(2, Math.round(plate.clientWidth * k)), h = Math.max(2, Math.round(plate.clientHeight * k)); if (graveur.esquisse(v, w, h, !v.rendu && !held.size && !drag ? 90 : 16)) { dirty = true; } if (!job && !done) say(v.rendu ? 'Esquisse' : dirty ? 'Mise en place du front…' : 'Esquisse, rendu désactivé'); }
  else if (job) {
    const r = job.next();
    if (r.value < 0.02) say('Mise en place du front…'); else if (!r.done) say(v.style === 'gravure' ? 'Gravure…' : 'Encrage…');
    if (r.done) { job = null; done = true; print(); $('save').disabled = false; $('bar').style.width = '0'; say(`${Math.round(r.value).toLocaleString('fr-FR')} traits`); }
    else { if (now - shown > 110 && r.value > 0.07) { shown = now; print(); } $('bar').style.width = r.value * 100 + '%'; }
  }
  requestAnimationFrame(frame);
}

// ─── La caméra ───
const held = new Set(), KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyR: 'u', PageUp: 'u', KeyF: 'd', PageDown: 'd' };
function step(f, r, u) {                                                 // devant, à droite, vers le haut (pixels du jeu)
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw), g0 = T.sol(v.pos[0], v.pos[2]), h = v.pos[1] - g0, x = Math.max(-T.DEMI_X, Math.min(T.DEMI_X, v.pos[0] + s * f + c * r)), z = Math.max(-T.DEMI_Z, Math.min(T.DEMI_Z, v.pos[2] - c * f + s * r)), g1 = T.sol(x, z);
  // à pied, on suit le terrain ; en l'air, on garde son altitude
  v.pos = [x, Math.max(g1 + 5, Math.min(9000, (h < 120 ? g1 + h : v.pos[1]) + u)), z];
  mark(-1); touch();
}
function move(dt) { const h0 = v.pos[1] - T.sol(v.pos[0], v.pos[2]), k = (110 + Math.max(0, h0 - 20) * 1.1) * dt, h = q => (held.has(q) ? 1 : 0); step((h('f') - h('b')) * k, (h('r') - h('l')) * k, (h('u') - h('d')) * k); }
function look(dx, dy) { const k = v.fov * Math.PI / 180 / plate.clientHeight; v.yaw -= dx * k; v.pitch = Math.max(-1.3, Math.min(1.3, v.pitch + dy * k)); mark(-1); touch(); }
let drag = null; const pts = new Map();
const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
stage.addEventListener('pointerdown', e => { if (e.target.closest('.rp-pad, .rp-plan, .rp-tools') || !graveur) return; stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); drag = pts.size === 2 ? two() : { x: e.clientX, y: e.clientY }; });
stage.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pts.size === 1) { look(e.clientX - drag.x, e.clientY - drag.y); drag = { x: e.clientX, y: e.clientY }; }
  else if (pts.size === 2) { const t = two(); step((t.d - drag.d) * 1.4, (drag.x - t.x) * 0.8, (t.y - drag.y) * 0.8); drag = t; }
});
const up = e => { if (!pts.delete(e.pointerId)) return; drag = pts.size ? { ...[...pts.values()][0] } : null; };
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', e => { if (e.target.closest('.rp-plan')) return; e.preventDefault(); if (graveur) step(-Math.max(-120, Math.min(120, e.deltaY)) * 0.5, 0, 0); }, { passive: false });
addEventListener('keydown', e => { if (e.target.matches('select, input[type=text]') || document.querySelector('dialog[open]')) return; const k = KEYS[e.code]; if (!k || !graveur || e.ctrlKey || e.metaKey || e.altKey || (e.target.matches('input, button, a, select') && e.code.startsWith('Arrow'))) return; e.preventDefault(); held.add(k); });
addEventListener('keyup', e => held.delete(KEYS[e.code])); addEventListener('blur', () => held.clear());

const PAD = [['u', 'Monter', '<path d="M12 20V6M7 11l5-5 5 5M5 3h14"/>'], ['f', 'Avancer', '<path d="M12 19V5M6 11l6-6 6 6"/>'], ['d', 'Descendre', '<path d="M12 4v14M7 13l5 5 5-5M5 21h14"/>'], ['l', 'À gauche', '<path d="M19 12H5M11 6l-6 6 6 6"/>'], ['b', 'Reculer', '<path d="M12 5v14M6 13l6 6 6-6"/>'], ['r', 'À droite', '<path d="M5 12h14M13 6l6 6-6 6"/>']];
$('pad').innerHTML = PAD.map(([k, t, d]) => `<button type="button" data-k="${k}" aria-label="${t}" title="${t}">${icon(d)}</button>`).join('');
for (const b of $('pad').children) {
  b.addEventListener('pointerdown', e => { e.preventDefault(); if (!graveur) return; b.setPointerCapture(e.pointerId); held.add(b.dataset.k); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => held.delete(b.dataset.k));
  b.addEventListener('click', e => { if (e.detail === 0 && graveur) { held.add(b.dataset.k); move(0.2); held.delete(b.dataset.k); } });
  b.addEventListener('contextmenu', e => e.preventDefault());
}

// ─── Les réglages ───
const chips = (id, list, on, pick) => { $(id).innerHTML = list.map((t, k) => `<button type="button" aria-pressed="${on(k)}">${t}</button>`).join(''); [...$(id).children].forEach((b, k) => b.addEventListener('click', () => { if (!graveur) return; pick(k); [...$(id).children].forEach((q, j) => q.setAttribute('aria-pressed', on(j))); })); };
const mark = k => { spot = k; [...$('spots').children].forEach((b, j) => b.setAttribute('aria-pressed', j === k)); };
const pct = x => Math.round(x * 100) + ' %', souffle = x => (Math.abs(x) < 0.03 ? 'calme' : `${pct(Math.abs(x))} vers la ${x > 0 ? 'droite' : 'gauche'}`), SHOW = { force: pct, vent: souffle, things: pct, folk: pct, morts: pct, obus: pct, mm: x => `${x} mm`, sunA: x => `${x}°`, sunH: x => `${x}°`, dark: pct, fine: pct, tremble: pct, fov: x => `${x}°` };
function sync() {
  for (const k in SHOW) { $(k).value = v[k]; $('o-' + k).textContent = SHOW[k](v[k]); }
  $('trame').checked = v.trame; $('rendu').setAttribute('aria-pressed', v.rendu); $('sansrendu').hidden = v.rendu; $('fusees').checked = v.fusees; $('l-fusees').hidden = !v.night; [...$('mains').children].forEach((b, k) => b.setAttribute('aria-pressed', v.style === MAINS[k][0])); [...$('saisons').children].forEach((b, k) => b.setAttribute('aria-pressed', v.saison === SAISONS[k][0])); [...$('moments').children].forEach((b, k) => b.setAttribute('aria-pressed', v.moment === MOMENTS[k][0])); [...$('ratios').children].forEach((b, k) => b.setAttribute('aria-pressed', Math.abs(RATIOS[k][1] - v.ratio) < 0.01));
  [...$('time').children].forEach((b, k) => b.setAttribute('aria-pressed', v.night === !!k));
  [...$('temps').children].forEach((b, k) => b.setAttribute('aria-pressed', v.meteo === TEMPS[k][0])); $('l-force').hidden = v.meteo === 'clair'; $('l-vent').hidden = v.meteo !== 'pluie' && v.meteo !== 'neige';
  const [w, h] = plateSize(); $('size').textContent = `${w} × ${h} px, soit ${v.mm} × ${Math.round(v.mm / v.ratio)} mm à 300 dpi. Dans Fusain : « Image tramée… », méthode « Seuil », « Remplir la case », avec une case de la même largeur pour garder les traits nets.`;
}
function goTo(k) {
  const s = SPOTS[k], P = ([x, z, h]) => [x, T.sol(x, z) + h, z], a = P(s.at), b = P(s.to), d = b.map((x, q) => x - a[q]);
  Object.assign(v, { pos: a, yaw: Math.atan2(d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), fov: s.fov || 55 }); mark(k); sync(); touch();
}
chips('spots', SPOTS.map(s => s.name), k => k === spot, goTo);
chips('ratios', RATIOS.map(r => r[0]), k => Math.abs(RATIOS[k][1] - v.ratio) < 0.01, k => { v.ratio = RATIOS[k][1]; layout(); sync(); keep(); touch(); });
chips('mains', MAINS.map(s => s[1]), k => v.style === MAINS[k][0], k => { v.style = MAINS[k][0]; sync(); keep(); touch(); });
chips('saisons', SAISONS.map(s => s[1]), k => v.saison === SAISONS[k][0], k => { v.saison = SAISONS[k][0]; sync(); keep(); touch(); });
chips('moments', MOMENTS.map(s => s[1]), k => v.moment === MOMENTS[k][0], k => { v.moment = MOMENTS[k][0]; sync(); keep(); touch(); });
$('fusees').addEventListener('change', () => { v.fusees = $('fusees').checked; keep(); if (graveur) touch(); });
chips('time', ['Jour', 'Nuit'], k => v.night === !!k, k => { v.night = !!k; sync(); keep(); touch(); });
chips('temps', TEMPS.map(t => t[1]), k => v.meteo === TEMPS[k][0], k => { v.meteo = TEMPS[k][0]; sync(); keep(); touch(); });
for (const k in SHOW) $(k).addEventListener('input', () => { v[k] = +$(k).value; sync(); keep(); if (graveur) touch(); });
$('again').addEventListener('click', () => { if (!graveur) return; v.seed++; keep(); touch(); });
// d'une silhouette à l'autre ; passer d'« en pied » à « gros plan » garde la même
const met = new Set(); let who = null, tight = null;
const meet = serre => { if (!graveur) return; if (who !== null && tight === serre) met.add(who); let t = graveur.viser(v, serre, met); if (!t && met.size) { met.clear(); t = graveur.viser(v, serre, met); } if (!t) { say("Personne à portée : monte le curseur Soldats, ou rapproche-toi des lignes"); return; } who = t.sd; tight = serre; Object.assign(v, { pos: t.pos, yaw: t.yaw, pitch: t.pitch, fov: t.fov }); mark(-1); sync(); touch(); };
$('full').addEventListener('click', () => meet(false)); $('close').addEventListener('click', () => meet(true));
$('trame').addEventListener('change', () => { v.trame = $('trame').checked; keep(); if (graveur) touch(); });
// sans rendu, on ne garde que l'esquisse : on se promène et on compose sans attendre la planche
$('rendu').addEventListener('click', () => { v.rendu = !v.rendu; sync(); keep(); if (graveur) touch(); });

// ─── L'export ───
$('save').innerHTML = icon('<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 11l5 5 5-5M12 4v12"/>') + '<span>Exporter en PNG</span>';
let native = null; const pret = window.claude?.use?.('downloads').then(d => { native = d; }, () => {});
$('save').addEventListener('click', async () => {
  if (!done) return;
  let c = ink;
  if ($('clear').checked) { c = document.createElement('canvas'); c.width = ink.width; c.height = ink.height; const g = c.getContext('2d'), im = ctx.getImageData(0, 0, c.width, c.height), p = im.data; for (let k = 0; k < p.length; k += 4) if (p[k]) p[k + 3] = 0; g.putImageData(im, 0, 0); }
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), t = new Date(), z = n => String(n).padStart(2, '0');
  const filename = `front-14-18-${v.style}-${v.saison}-${v.meteo}-${v.night ? 'nuit' : 'jour'}-${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())}-${z(t.getHours())}${z(t.getMinutes())}${z(t.getSeconds())}.png`;
  try {
    await donner(blob, filename);
    say('Planche exportée');
  } catch (e) { say(e?.message === 'indisponible' ? "L'export n'est pas disponible dans cette vue" : 'Export annulé'); }
});
const donner = async (blob, filename) => { await pret; if (native) return native.save({ filename, data: blob }); if (window.claude) throw new Error('indisponible'); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

// ─── Les cadrages gardés ───
const CAM = ['style', 'pos', 'yaw', 'pitch', 'fov', 'ratio', 'night', 'sunA', 'sunH', 'meteo', 'force', 'vent', 'saison', 'moment', 'things', 'folk', 'morts', 'obus', 'fusees', 'seed'];
function vues() { $('vues').replaceChildren(...v.vues.map((q, k) => { const d = document.createElement('div'), a = document.createElement('button'), x = document.createElement('button'); d.className = 'rp-vue'; a.type = x.type = 'button'; a.textContent = q.nom; x.innerHTML = icon('<path d="M6 6l12 12M18 6L6 18"/>'); x.setAttribute('aria-label', 'Supprimer ' + q.nom); a.addEventListener('click', () => { if (!graveur) return; for (const c of CAM) if (q[c] !== undefined) v[c] = Array.isArray(q[c]) ? [...q[c]] : q[c]; mark(-1); layout(); sync(); keep(); touch(); }); x.addEventListener('click', () => { v.vues.splice(k, 1); vues(); keep(); }); d.append(a, x); return d; })); }
$('accueil').addEventListener('click', e => { e.preventDefault(); $('reglages').close(); if (!$('plan').hidden) ouvrirPlan(false); if (graveur) goTo(0); });
$('garder').addEventListener('click', () => { const nom = $('nomvue').value.trim() || `Cadrage ${v.vues.length + 1}`; v.vues.push({ nom, ...Object.fromEntries(CAM.map(c => [c, Array.isArray(v[c]) ? [...v[c]] : v[c]])) }); $('nomvue').value = ''; vues(); keep(); say('Cadrage gardé'); });

// ─── Les hommes et les objets qu'on pose ───
const NOM = n => n[0].toUpperCase() + n.slice(1), hasard = () => Math.floor(Math.random() * 1e9), moi = () => v.cast.find(p => p.id === sel), cela = () => v.objets.find(p => p.id === sel); let mode = 'objectif';
const MODES = [['objectif', "Placer l'objectif"], ['fr', 'Poser un Français'], ['de', 'Poser un Allemand'], ['objet', 'Poser un objet']];
$('modes').innerHTML = MODES.map(([m, t]) => `<button type="button" data-m="${m}" aria-pressed="${m === mode}">${t}</button>`).join(''); const enMode = m => { mode = m; [...$('modes').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); $('quoi').hidden = m !== 'objet'; }; $('modes').addEventListener('click', e => { const m = e.target.closest('button')?.dataset.m; if (m) enMode(m); });
$('quoi').innerHTML = A_POSER.map((a, k) => `<option value="${k}">${a[1]}</option>`).join('');
$('pose').innerHTML = NOMS_POSES.map((n, k) => `<option value="${k}">${NOM(n)}</option>`).join('');
const cap = a => Math.round(((a * 180 / Math.PI) % 360 + 360) % 360 / 5) * 5 % 360;
function choisir(p) { sel = p?.id ?? null; const m = moi(), o = cela(), q = m || o; $('perso').hidden = !q; $('nobody').hidden = !!q; for (const i of ['l-pose', 'autre', 'voir', 'camp', 'l-dy']) $(i).hidden = !m; $('nomobjet').hidden = !o; if (o) $('nomobjet').textContent = o.nom; if (m) { $('pose').value = m.pose; $('dy').value = m.dy || 0; $('o-dy').textContent = ((m.dy || 0) / 20).toFixed(1).replace('.', ',') + ' m'; $('camp').textContent = m.camp ? 'En faire un Français' : 'En faire un Allemand'; } if (q) { $('cap').value = cap(q.a); $('o-cap').textContent = $('cap').value + '°'; } const n = v.cast.length + v.objets.length; $('combien').textContent = n ? `${n} posé${n > 1 ? 's' : ''}` : ''; $('vider').hidden = !n; plan?.draw(); }
function poser(w) {
  if (mode === 'objectif') { objectif(w); return; } const vers = Math.atan2(v.pos[0] - w[0], v.pos[2] - w[1]);
  if (mode === 'objet') { const [type, nom, q] = A_POSER[+$('quoi').value], o = { id: hasard(), sd: hasard() % 100000, type, nom, x: w[0], z: w[1], a: vers, q: { ...(q || {}) } }; v.objets.push(o); choisir(o); }
  else { const camp = mode === 'de' ? 1 : 0, n = Math.floor(Math.random() * NOMS_POSES.length), p = { id: hasard(), sd: hasard(), x: w[0], z: w[1], a: vers, camp, pose: NOMS_POSES[n].startsWith('mort') || NOMS_POSES[n] === 'touché' ? 1 : n }; v.cast.push(p); choisir(p); }
  keep(); touch();
}
const objectif = (w, h = true) => { const y = v.pos[1] - T.sol(v.pos[0], v.pos[2]), x = Math.max(-T.DEMI_X, Math.min(T.DEMI_X, w[0])), z = Math.max(-T.DEMI_Z, Math.min(T.DEMI_Z, w[1])); void h; v.pos = [x, T.sol(x, z) + Math.max(5, y), z]; mark(-1); touch(); };
// un soldat du hasard devient un personnage placé
function adopter(p) { const q = { id: hasard(), sd: p.sd, x: p.x, z: p.z, dy: Math.max(0, Math.round(p.y - T.sol(p.x, p.z))), a: p.a, pose: p.pose, camp: p.camp }; v.gone.push(p.sd); v.cast.push(q); choisir(q); keep(); touch(); return { ...q, cast: true }; }
function bouger(id, d, fini) { const p = v.cast.find(q => q.id === id) || v.objets.find(q => q.id === id); if (!p) return; Object.assign(p, d); if (fini) { choisir(p); keep(); touch(); } }
$('pose').addEventListener('change', () => { const m = moi(); if (m) { m.pose = +$('pose').value; keep(); touch(); } });
$('dy').addEventListener('input', () => { const m = moi(); if (m) { m.dy = +$('dy').value; choisir(m); keep(); touch(); } });
$('camp').addEventListener('click', () => { const m = moi(); if (m) { m.camp = m.camp ? 0 : 1; choisir(m); keep(); touch(); } });
$('cap').addEventListener('input', () => { const m = moi() || cela(); if (m) { m.a = +$('cap').value * Math.PI / 180; $('o-cap').textContent = $('cap').value + '°'; keep(); touch(); } });
$('regarde').addEventListener('click', () => { const m = moi() || cela(); if (m) { m.a = moi() ? Math.atan2(v.pos[0] - m.x, v.pos[2] - m.z) : Math.atan2(-(v.pos[2] - m.z), v.pos[0] - m.x); choisir(m); keep(); touch(); } });
$('autre').addEventListener('click', () => { const m = moi(); if (m) { m.sd = hasard(); keep(); touch(); } });
$('voir').addEventListener('click', () => { const m = moi(), t = m && graveur.viser(v, false, met, m.sd); if (!t) { say("Pas de recul pour le cadrer d'ici"); return; } Object.assign(v, { pos: t.pos, yaw: t.yaw, pitch: t.pitch, fov: t.fov }); mark(-1); sync(); touch(); });
$('retirer').addEventListener('click', () => { v.cast = v.cast.filter(p => p.id !== sel); v.objets = v.objets.filter(p => p.id !== sel); choisir(null); keep(); touch(); });
let sur = 0; $('vider').addEventListener('click', () => { if (Date.now() - sur > 3000) { sur = Date.now(); $('vider').textContent = 'Toucher encore pour confirmer'; setTimeout(() => { $('vider').textContent = 'Retirer tout ce que j’ai posé'; }, 3000); return; } sur = 0; v.cast = []; v.objets = []; v.gone = []; choisir(null); keep(); touch(); });

// ─── Le plan ───
const large = matchMedia('(min-width: 1000px)');
function ouvrirPlan(b) { $('plan').hidden = !b; stage.classList.toggle('split', b && large.matches); $('voirplan').setAttribute('aria-pressed', b); $('voirplan').querySelector('span').textContent = b ? 'Fermer le plan' : 'Plan'; layout(); plan?.ouvrir(b); dirty = true; if (done) print(); }
$('voirplan').addEventListener('click', () => { if (graveur) ouvrirPlan($('plan').hidden); }); $('ouvreplan').addEventListener('click', () => { if (graveur) { if (mode === 'objectif') enMode('fr'); ouvrirPlan(true); stage.scrollIntoView({ block: 'nearest' }); } });
large.addEventListener('change', () => { if (!$('plan').hidden) ouvrirPlan(true); });
$('zplus').addEventListener('click', () => plan.zoom(1.5)); $('zmoins').addEventListener('click', () => plan.zoom(1 / 1.5)); $('zici').addEventListener('click', () => plan.cadrer()); $('ztout').addEventListener('click', () => plan.cadrer(true));

// ─── Mes données ───
const dlg = $('reglages'); const auSite = !window.claude && location.protocol.startsWith('http');
$('gear').addEventListener('click', async () => { dlg.showModal(); if (!auSite) return; const n = await loadVersion(); if (n) $('version').textContent = 'v' + n; $('log').replaceChildren(...(await loadChangelog()).flatMap(e => { const h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = `${e.version} — ${e.date}`; u.append(...e.changes.map(c => { const l = document.createElement('li'); l.textContent = c; return l; })); return [h, u]; })); });
function toast(t) { const d = document.createElement('div'); d.className = 'rp-toast'; d.setAttribute('role', 'status'); d.setAttribute('popover', 'manual'); d.textContent = t; document.body.append(d); d.showPopover?.(); setTimeout(() => d.remove(), 3500); }
if (auSite) startUpdateCheck({ onUpdated: n => toast(`Mis à jour en v${n}`) });
 $('fermer').addEventListener('click', () => dlg.close()); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
$('json').addEventListener('click', () => donner(new Blob([JSON.stringify({ app: 'front-14-18', schemaVersion: 1, ...garde() }, null, 2)], { type: 'application/json' }), 'front-14-18.json').catch(() => say('Export annulé')));
$('lire').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(await f.text()); if (d.app !== 'front-14-18') throw 0; reprendre(d); tempsConnu(); choisir(null); vues(); layout(); sync(); keep(); touch(); dlg.close(); say('Données importées'); } catch { $('version').textContent = "Ce fichier n'est pas un export du Front 14-18"; } });

// ─── C'est parti ───
sync(); vues(); layout();
new ResizeObserver(() => { layout(); if (!$('plan').hidden) plan?.taille(); if (graveur) { dirty = true; if (done) print(); } }).observe(stage);
setTimeout(async () => {
  try {
    const THREE = await loadThree(); graveur = makeGraveur(THREE, sketch);
    plan = makePlan($('plancanvas'), { etat: () => ({ v, sel }), foule: (x, z, r) => (graveur.monde() ? graveur.foule(v, x, z, r) : []), monde: () => graveur.monde(), poser, choisir, adopter, bouger, objectif, dire: say }); choisir(null);
    window.__front = { v, touch, goTo, sync, layout, T, SPOTS, graveur }; goTo(0); requestAnimationFrame(frame); requestAnimationFrame(() => requestAnimationFrame(() => $('load').remove())); synchro();
  } catch (e) { console.error(e); $('load').classList.add('rate'); $('loadmsg').textContent = "La 3D n'est pas disponible dans ce navigateur."; }
}, 30);
