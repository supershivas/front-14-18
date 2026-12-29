/* Le graveur : une vue du front devient une eau-forte, à la façon des Vues de
   Rome de Piranèse. Ce n'est pas un filtre posé sur une image : chaque trait est
   tracé, avec un début, une fin, une pression et un tremblé.

   1. relever() : la carte graphique dit, pour chaque point de la vue, la distance,
      l'orientation, l'encre propre, la matière et l'ombre portée.
   2. valeurs() : on en tire une seule carte de gris, celle d'un graveur : soleil
      rasant, creux noirs, premier plan sombre, lointains pâles, murs patinés, nuages.
   3. graver() : d'abord les arêtes (corniches, fenêtres, pierres), puis cinq
      passes de hachures. Chaque passe ne travaille que dans les gris plus sombres
      que son seuil, avec son angle à elle, couché dans le plan du mur : les traits
      fuient avec la perspective. Un trait s'arrête au bord d'un volume, ou quand
      il touche son voisin ; le suivant repart à côté.
   Tout passe enfin par une même déformation lente (`bend`) : aucune droite. */
import { BAYER4 } from './trame.js?v=1.3.0';
import { h2, noise, fbm, clamp, smooth, FAR } from './outils.js?v=1.3.0';
import { POINTES, carnet, outil, plume, seuilNoir, PASSES } from './tailles.js?v=1.3.0';
import { equipe } from './equipe.js?v=1.3.0';
import { climat, brume, tomber } from './meteo.js?v=1.3.0';
import { champ } from './champ.js?v=1.3.0';
import { OBJETS } from './objets.js?v=1.3.0';
import { soldat, contours } from './soldats.js?v=1.3.0';
import * as T from './terrain.js?v=1.3.0';

// ─── Les shaders ───
const VS = `
attribute vec2 aM; varying vec3 vP; varying vec3 vN; varying vec2 vM;
void main() { vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = mat3(modelMatrix) * normal / length(modelMatrix[0].xyz); vM = vec2(aM.x / 100.0, aM.y); gl_Position = projectionMatrix * viewMatrix * p; }`;
const FTETE = `
precision highp float;
uniform int uMode; uniform vec3 uEye; uniform mat4 uSunM; uniform sampler2D uShadow; uniform vec3 uSun; uniform float uNight; uniform float uTexel; uniform vec4 uLamp[24]; uniform float uIn; uniform float uCov; uniform float uLoin; uniform float uSnow; uniform float uBias; uniform float uNappe;
varying vec3 vP; varying vec3 vN; varying vec2 vM;
vec3 pack(float d) { d = clamp(d, 0.0, 0.999999); vec3 e = fract(d * vec3(1.0, 255.0, 65025.0)); e -= e.yzz * vec3(1.0 / 255.0, 1.0 / 255.0, 0.0); return e; }
float unpack(vec3 c) { return dot(c, vec3(1.0, 1.0 / 255.0, 1.0 / 65025.0)); }
float shade() {
  vec4 q = uSunM * vec4(vP + normalize(vN) * (0.6 + uBias * 1.3), 1.0); vec3 s = q.xyz * 0.5 + 0.5;
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) return 0.0;
  float k = 0.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) k += s.z - (0.7 + uBias) / 23900.0 > unpack(texture2D(uShadow, s.xy + vec2(float(a), float(b)) * uTexel).rgb) ? 1.0 : 0.0;
  return k / 9.0;
}
float lampAt(vec3 n) { float k = 0.0; for (int i = 0; i < 24; i++) if (uLamp[i].w > 0.0) { vec3 d = uLamp[i].xyz - vP; float t = clamp(1.0 - length(d) / uLamp[i].w, 0.0, 1.0); k += t * t * (0.4 + 0.6 * max(dot(n, normalize(d)), 0.0)); } return min(k, 1.0); }`;
// le relevé : trois images d'un seul passage (distance et matière, normale et encre, ombre et lampes)
const FR = `layout(location = 0) out highp vec4 o0; layout(location = 1) out highp vec4 o1; layout(location = 2) out highp vec4 o2;${FTETE}
void main() { o0 = vec4(pack(length(vP - uEye) / ${FAR}.0), vM.y / 16.0); o1 = vec4(normalize(vN) * 0.5 + 0.5, vM.x * 0.5); o2 = vec4(shade(), uNight > 0.5 || uIn > 0.5 ? lampAt(vN) : 0.0, 0.0, 1.0); }`;
const FS = `${FTETE}
void main() {
  float dist = length(vP - uEye);
  if (uMode == 4) { gl_FragColor = vec4(pack(gl_FragCoord.z), 1.0); return; }
  float sh = shade(), lp = uNight > 0.5 || uIn > 0.5 ? lampAt(vN) : 0.0;
  // l'esquisse, pendant qu'on se déplace
  float ink = vM.x > 1.0 ? (uNight > 0.5 ? 0.0 : 0.86) : vM.x, lit = mix(max(dot(vN, uSun), 0.0) * (1.0 - sh), 0.25 + 0.2 * vN.y, uCov);
  bool dehors = uIn < 0.5 || dist > 1400.0; if (dehors && vN.y > 0.5 && vM.y != 5.0 && vM.y < 12.0) ink *= 1.0 - uSnow;
  float d = 1.0 - (0.42 + 0.72 * lit) * (1.0 - ink);
  if (uNight > 0.5) d = vM.x > 1.0 ? 0.0 : clamp(0.6 + d * 0.35 - lp * 0.75, 0.0, 1.0);
  if (uIn > 0.5 && vP.y > -1.0 && dist < 1400.0) d = 1.0 - (0.2 + 0.75 * lp + 0.5 * lit) * (1.0 - min(ink, 0.9));
  d *= mix(1.0, 0.35, smoothstep(1500.0, 22000.0, dist));
  if (uLoin > 0.0) { float e = dist; if (uNappe > 0.0) { float a = (uEye.y - uNappe) / 60.0, b = (vP.y - uNappe) / 60.0; a = clamp(a, -4.0, 12.0); b = clamp(b, -4.0, 12.0); e = dist * (abs(a - b) < 0.01 ? exp(-a) : (exp(-b) - exp(-a)) / (a - b)); } d = mix(d, uNight > 0.5 ? 0.8 : 0.04, 1.0 - exp(-pow(e / uLoin, 1.6))); }
  float k = floor(clamp(d, 0.0, 1.0) * 7.0 + 0.5) / 7.0 * 0.82;            // un lavis en quelques gris, pour cadrer
  gl_FragColor = vec4(mix(vec3(0.965, 0.955, 0.925), vec3(0.09, 0.085, 0.08), k), 1.0);
}`;

export function makeGraveur(THREE, canvas) {
  const gens = equipe();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false });
  renderer.autoClear = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 4 / 3, 4, 170000);
  const SH = Math.min(4096, renderer.capabilities.maxTextureSize);
  const rt = (w, h, f = THREE.NearestFilter) => new THREE.WebGLRenderTarget(w, h, { minFilter: f, magFilter: f, generateMipmaps: false });
  const shadowRT = rt(SH, SH), sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 9000);
  const U = { uMode: { value: 3 }, uEye: { value: new THREE.Vector3() }, uSunM: { value: new THREE.Matrix4() }, uShadow: { value: shadowRT.texture }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: 0 }, uTexel: { value: 1 / SH }, uIn: { value: 0 }, uCov: { value: 0 }, uLoin: { value: 0 }, uSnow: { value: 0 }, uBias: { value: 1 }, uNappe: { value: 0 }, uLamp: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide }), matR = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FR, side: THREE.DoubleSide, glslVersion: THREE.GLSL3 });

  // ─── De quoi bâtir une géométrie ───
  const croix = (a, b, c) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = c[0] - a[0], v2 = c[1] - a[1], w = c[2] - a[2]; return [y * w - z * v2, z * u - x * w, x * v2 - y * u]; };
  function batir(emit, lod) {
    let cap = 6000, n = 0, P = new Float32Array(cap * 3), N = new Int8Array(cap * 4), M = new Uint8Array(cap * 2); const large = () => { cap *= 2; const p = new Float32Array(cap * 3), q = new Int8Array(cap * 4), m = new Uint8Array(cap * 2); p.set(P); q.set(N); m.set(M); P = p; N = q; M = m; };
    const vert = (p, a, l, ink, kind) => { P[n * 3] = p[0]; P[n * 3 + 1] = p[1]; P[n * 3 + 2] = p[2]; N[n * 4] = a[0] * l; N[n * 4 + 1] = a[1] * l; N[n * 4 + 2] = a[2] * l; M[n * 2] = Math.min(255, ink * 100); M[n * 2 + 1] = kind; n++; };
    const tri = (a, b, c, g, ink, kind) => { if (n + 3 > cap) large(); let v = croix(a, b, c); if (g && v[0] * g[0] + v[1] * g[1] + v[2] * g[2] < 0) v = [-v[0], -v[1], -v[2]]; const l = 127 / (Math.hypot(v[0], v[1], v[2]) || 1); vert(a, v, l, ink, kind); vert(b, v, l, ink, kind); vert(c, v, l, ink, kind); };
    emit({ mesh: true, lod, tri, tri3(a, b, c, na, nb, nc, ink, kind) { if (n + 3 > cap) large(); vert(a, na, 127, ink, kind); vert(b, nb, 127, ink, kind); vert(c, nc, 127, ink, kind); }, quad(a, b, c, d, g, ink, kind) { tri(a, b, c, g, ink, kind); tri(a, c, d, g, ink, kind); }, line() {}, line2() {}, limb() {}, geste() {}, fil() {} });
    if (!n) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N.slice(0, n * 4), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(M.slice(0, n * 2), 2)); g.computeBoundingSphere(); return g;
  }

  // ─── La terre : des tuiles de 80 m, plus fines quand on s'approche ───
  const COTE = 1600, PAS = [200, 50, 20, 8], tuiles = []; let changed = false;
  function tuile(x0, z0, pas, cote = COTE, sous = 0) {
    const n = Math.round(cote / pas) + 1, m = n + 2, { Y, Rm } = T.grille(x0 - pas, z0 - pas, pas, m), P = new Float32Array((n * n + 4 * n) * 3), N = new Int8Array((n * n + 4 * n) * 4), M = new Uint8Array((n * n + 4 * n) * 2), I = new Uint32Array(((n - 1) * (n - 1) + 4 * (n - 1)) * 6); let v = 0, e = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = (j + 1) * m + i + 1, a = Y[q - 1] - Y[q + 1], c = Y[q - m] - Y[q + m], l = 127 / Math.hypot(a, 2 * pas, c), x = x0 + i * pas, z = z0 + j * pas; P[v * 3] = x; P[v * 3 + 1] = Y[q] - sous; P[v * 3 + 2] = z; N[v * 4] = a * l; N[v * 4 + 1] = 2 * pas * l; N[v * 4 + 2] = c * l;
      M[v * 2] = 100 * (T.route(x, z) < 0 ? 0.08 : 0.1 + (0.1 + 0.16 * T.noiseSol(x, z)) * Math.max(Rm[q], T.battu(x, z) * 0.9)); M[v * 2 + 1] = 4; v++;
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const k = j * n + i; I[e++] = k; I[e++] = k + n; I[e++] = k + 1; I[e++] = k + 1; I[e++] = k + n; I[e++] = k + n + 1; }
    // une jupe, pour que rien ne bâille entre deux finesses
    const bas = pas * 0.7 + 14; for (const f of [i => i, i => (n - 1) * n + i, i => i * n, i => i * n + n - 1]) for (let i = 0; i < n; i++) { const k = f(i); P.copyWithin(v * 3, k * 3, k * 3 + 3); P[v * 3 + 1] -= bas; N.copyWithin(v * 4, k * 4, k * 4 + 4); M.copyWithin(v * 2, k * 2, k * 2 + 2); if (i) { const p = f(i - 1); I[e++] = p; I[e++] = k; I[e++] = v; I[e++] = p; I[e++] = v; I[e++] = v - 1; } v++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(M, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
  }
  for (let x = -T.DEMI_X - 400; x < T.DEMI_X; x += COTE) for (let z = -T.DEMI_Z; z < T.DEMI_Z; z += COTE) { const m = new THREE.Mesh(tuile(x, z, 200), mat); m.matrixAutoUpdate = false; scene.add(m); tuiles.push({ x, z, m, g: [m.geometry, null, null, null], n: 0, u: 0 }); }
  // au-delà, l'horizon
  { const L = 20000; for (let x = -120000; x < 120000; x += L) for (let z = -120000; z < 120000; z += L) if (x + L <= -T.DEMI_X - 400 || x >= T.DEMI_X - 1000 || z + L <= -T.DEMI_Z || z >= T.DEMI_Z) scene.add(new THREE.Mesh(tuile(x, z, 1000), mat)); const x1 = Math.max(...tuiles.map(t => t.x)) + COTE; for (const [x, z, c] of [[-40000, -40000, 80000]]) { const m = new THREE.Mesh(tuile(x, z, 1000, c, 170), mat); scene.add(m); } void x1; }
  let tour = 0;
  function terre(v, t0, budget) {
    let reste = 0; tour++; const haut = Math.max(0, v.pos[1] - T.sol(v.pos[0], v.pos[2]) - 60), L = tuiles.map(t => ({ t, d: Math.hypot(Math.max(t.x - v.pos[0], 0, v.pos[0] - t.x - COTE), Math.max(t.z - v.pos[2], 0, v.pos[2] - t.z - COTE), haut) })).sort((a, b) => a.d - b.d), zoom = Math.min(2.2, 55 / v.fov);
    for (const { t, d } of L) {
      const n = d < 700 * zoom ? 3 : d < 4600 * zoom ? 2 : d < 11000 ? 1 : 0; if (!t.g[n]) { if (performance.now() - t0 > budget) { reste++; continue; } t.g[n] = tuile(t.x, t.z, PAS[n]); }
      t.u = tour; if (t.n !== n) { t.m.geometry = t.g[n]; t.n = n; changed = true; if (n < 2) for (const q of [2, 3]) if (t.g[q]) { t.g[q].dispose(); t.g[q] = null; } }
    }
    return reste;
  }

  // ─── Ce qui est posé dessus, case par case ───
  let monde = null, mondeKey = '', densKey = '', poses = [], posesKey = '', crowd = [], folkKey = ''; const room = null, models = new Map(), gens3d = [];
  const oter = c => { for (let i = 0; i < 4; i++) if (c.mesh[i]) { scene.remove(c.mesh[i]); c.mesh[i].geometry.dispose(); c.mesh[i] = null; } c.on = -1; c.fait = [0, 0, 0, 0]; };
  const garde = (it, v) => (it.obus ? it.rank <= (it.obus === 2 ? (v.night && v.fusees ? 1 : -1) : v.obus - 0.001) : it.type === 'eau' || it.type === 'troncon' || it.vis >= 12000 || it.rank <= v.things);
  function objets(v, t0, budget) {
    const mk = [v.seed, v.saison, v.moment].join(); if (mk !== mondeKey) { mondeKey = mk; monde?.cases.forEach(oter); monde = champ(v); densKey = ''; folkKey = ''; changed = true; }
    const dk = [v.things, v.obus, v.night, v.fusees].join(); if (dk !== densKey) { densKey = dk; monde.cases.forEach(oter); changed = true; }
    let reste = 0; const zoom = Math.min(2.2, 55 / v.fov), L = monde.cases.map(c => ({ c, d: Math.max(0, Math.hypot(c.x - v.pos[0], c.z - v.pos[2], v.pos[1] - T.sol(v.pos[0], v.pos[2])) - 700) })).sort((a, b) => a.d - b.d);
    for (const { c, d } of L) {
      const n = d < 600 * zoom ? 3 : d < 2100 * zoom ? 2 : d < 8500 * zoom ? 1 : 0; if (c.on === n) continue;
      if (!c.fait[n]) { if (performance.now() - t0 > budget) { reste++; continue; } c.fait[n] = 1; const l = c.l.filter(it => garde(it, v) && (n > 1 || it.vis >= (n ? 6000 : 20000))), g = l.length ? batir(o => { for (const it of l) it.emit(o); }, n) : null; if (g) { c.mesh[n] = new THREE.Mesh(g, mat); c.mesh[n].matrixAutoUpdate = false; scene.add(c.mesh[n]); } }
      for (let i = 0; i < 4; i++) if (c.mesh[i]) { c.mesh[i].visible = i === n; if (i > 1 && i > n) { scene.remove(c.mesh[i]); c.mesh[i].geometry.dispose(); c.mesh[i] = null; c.fait[i] = 0; } } c.on = n; changed = true;
    }
    // ce que l'auteur a posé lui-même
    const pk = JSON.stringify(v.objets); if (pk !== posesKey) { posesKey = pk; for (const p of poses) if (p.m) { scene.remove(p.m); p.m.geometry.dispose(); } poses = v.objets.map(o => { const y = T.sol(o.x, o.z) + (o.q?.dy || 0), it = { type: o.type, x: o.x, y: y + 30, z: o.z, r: ({ fumee: 700, gerbe: 300, avion: 110, maison: 170 })[o.type] || 90, vis: 40000, emit: out => OBJETS[o.type](out, [o.x, y, o.z], o.a, o.sd, { ...o.q }) }, g = batir(it.emit, 3); if (g) { it.m = new THREE.Mesh(g, mat); scene.add(it.m); } return it; }); changed = true; }
    return reste;
  }
  // ─── Les hommes ───
  const foule = (v, x = v.pos[0], z = v.pos[2], R = 7000) => { const l = []; for (const [L, k] of [[monde.folk, v.folk], [monde.morts, v.morts]]) for (const p of L) if (p.rank < k && Math.abs(p.x - x) < R && Math.abs(p.z - z) < R && !v.gone.includes(p.sd)) l.push(p); for (const p of v.cast) l.push({ ...p, y: T.sol(p.x, p.z) + (p.dy || 0), cast: true }); return l; };
  const base = p => { const c = Math.cos(p.a), s = Math.sin(p.a); if (!p.s.lie) return [[c, 0, -s], [0, 1, 0], [s, 0, c]]; const U = T.pente(p.x, p.z, 16), f = s * U[0] + c * U[2]; let Z = [s - U[0] * f, -U[1] * f, c - U[2] * f]; const l = Math.hypot(...Z); Z = Z.map(q => q / l); return [[U[1] * Z[2] - U[2] * Z[1], U[2] * Z[0] - U[0] * Z[2], U[0] * Z[1] - U[1] * Z[0]], U, Z]; };
  function hommes(v) {
    const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), large = Math.tan(v.fov * Math.PI / 360) * Math.hypot(v.ratio, 1) * 1.25, plonge = Math.abs(v.pitch) > 0.5, zoom = Math.max(0.6, 55 / v.fov);
    const devant = p => { const x = p.x - v.pos[0], z = p.z - v.pos[2], f = x * sy - z * cy; return plonge || (f > 0 && Math.abs(x * cy + z * sy) < f * large + 250); }, near = p => Math.hypot(p.x - v.pos[0], p.y - v.pos[1], p.z - v.pos[2]), level = d => (d < 190 * zoom ? 3 : d < 560 * zoom ? 2 : d < 1500 * zoom ? 1 : 0), masque = v.meteo === 'gaz', hiver = v.saison === 'hiver';
    const list = foule(v).map(p => ({ p, d: near(p) })).filter(o => o.d < 7000 && o.d > 14 && (o.d < 420 || devant(o.p))).sort((a, b) => a.d - b.d).slice(0, 320), f = [masque, hiver, v.night, ...list.map(o => [o.p.sd, level(o.d), o.p.x, o.p.z, o.p.a, o.p.pose, o.p.camp, o.p.y].join(':'))].sort().join();
    if (f === folkKey) { for (const p of crowd) p.d = near(p); return; } folkKey = f;
    crowd = list.map(({ p, d }) => {
      const L = level(d), sd = L < 2 ? p.sd % (L ? 40 : 12) : p.sd, id = [sd, L, p.pose, p.camp, masque, hiver].join(':'); let m = models.get(id); if (!m) models.set(id, m = soldat(sd, v.night, L, p.pose, p.camp, { masque, hiver })); else { models.delete(id); models.set(id, m); }
      const q = { ...p, d, s: m }, [X, U, Z] = base(q), z = m.size, o = [p.x, p.y + (m.lie ? 1 : 0), p.z]; q.B = [X, U, Z]; q.at = w => [0, 1, 2].map(i => o[i] + (X[i] * w[0] + U[i] * w[1] + Z[i] * w[2]) * z); q.back = w => { const e = [w[0] - o[0], w[1] - o[1], w[2] - o[2]]; return [X, U, Z].map(A => (A[0] * e[0] + A[1] * e[1] + A[2] * e[2]) / z); }; q.o = o; return q;
    });
    while (models.size > 460) { const [k, m] = models.entries().next().value; m.geo?.dispose(); models.delete(k); }
    while (gens3d.length < crowd.length) { const m = new THREE.Mesh(undefined, mat); m.matrixAutoUpdate = false; scene.add(m); gens3d.push(m); }
    gens3d.forEach((m, q) => { const p = crowd[q]; m.visible = !!p; if (!p) return; m.geometry = p.s.geo ||= corps(p.s); const [X, U, Z] = p.B, z = p.s.size; m.matrix.set(X[0] * z, U[0] * z, Z[0] * z, p.o[0], X[1] * z, U[1] * z, Z[1] * z, p.o[1], X[2] * z, U[2] * z, Z[2] * z, p.o[2], 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; }); changed = true;
  }
  // la géométrie d'un personnage, dans son propre repère
  function corps(s) {
    let nv = 0, ni = 0; for (const g of s.surfs) { nv += g.m * g.n; ni += (g.m - 1) * (g.wrap ? g.n : g.n - 1) * 6; } nv += s.flats.length * 6; ni += s.flats.length * 6;
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), M = new Uint8Array(nv * 2), I = new Uint32Array(ni); let v = 0, e = 0;
    const vert = (p, n, ink, kind) => { P.set(p, v * 3); N[v * 4] = n[0] * 127; N[v * 4 + 1] = n[1] * 127; N[v * 4 + 2] = n[2] * 127; M[v * 2] = ink * 100; M[v * 2 + 1] = kind; return v++; };
    for (const g of s.surfs) {
      const o = v; for (let i = 0; i < g.m; i++) for (let k = 0; k < g.n; k++) vert(g.P[i][k], g.N[i][k], Array.isArray(g.ink) ? g.ink[i][k] : g.ink, g.kind);
      for (let i = 0; i < g.m - 1; i++) for (let k = 0; k < (g.wrap ? g.n : g.n - 1); k++) { const l = (k + 1) % g.n, a = o + i * g.n, b = a + g.n; I[e++] = a + k; I[e++] = a + l; I[e++] = b + l; I[e++] = a + k; I[e++] = b + l; I[e++] = b + k; }
    }
    for (const g of s.flats) {
      const q = g.p, r = [0, 1, 2].map(k => (q[0][k] + q[2][k]) / 2 - g.o[k]);
      for (const [a, b, c] of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
        const u = [0, 1, 2].map(k => b[k] - a[k]), w = [0, 1, 2].map(k => c[k] - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, d = (n[0] * r[0] + n[1] * r[1] + n[2] * r[2] < 0 ? -1 : 1) / l;
        for (const p of [a, b, c]) I[e++] = vert(p, n.map(x => x * d), g.ink, g.kind);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(M, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
  }
  let shadowKey = '';
  function prepare(v, budget = 16) {
    changed = false; const t0 = performance.now(), reste = terre(v, t0, budget * 0.7) + objets(v, t0, budget); hommes(v);
    camera.position.set(...v.pos);
    const cp = Math.cos(v.pitch), dir = new THREE.Vector3(Math.sin(v.yaw) * cp, Math.sin(v.pitch), -Math.cos(v.yaw) * cp);
    camera.up.set(0, 1, 0); camera.lookAt(camera.position.clone().add(dir));
    camera.aspect = v.ratio; camera.fov = v.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    U.uEye.value.copy(camera.position); U.uNight.value = v.night ? 1 : 0;
    const el = v.sunH * Math.PI / 180, az = v.sunA * Math.PI / 180;
    U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    // l'ombre : une carte centrée devant la caméra, plus large quand on prend de la hauteur
    const alt = Math.max(0, v.pos[1] - T.sol(v.pos[0], v.pos[2])), R = Math.round(clamp(1500 + alt * 2.2, 1500, 9000) / 250) * 250, c = camera.position.clone().addScaledVector(new THREE.Vector3(dir.x, 0, dir.z).normalize(), R * 0.72), g = R / 20; c.x = Math.round(c.x / g) * g; c.z = Math.round(c.z / g) * g; c.y = T.sol(c.x, c.z);
    const key = [c.x, c.z, R, v.sunA, v.sunH].join(); U.uBias.value = 2 * R / SH;
    if (key !== shadowKey || changed) {
      shadowKey = key; Object.assign(sunCam, { left: -R, right: R, top: R, bottom: -R, near: 100, far: 24000 });
      sunCam.position.copy(c).addScaledVector(U.uSun.value, 12000); sunCam.lookAt(c); sunCam.updateProjectionMatrix(); sunCam.updateMatrixWorld();
      U.uSunM.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse);
      U.uShadow.value = null; pass(4, shadowRT, sunCam, 0xffffff); U.uShadow.value = shadowRT.texture;
    }
    const cl = climat(v); U.uCov.value = cl.couv; U.uLoin.value = cl.loin; U.uSnow.value = blanc(v); U.uNappe.value = cl.nappe ? nappe(v) : 0;
    if (v.night) { const near = lampes(v).map(l => [l, Math.hypot(l[0] - v.pos[0], l[2] - v.pos[2]) - l[3]]).sort((a, b) => a[1] - b[1]); U.uLamp.value.forEach((u, k) => (near[k] ? u.set(near[k][0][0], near[k][0][1], near[k][0][2], near[k][0][3]) : u.set(0, 0, 0, 0))); }
    return reste;
  }
  // la neige au sol : celle qui tombe, ou celle de l'hiver
  const blanc = v => (v.meteo === 'neige' ? 0.5 + 0.5 * v.force : v.saison === 'hiver' && v.meteo !== 'pluie' ? 0.55 : 0), nappe = v => T.relief(v.pos[0], v.pos[2]) + 25;
  const lampes = v => monde.lamps.filter(l => (l[4] === 3 ? v.fusees : l[4] === 2 ? l[5] <= v.obus : true));
  function pass(mode, target, cam, bg) {
    U.uMode.value = mode; renderer.setRenderTarget(target); renderer.setClearColor(bg, target ? (mode === 4 ? 1 : 0) : 1); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
  }
  function esquisse(v, w, h, budget = 16) { renderer.setPixelRatio(1); if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false); const reste = prepare(v, budget); pass(3, null, camera, v.night ? 0x2b2a28 : 0xf6f4ec); return reste; }

  // ─── 1. Le relevé ───
  // Tant que rien ne bouge dans la scène, le dernier relevé reste bon.
  let dernier = null, relu = 0;
  function relever(v, w, h) {
    const cle = JSON.stringify([w, h, v.pos, v.yaw, v.pitch, v.fov, v.ratio, v.night, v.sunA, v.sunH, v.things, v.folk, v.morts, v.obus, v.fusees, v.seed, v.saison, v.moment, v.meteo === 'gaz', v.cast, v.objets, v.gone]);
    if (dernier?.cle === cle) return dernier;
    prepare(v, 1e9);
    const t = new THREE.WebGLRenderTarget(w, h, { count: 3, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }), gl = renderer.getContext(), M = w * h;
    scene.overrideMaterial = matR; pass(0, t, camera, 0); scene.overrideMaterial = null; renderer.setRenderTarget(t);
    const [P, N, S] = [0, 1, 2].map(k => { const o = new Uint8Array(M * 4); gl.readBuffer(gl.COLOR_ATTACHMENT0 + k); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, o); return o; });
    gl.readBuffer(gl.COLOR_ATTACHMENT0); renderer.setRenderTarget(null); t.dispose();
    const D = new Float32Array(M), K = new Uint8Array(M);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0, o = (h - 1 - y) * w * 4; x < w; x++, i++, o += 4) { const k = (P[o + 3] * 16 / 255 + 0.5) | 0; K[i] = k; D[i] = k ? (P[o] / 255 + P[o + 1] / 65025 + P[o + 2] / 16581375) * FAR : 1e6; }
    const e = camera.matrixWorld.elements, ty = Math.tan(v.fov * Math.PI / 360);
    return dernier = { cle, id: ++relu, w, h, D, K, N, S, R: [e[0], e[1], e[2]], Up: [e[4], e[5], e[6]], Fw: [-e[8], -e[9], -e[10]], E: [...v.pos], tx: ty * v.ratio, ty, sun: U.uSun.value.toArray(), sol: nappe(v) };
  }

  /* ─── 3. La gravure ───
     Un générateur : il rend la main régulièrement pour que la planche se dessine
     sous les yeux et qu'un mouvement puisse l'interrompre. */
  function* graver(v, ctx, W, H, dpi) {
    const mm = dpi / 25.4, gs = Math.min(1, 1500 / Math.max(W, H)), gw = Math.round(W * gs), gh = Math.round(H * gs);
    while (prepare(v, 45)) yield 0.01;
    const b = relever(v, gw, gh); yield 0.02;
    const { D, K, R, Up, Fw, E } = b, tr = v.tremble, fine = v.fine, cl = climat(v), neige = cl.t === 'neige' ? cl.f : -1;
    const kx = W / 2 / b.tx, ky = H / 2 / b.ty;                           // focale en pixels
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#000';

    // les valeurs et les hachures se font à côté, pendant qu'on trace ici les contours
    const suite = gens.lancer(b, { night: v.night, dark: v.dark, force: v.force, meteo: v.meteo, blanc: blanc(v), room: null, lamps: v.night ? lampes(v) : [] }, { W, H, mm, gs, fine, tr, style: v.style, night: v.night, dark: v.dark }, image => ctx.drawImage(image, 0, 0));
    if (room && cl.t !== 'clair' || v.style === 'pinceau' || v.style === 'marqueur') while (!suite.T) { gens.avancer(); yield 0.05; }          // la brume doit savoir où sont les murs, et la main où est la lumière
    const base = plume(mm, fine), claire = v.style === 'ligne', gras = v.style === 'pinceau', feutre = v.style === 'marqueur', main = outil(ctx, mm, tr, 0, v.style), { flush, compte } = main;
    // au pinceau, le trait s'engraisse ; au marqueur, on change de pointe ; en ligne claire, il reste égal et les détails se taisent
    /* Le trait suit la lumière, comme dans les carnets : il s'allège et se rompt là où tout est
       clair, il s'appuie au bord d'une ombre. */
    const TV = gras || feutre ? carnet(b, suite.T, { W, H, mm, gs, style: v.style, night: v.night }) : null, pas = Math.max(2, Math.round(0.5 * mm * gs));
    const ombre = P => { let s = 0, n = 0; for (let k = 0; k < P.length; k += Math.max(2, (P.length >> 4) * 2)) { const x = (P[k] * gs) | 0, y = (P[k + 1] * gs) | 0; let m = 0; for (const [a, c] of [[-pas, 0], [pas, 0], [0, -pas], [0, pas]]) { const X = x + a, Y = y + c; if (X >= 0 && Y >= 0 && X < gw && Y < gh && K[Y * gw + X]) m = Math.max(m, TV[Y * gw + X]); } s += m; n++; } return n ? s / n : 0; };
    let trace = 0;
    const stroke = (P, w, t) => {
      if (claire) return main.stroke(P, clamp(w * 1.5, base * 1.05, base * 1.6), t); if (!TV) return main.stroke(P, w, t);
      const o = ombre(P), f = v.night ? 1 : 0.62 + (feutre ? 0.5 : 0.85) * smooth(0.16, 0.55, o), id = ++trace;
      const un = Q => main.stroke(Q, gras ? w * 1.9 * f : POINTES[w * f > base * 1.42 ? 2 : w * f > base * 0.72 ? 1 : 0] * mm, t);
      // en pleine lumière, un blanc au milieu du geste
      const n = P.length / 2; if (!v.night && o < 0.24 && n > 14 && h2(id, 1, 420) < 0.55) { const c = Math.floor(n * (0.3 + 0.4 * h2(id, 2, 420))), e = Math.max(1, Math.round(n * (0.03 + 0.09 * h2(id, 3, 420)))); un(P.slice(0, (c - e) * 2)); un(P.slice((c + e) * 2)); } else un(P);
    };

    // ── les arêtes ──
    const proj = (p, o) => { const x = p[0] - E[0], y = p[1] - E[1], z = p[2] - E[2], f = x * Fw[0] + y * Fw[1] + z * Fw[2]; o[2] = f; o[3] = Math.hypot(x, y, z); if (f > 0.5) { o[0] = W / 2 + (x * R[0] + y * R[1] + z * R[2]) / f * kx; o[1] = H / 2 - (x * Up[0] + y * Up[1] + z * Up[2]) / f * ky; } return o; };
    const hauteur = (X, Y, d) => { const a = (2 * (X + 0.5) / gw - 1) * b.tx, c = (1 - 2 * (Y + 0.5) / gh) * b.ty; return E[1] + (Fw[1] + R[1] * a + Up[1] * c) / Math.sqrt(a * a + c * c + 1) * d; };
    const seen = (x, y, d, tol = 2.2) => {                                          // le point est-il devant ? (on tolère un pas de côté)
      const X = (x * gs) | 0, Y = (y * gs) | 0; if (X < 0 || Y < 0 || X >= gw || Y >= gh) return false;
      if (cl.t !== 'clair' && !(room && suite.dedans[Y * gw + X])) {                               // l'air mange les traits lointains, la neige les pavés
        if (cl.loin && noise(x / (1.6 * mm), y / (1.6 * mm), 170) < brume(cl, d, E[1], hauteur(X, Y, d), b.sol) * 1.25 - 0.22) return false;
        if (neige >= 0 && K[Y * gw + X] === 4 && noise(x / (5 * mm), y / (2 * mm), 171) < 0.5 + 0.4 * neige) return false;
      }
      const lim = d - tol - d * (tol < 2 ? 0.003 : 0.006);
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const xx = X + a, yy = Y + c; if (xx >= 0 && yy >= 0 && xx < gw && yy < gh && D[yy * gw + xx] >= lim) return true; }
      return false;
    };
    const pale = d => 1 - 0.62 * smooth(1200, 15000, d), step = 0.42 * mm, near = 3;
    const levee = gras ? 8 : feutre ? 7 : 14;                                 // la longueur d'un geste, en mm
    let seed = 1; const rnd = () => h2(seed++, 77, 9);
    function seg(a, c, w) {
      if ((claire || gras) && w < 0.62) return;
      let p = proj(a, [0, 0, 0, 0]), q = proj(c, [0, 0, 0, 0]);
      if (p[2] < near && q[2] < near) return;
      if (p[2] < near || q[2] < near) { const t = (near - p[2]) / (q[2] - p[2]), m = [0, 1, 2].map(k => a[k] + (c[k] - a[k]) * t); if (p[2] < near) { p = proj(m, p); a = m; } else { q = proj(m, q); c = m; } }
      if (Math.max(p[0], q[0]) < 0 || Math.min(p[0], q[0]) > W || Math.max(p[1], q[1]) < 0 || Math.min(p[1], q[1]) > H) return;
      let dx = q[0] - p[0], dy = q[1] - p[1]; const len = Math.hypot(dx, dy); if (len < 0.5 * mm * 0.6) return;
      dx /= len; dy /= len;
      // le bout du trait dépasse un peu, comme une main qui ne s'arrête pas pile
      const over = Math.min(len * 0.05, 0.5 * mm) * tr, t0 = Math.max(0, -Math.min(dx > 0 ? p[0] / dx : (p[0] - W) / dx, 1e9)) , n = Math.max(1, Math.ceil(len / step)), iz0 = 1 / p[2], iz1 = 1 / q[2]; void t0;
      const ph = rnd() * 50, wob = 0.12 * mm * tr * (claire ? 0.2 : 1), bow = (rnd() - 0.5) * Math.min(len * 0.012, 0.5 * mm) * tr;
      let run = [], left = (levee + rnd() * levee * 2) * mm, dd = (p[3] + q[3]) / 2, fogW = pale(dd), ww = w * base * fogW * (0.8 + 0.5 * clamp(260 / dd, 0, 1.6));
      const end = () => { if (run.length >= 6) { stroke(run, ww * (0.85 + rnd() * 0.3), 0.45); if (!claire && !gras && w >= 1 && rnd() < (feutre ? 0.4 : 0.22) * tr) { const s = 0.17 * mm * (rnd() < 0.5 ? -1 : 1), c0 = Math.floor(run.length * 0.3 * rnd() / 2) * 2; stroke(run.slice(c0).map((v2, k) => v2 + (k & 1 ? dx : -dy) * s), ww * 0.6, 0.9); } } run = []; };
      // on ne parcourt que ce qui passe dans le cadre
      let ta = 0, tb = 1; for (const [o, d, hi] of [[p[0], dx * len, W], [p[1], dy * len, H]]) { if (Math.abs(d) < 1e-6) continue; const u = (-25 - o) / d, w2 = (hi + 25 - o) / d; ta = Math.max(ta, Math.min(u, w2)); tb = Math.min(tb, Math.max(u, w2)); } if (ta > tb) return;
      for (let k = Math.floor(ta * n), kz = Math.min(n, Math.ceil(tb * n)); k <= kz; k++) {
        const t = k / n, x = p[0] + dx * len * t, y = p[1] + dy * len * t; if (x < -20 || y < -20 || x > W + 20 || y > H + 20) { end(); continue; }
        const zt = 1 / (iz0 + (iz1 - iz0) * t), f = zt * iz0 * (1 - t), dist = (p[3] / p[2] * (1 - t) + q[3] / q[2] * t) * zt; void f;
        if (!seen(x, y, dist)) { end(); continue; }
        const off = (noise(ph + len * t / (2.6 * mm), 3, 106) - 0.5) * 2 * wob + bow * 4 * t * (1 - t);
        if (!run.length && k === 0) run.push(x - dx * over, y - dy * over);
        run.push(x - dy * off, y + dx * off); left -= step;
        if (left < 0) { end(); left = (levee * 0.7 + rnd() * levee * 2.1) * mm; if (rnd() < 0.5) k += gras || feutre ? 2 : 1; else if (k) k -= 1; }        // on lève la plume
      }
      if (run.length) run.push(q[0] + dx * over, q[1] + dy * over);
      end();
    }
    const MF = (gras ? 0.95 : 0.7) * mm, mw = Math.ceil(W / MF) + 1, toileFil = new Int32Array(mw * (Math.ceil(H / MF) + 1)), maille = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : ((y / MF) | 0) * mw + ((x / MF) | 0)); let nFil = 0;
    const out = {
      lod: 0, mmu: 1, oeil: E, tri() {}, tri3() {}, quad() {},
      line2(pts, w = 1) { for (let k = 1; k < pts.length; k++) seg(pts[k - 1], pts[k], w); },
      line(pts, w = 1) { for (let k = 1; k < pts.length; k++) if (pts.length > 4) { poly(pts, w); return; } else seg(pts[k - 1], pts[k], w); },
      /* Un fil de fer. Les plus proches passent d'abord ; un fil qui longerait de trop près un
         fil déjà tracé s'interrompt, sinon un réseau lointain devient une masse noire. Il
         peut toujours en croiser un autre. */
      fil(pts, w) {
        const id = ++nFil, s = out.mmu, l = gras ? base * clamp(s * 6, 0.62, 1.7) : feutre ? POINTES[s * w > 0.2 ? 1 : 0] * mm : claire ? base * clamp(s * 7, 0.7, 1.15) : base * w * clamp(s * 6, 0.55, 1.15); let run = [], serre = 0, px = null, py = 0, pd = 0; const o = [0, 0, 0, 0];
        const end = () => { if (run.length * step / 2 > 1.9 * mm) { main.stroke(run, l, 0.5); for (let k = 0; k < run.length; k += 2) { const c = maille(run[k], run[k + 1]); if (c >= 0) toileFil[c] = id; } } run = []; };
        for (const p of pts) {
          proj(p, o); if (o[2] < near) { end(); px = null; continue; }
          if (px !== null) { const n = Math.max(1, Math.min(300, Math.ceil(Math.hypot(o[0] - px, o[1] - py) / step))); for (let k = 1; k <= n; k++) {
            const x = px + (o[0] - px) * k / n, y = py + (o[1] - py) * k / n, c = maille(x, y); if (c < 0 || !seen(x, y, pd + (o[3] - pd) * k / n)) { end(); serre = 0; continue; }
            const pris = [c, c - mw, c + mw].some(q => toileFil[q] && toileFil[q] !== id); serre = pris ? serre + 1 : 0; if (serre > (s > 0.3 ? 14 : 4)) { end(); continue; }
            run.push(x + (noise(x / mm, y / mm, 108) - 0.5) * 0.16 * mm * tr, y + (noise(x / mm, y / mm, 109) - 0.5) * 0.16 * mm * tr);
          } }
          px = o[0]; py = o[1]; pd = o[3];
        }
        end();
      },
      // une touffe d'herbe sèche entre deux pierres
      tuft(a, size, n) {
        const p = proj(a, [0, 0, 0, 0]); if (p[2] < near || !seen(p[0], p[1], p[3] - 3)) return;
        const s = size * kx / p[2]; if (s < 0.9 * mm) return;
        const libre = gras || feutre, m = libre ? 5 + Math.min(12, Math.round(s / mm * 1.3)) : 5 + Math.min(16, Math.round(s / mm * 1.4)), pli = libre ? (rnd() - 0.5) * 0.7 : 0; void n;
        for (let k = 0; k < m; k++) { const u = rnd() - 0.5, an = -Math.PI / 2 + (libre ? pli + u * 1.3 + (rnd() - 0.5) * 0.35 : u * 2.3), l = s * (0.45 + 0.75 * rnd()) * (libre ? 0.62 * (1.2 - Math.abs(u)) : 1), x0 = p[0] + (libre ? u * 1.1 : (rnd() - 0.5) * 0.5) * s, droop = l * (libre ? 0.1 + 0.2 * rnd() : 0.25 + 0.5 * rnd()), P = []; for (let q = 0; q <= 6; q++) { const t = q / 6; P.push(x0 + Math.cos(an) * l * t, p[1] + Math.sin(an) * l * t + droop * t * t); } if (gras) main.stroke(P, base * (1.1 + 1.3 * rnd()), 2); else stroke(P, base * (0.6 + 0.6 * rnd()), 0.9); }
      },
      // un seul mouvement de la main, large au départ, effilé au bout
      geste(pts, r, jeu) {
        const Q = pts.map(p => proj(p, [0, 0, 0, 0])); if (Q.some(q => q[2] < near)) return; const l = clamp(2 * r * kx / Q[0][2], base * 0.4, base * (gras ? 6 : claire ? 1.4 : 2)); let run = [];
        const end = () => { if (run.length >= 4) main.stroke(run, feutre ? POINTES[l > base * 1.95 ? 2 : l > base * 0.8 ? 1 : 0] * mm : l, gras ? 2 : 1); run = []; };
        for (let k = 1; k < Q.length; k++) { const p = Q[k - 1], q = Q[k], n = Math.max(1, Math.min(80, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step))); for (let i = k > 1 ? 1 : 0; i <= n; i++) { const t = i / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t; if (x > -20 && y > -20 && x < W + 20 && y < H + 20 && seen(x, y, p[3] + (q[3] - p[3]) * t, jeu)) run.push(x, y); else end(); } } end();
      },
      limb(a, c, r0, r1) {
        const p = proj(a, [0, 0, 0, 0]), q = proj(c, [0, 0, 0, 0]); if (p[2] < near || q[2] < near) return;
        const w0 = r0 * 2 * kx / p[2], w1 = r1 * 2 * kx / q[2], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < 0.4 * mm) return;
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; const mg = 60 + len / 2; if (mx < -mg || my < -mg || mx > W + mg || my > H + mg || !(seen(mx, my, (p[3] + q[3]) / 2 - r0 - 1) || mx < 0 || my < 0 || mx > W || my > H)) return;
        const n = Math.max(3, Math.ceil(len / step / 1.5)), ph = rnd() * 40, dx = (q[0] - p[0]) / len, dy = (q[1] - p[1]) / len, twist = Math.min(len * 0.07, 0.6 * mm);
        const edge = (s, wv) => { const P = []; for (let k = 0; k <= n; k++) { const t = k / n, o = s * (w0 + (w1 - w0) * t) / 2 + (noise(ph + t * 3, 5, 107) - 0.5) * 2 * twist * Math.sin(t * Math.PI); P.push(p[0] + dx * len * t - dy * o, p[1] + dy * len * t + dx * o); } stroke(P, wv, 0.25); };
        if (w0 > base * 2.6) { edge(-1, base); edge(1, base * 1.5); if (claire) return; if (w0 > base * 4) edge(0.55, base * 0.8); if (w0 > base * 7) { edge(0.2, base * 0.6); edge(0.78, base * 0.8); } } else edge(0, Math.max(base * 0.45, (w0 + w1) / 2));
      },
    };
    // une courbe (arche, rosace, lézarde) : un seul geste, tant qu'elle se voit
    function poly(pts, w) {
      if ((claire || gras) && w < 0.62) return;
      let run = [], o = [0, 0, 0, 0], px = null, py = 0, dd = 300;
      const end = () => { if (run.length >= 4) stroke(run, w * base * (pale(dd)) * (0.8 + 0.5 * clamp(260 / dd, 0, 1.6)), 0.35); run = []; };
      for (const p of pts) {
        proj(p, o); if (o[2] < near) { end(); px = null; continue; } dd = o[3];
        if (px !== null) { const l = Math.hypot(o[0] - px, o[1] - py), n = Math.max(1, Math.min(200, Math.ceil(l / step))); for (let k = 1; k <= n; k++) { const x = px + (o[0] - px) * k / n, y = py + (o[1] - py) * k / n; if (seen(x, y, o[3])) run.push(x + (noise(x / mm, y / mm, 108) - 0.5) * 0.16 * mm * tr, y + (noise(x / mm, y / mm, 109) - 0.5) * 0.16 * mm * tr); else end(); } }
        px = o[0]; py = o[1];
      }
      end();
    }
    /* Les lisières : la crête d'un talus, le bord d'un cratère, une fumée, un sac. Là où la
       surface passe derrière son propre plan, on trace, en suivant le bord de proche en proche. */
    function lisieres() {
      const n = gw * gh, B = new Uint8Array(n), N = b.N, out2 = [], suit = k => claire && k === 5 || k === 4 || k === 11 || k === 12 || k === 14 || k === 3;
      const AX = Float64Array.from({ length: gw }, (_, x) => (2 * (x + 0.5) / gw - 1) * b.tx), CY = Float64Array.from({ length: gh }, (_, y) => (1 - 2 * (y + 0.5) / gh) * b.ty), V = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
        const i = y * gw + x, k = K[i]; if (!suit(k)) continue; const d = D[i], fin = k !== 4, seuil = (k === 12 ? 3 + d * 0.0028 : fin ? 3 + d * 0.006 : 5 + d * 0.007) * (claire && !fin ? 0.45 : 1); let pz = -1, nu = 0, nv = 0, nf = 0;
        for (const [u, w] of V) { const j = i + u + w * gw, e = D[j]; if (e - d < seuil) continue; if (!K[j]) { B[i] = 1; break; }
          if (pz < 0) { const o = ((gh - 1 - y) * gw + x) * 4, a = N[o] / 127.5 - 1, c = N[o + 1] / 127.5 - 1, g = N[o + 2] / 127.5 - 1; nu = a * R[0] + c * R[1] + g * R[2]; nv = a * Up[0] + c * Up[1] + g * Up[2]; nf = a * Fw[0] + c * Fw[1] + g * Fw[2]; pz = d / Math.sqrt(AX[x] ** 2 + CY[y] ** 2 + 1); }
          const X = x + u, Y = y + w, z = e / Math.sqrt(AX[X] ** 2 + CY[Y] ** 2 + 1); if ((AX[X] * z - AX[x] * pz) * nu + (CY[Y] * z - CY[y] * pz) * nv + (z - pz) * nf < -seuil * 0.7) { B[i] = 1; break; } }
      }
      const r8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], f = 1 / gs;
      const marche = (x, y, dir) => { const P = []; let g = dir; for (let q = 0; q < 900; q++) { let ok = false; for (const t of [0, 1, -1, 2, -2]) { const m = (g + t + 8) % 8, X = x + r8[m][0], Y = y + r8[m][1], j = Y * gw + X; if (B[j] !== 1 || Math.abs(D[j] - D[y * gw + x]) > 12 + D[j] * 0.06) continue; B[j] = 2; x = X; y = Y; g = m; P.push(x, y); ok = true; break; } if (!ok) break; } return P; };
      for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
        const i = y * gw + x; if (B[i] !== 1) continue; B[i] = 2; const a = marche(x, y, 0), c = marche(x, y, 4), Q = []; for (let k = c.length - 2; k >= 0; k -= 2) Q.push(c[k], c[k + 1]); Q.push(x, y, ...a); if (Q.length < 10) continue;
        const L = []; for (let k = 0; k < Q.length; k += 4) { let X = 0, Y = 0, m = 0; for (let q = -4; q <= 4; q += 2) if (Q[k + q] !== undefined) { X += Q[k + q]; Y += Q[k + q + 1]; m++; } X /= m; Y /= m; const d = D[(Y | 0) * gw + (X | 0)]; if (cl.loin && noise(X * f / (1.6 * mm), Y * f / (1.6 * mm), 170) < brume(cl, d, E[1], hauteur(X, Y, d), b.sol) * 1.25 - 0.22) { if (L.length > 6) out2.push({ P: L.splice(0), w: 0.8 }); L.length = 0; continue; } L.push((X + 0.5) * f, (Y + 0.5) * f); }
        const d = D[i], k = K[i]; if (L.length >= 6) out2.push({ P: L, w: (k === 4 ? 0.75 + 0.75 * clamp(500 / d, 0, 1) : k === 12 ? 1.1 : 0.85 + 0.4 * clamp(300 / d, 0, 1)) * pale(d) });
      }
      return out2;
    }
    /* Les nuages du marqueur : une ligne fine, toute en bosses, ouverte et interrompue. Ils
       tiennent au ciel : on tourne la tête, ils restent à leur place. */
    function nuages() {
      if (!feutre || v.night || !['clair', 'couvert'].includes(cl.t)) return;
      for (let c = 0; c < 16; c++) {
        const az = (c + 0.7 * h2(c, v.seed, 430)) / 16 * Math.PI * 2, el = 0.17 + 0.26 * h2(c, v.seed, 431), l = 0.16 + 0.2 * h2(c, v.seed, 432), ht = l * (0.22 + 0.2 * h2(c, v.seed, 433)); let run = [];
        const end = () => { if (run.length > 8) main.stroke(run, POINTES[0] * mm, 0); run = []; };
        for (let k = 0; k <= 240; k++) {
          const t = k / 240, a = az + (t - 0.5) * l * 2, bosse = Math.abs(Math.sin(t * 32 + 4 * noise(t * 5, c, 434))) * (0.3 + 0.7 * noise(t * 9, c, 435)), e = el + ht * (Math.sin(t * Math.PI) ** 0.7 * (0.55 + 0.75 * noise(t * 4, c, 436)) + 0.24 * bosse), ce = Math.cos(e), d = [Math.sin(a) * ce, Math.sin(e), -Math.cos(a) * ce], f = d[0] * Fw[0] + d[1] * Fw[1] + d[2] * Fw[2];
          if (f < 0.1 || noise(t * 11, c, 437) < 0.3) { end(); continue; } const x = W / 2 + (d[0] * R[0] + d[1] * R[1] + d[2] * R[2]) / f * kx, y = H / 2 - (d[0] * Up[0] + d[1] * Up[1] + d[2] * Up[2]) / f * ky, X = (x * gs) | 0, Y = (y * gs) | 0;
          if (X < 0 || Y < 0 || X >= gw || Y >= gh || K[Y * gw + X]) { end(); continue; } run.push(x, y);
        }
        end();
      }
    }
    // l'herbe, les mottes, les cailloux du premier plan
    function semer() {
      const Rm = 1900, pas = 40, h = monde.flore.herbe * (1 - blanc(v) * 0.6), x0 = Math.floor((E[0] - Rm) / pas), z0 = Math.floor((E[2] - Rm) / pas), m = Math.ceil(2 * Rm / pas);
      for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
        const I = x0 + i, J = z0 + j, x = (I + h2(I, J, 501)) * pas, z = (J + h2(I, J, 502)) * pas, dx = x - E[0], dz = z - E[2], d = Math.hypot(dx, dz), f = dx * Fw[0] + dz * Fw[2]; if (d > Rm || d < 12 || f < 0 && Fw[1] > -0.7 || h2(I, J, 503) > (claire ? 0.35 : gras ? 0.7 : 1.15) - d / Rm) continue; const k = T.battu(x, z), t = h2(I, J, 504), herbe = t < h * (0.85 - 0.8 * k) + 0.05; if (!herbe && t > 0.35 + 0.35 * k) continue; if (T.route(x, z) < 4) continue; const tr2 = T.tranchee(x, z); if (tr2 && tr2.e < (herbe ? 9 : -2)) continue; const y = T.sol(x, z); if (y < T.EAU + 8) continue;
        seed = 1 + I * 31 + J * 17; if (!herbe && d < 260) continue; if (herbe) out.tuft([x, y, z], (5 + 9 * h2(I, J, 505)) * (0.7 + 0.5 * h), 1); else { const s = 1.2 + 4 * h2(I, J, 506) ** 2, a = h2(I, J, 507) * 6, P = []; for (let q = 0; q <= 5; q++) { const g = q / 5 * Math.PI; P.push([x + Math.cos(g) * Math.cos(a) * s * 1.5, y + Math.sin(g) * s, z + Math.cos(g) * Math.sin(a) * s * 1.5]); } poly(P, 0.85); if (s > 2.4) poly(P.slice(3).map(p => [p[0] + s * 0.4, p[1] - s * 0.35, p[2]]), 0.7); }
      }
    }
    const pxPer = kx / mm;                                                // millimètres de papier par unité, à distance 1
    const list = [...monde.items.filter(i => garde(i, v)), ...poses].map(it => { const x = it.x - E[0], y = it.y - E[1], z = it.z - E[2], f = x * Fw[0] + y * Fw[1] + z * Fw[2]; return { it, f, d: Math.hypot(x, y, z), sx: x * R[0] + y * R[1] + z * R[2], sy: x * Up[0] + y * Up[1] + z * Up[2] }; })
      .filter(o => o.f > -o.it.r && o.d < Math.min(o.it.vis, 30000) && o.it.r * pxPer / o.d > 0.5 && Math.abs(o.sx) < Math.max(0, o.f) * b.tx + o.it.r * 1.8 && Math.abs(o.sy) < Math.max(0, o.f) * b.ty + o.it.r * 1.8).sort((p, q) => p.d - q.d);
    let clock = performance.now();
    for (let k = 0; k < list.length; k++) {
      const o = list[k], s = pxPer / Math.max(20, o.d - o.it.r * 0.7);     // mm de papier par unité
      out.lod = s > 0.075 ? 2 : s > 0.024 ? 1 : 0; out.mmu = s; seed = 1 + Math.round(o.it.x * 7 + o.it.z * 13);
      o.it.emit(out);
      if (performance.now() - clock > 24) { flush(); yield 0.08 + 0.3 * k / list.length; clock = performance.now(); }
    }
    flush();

    for (const p of lisieres()) { stroke(p.P, base * p.w, 0.4); if (performance.now() - clock > 24) { flush(); yield 0.36; clock = performance.now(); } } flush();
    semer(); nuages(); flush(); yield 0.38;

    // ── les hommes : leurs contours vus d'ici, puis les revers, les plis, les boutons ──
    for (const p of crowd) {
      const S = p.s, o = proj([p.x, (p.y || 0) + S.size * 0.5, p.z], [0, 0, 0, 0]); if (o[2] < near - S.size * 0.4) continue;
      const k = S.size * kx / Math.max(o[2], 6), zoom = k / mm; if (zoom < 1.1 || o[0] < -k || o[0] > W + k || o[1] < -k * 1.4 || o[1] > H + k * 1.4) continue;
      seed = 1 + p.sd; const wd = base * (0.62 + 0.75 * clamp((zoom - 4) / 60)) * (1 - 0.4 * smooth(900, 5000, p.d)), q = [0, 0, 0, 0];
      const trait = (pts, w, taper) => {                                   // un geste souple, tant que le volume se voit
        let run = [], px = null, py = 0, pd = 0; const end = () => { if (run.length >= 4) stroke(run, w * (0.88 + 0.24 * rnd()), taper); run = []; };
        for (const c of pts) {
          proj(p.at(c), q); if (q[2] < near) { end(); px = null; continue; }
          if (px !== null) { const l = Math.hypot(q[0] - px, q[1] - py), n = Math.max(1, Math.min(160, Math.ceil(l / (0.32 * mm)))); for (let i = run.length ? 1 : 0; i <= n; i++) { const x = px + (q[0] - px) * i / n, y = py + (q[1] - py) * i / n; if (x < -20 || y < -20 || x > W + 20 || y > H + 20 || !seen(x, y, pd + (q[3] - pd) * i / n, 0.5)) end(); else run.push(x + (noise(x / mm * 0.6, y / mm * 0.6, 108) - 0.5) * 0.22 * mm * tr, y + (noise(x / mm * 0.6, y / mm * 0.6, 109) - 0.5) * 0.22 * mm * tr); } }
          px = q[0]; py = q[1]; pd = q[3];
        }
        end();
      };
      for (const l of contours(S, p.back(E))) trait(l, wd * 1.35, 0.3);
      for (const l of S.lines) if (zoom > [0, 5, 22, 48][l.l]) trait(l.p, wd * l.w * 0.9, 0.55);
      if (performance.now() - clock > 24) { flush(); yield 0.39; clock = performance.now(); }
    }
    flush();

    while (suite.reste) { gens.avancer(); yield 0.4 + 0.58 * (1 - suite.reste / PASSES); }
    const TN = suite.T; b.dedans = suite.dedans;
    if (v.trame) {                                                       // la trame de Fusain, entre les hachures
      const im = ctx.getImageData(0, 0, W, H), p = im.data, c = Math.max(1, Math.round(mm * 0.085));
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const t = TN[Math.min(gh - 1, (y * gs) | 0) * gw + Math.min(gw - 1, (x * gs) | 0)], n = t > 0.68 ? 8 : t > 0.42 ? 4 : t > 0.24 ? 2 : 0;   // trois valeurs
        if (BAYER4[((y / c) | 0) & 3][((x / c) | 0) & 3] < n) { const o = (y * W + x) * 4; p[o] = p[o + 1] = p[o + 2] = 0; }
      }
      ctx.putImageData(im, 0, 0);
    }

    if (cl.t !== 'clair') { for (const q of tomber({ W, H, mm, gs, gw, gh, b, T: v.style === 'gravure' ? TN : TN.map(t => (t > seuilNoir(v.style, v.night) ? 1 : 0)), c: cl, style: v.style, vent: v.vent, h2, ctx, stroke, flush, kx })) { void q; yield 0.99; } }
    // le tirage : une encre, un papier, rien entre les deux
    const im = ctx.getImageData(0, 0, W, H), p = im.data; for (let k = 0; k < p.length; k += 4) p[k] = p[k + 1] = p[k + 2] = p[k] < 140 ? 0 : 255;
    ctx.putImageData(im, 0, 0);
    yield 1;
    return compte() + suite.traits;
  }
  /* Aller se placer devant un passant : on tourne autour de lui jusqu'à trouver un
     endroit d'où rien ne le cache. serre : en gros plan, à hauteur de tête. */
  function viser(v, serre, skip, cible = null) {
    const all = foule(v, v.pos[0], v.pos[2], 5000), list = all.map(p => ({ p, d: Math.hypot(p.x - v.pos[0], p.z - v.pos[2]) })).filter(o => (cible === null ? !skip.has(o.p.sd) && true : o.p.sd === cible)).sort((a, b) => a.d - b.d).slice(0, 60);
    for (const e of [1, 0.75, 0.5]) for (const { p } of list) {
      const s = soldat(p.sd, v.night, 1, p.pose, p.camp), h = p.y, tall = serre ? s.size * 0.7 : s.size * 1.5, fov = serre ? 34 : 46, dist = tall / 2 / Math.tan(fov * Math.PI / 360) / Math.min(1, v.ratio * (serre ? 1 : 1.25)), y = s.lie ? 22 : serre ? s.size * (s.head - 0.1) : 30, a0 = p.a + (h2(p.sd, 5, 9) - 0.5) * 1.6;
      for (let k = 0; k < 18; k++) {
        const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.36, dx = Math.sin(a), dz = Math.cos(a), D2 = dist * e; let ok = true;
        for (let t = 5; t <= D2 + 5 && ok; t += 5) { const x = p.x + dx * t, z = p.z + dz * t; if (T.sol(x, z) > h + y - 5 || all.some(q => q !== p && Math.hypot(q.x - x, q.z - z) < 11)) ok = false; }
        if (ok) { const vise = s.lie ? 5 : serre ? s.size * (s.head - 0.12) : s.size * 0.5; return { sd: p.sd, pos: [p.x + dx * D2, h + y, p.z + dz * D2], yaw: Math.atan2(-dx, dz), pitch: Math.atan2(vise - y, D2), fov: Math.min(80, 2 * Math.atan(tall / 2 / D2 / Math.min(1, v.ratio * (serre ? 1 : 1.25))) * 180 / Math.PI) }; }
      }
    }
    return null;
  }
  return { info: () => renderer.info, esquisse, graver, arreter: gens.arreter, viser, foule, sol: T.sol, monde: () => monde, dispose: () => renderer.dispose() };
}
