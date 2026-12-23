// Die zehn Figuren nach der Referenz: ein Modell mit Skelett für die Menschen am Tisch, daraus gebacken die Miniaturen auf dem Brett.
// Maße in Figureneinheiten: Hüfte bei y = LEG, Kopfmitte 3,75 darüber. Blickrichtung ist +z, die linke Seite liegt bei +x.
import * as THREE from 'three';

const { sin, cos, abs, exp, min, max, PI, sign, hypot } = Math;
const V = (...a) => new THREE.Vector3(...a), C = c => new THREE.Color(c), clamp = (v, a = 0, b = 1) => min(b, max(a, v)), step = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
const bell = (v, m, s) => exp(-(((v - m) / s) ** 2)), pow = (v, e) => sign(v) * abs(v) ** e;
export const LEG = 4, MINI_LEG = 2.3, HEAD = 3.75, SHOULDER = [1.05, 2.1], ARM = [1.12, 1.08];
export const BONES = ['hips', 'spine', 'chest', 'head', 'eyeL', 'eyeR', 'lidL', 'lidR', 'browL', 'browR', ...['L', 'R'].flatMap(s => ['arm', 'fore', 'hand', 'fing', 'tip', 'idx', 'idxt', 'thumb'].map(b => b + s)), ...['L', 'R'].flatMap(s => ['leg', 'shin'].map(b => b + s))];
const B = Object.fromEntries(BONES.map((n, i) => [n, i]));

// ---------- Aussehen ----------
const FIG = [
  { name: 'donald', skin: '#eda578', blush: .5, rx: 1.04, ry: 1.2, jaw: 1.2, chin: .06, jowl: .16, nose: [.3, .19], eye: '#4f7fa8', lid: .42, brow: ['#e2b354', .05, .02], lips: '#c9705f',
    hair: { c: '#f0b43c', F: .5, S: -.12, B: -.95, t: .13, top: .2, quiff: .46, side: .16, f: 13 }, suit: '#1c2f63', tie: '#d01f2a', pin: true, belly: .14, mini: 'thumb', smile: .5, open: .55 },
  { name: 'netanyahu', skin: '#eab08a', blush: .25, rx: .98, ry: 1.24, jaw: 1.16, chin: .05, jowl: .1, nose: [.33, .19], eye: '#6b5a4a', lid: .36, brow: ['#a9a9a8', .055, .03], lips: '#b9705f', ears: 1.25,
    hair: { c: '#d3d6da', F: .68, S: .04, B: -.75, t: .09, top: .08, quiff: .1, side: -.1, f: 11 }, suit: '#22293f', tie: '#1d5fd6', pin: true, belly: .05, mini: 'open', smile: .35, open: 0 },
  { name: 'agent', skin: '#e3a582', blush: .15, rx: .93, ry: 1.2, jaw: 1.24, chin: .1, jowl: 0, nose: [.27, .15], shades: '#0b0d10', brow: ['#3a2418', .06, .06], lips: '#b5705e', coil: true,
    hair: { c: '#4a2c1c', F: .6, S: .02, B: -.7, t: .08, top: .12, quiff: .22, side: .06, f: 10 }, suit: '#15171c', tie: '#0a0b0d', mini: 'case', smile: -.25, open: 0 },
  { name: 'tycoon', skin: '#9c5f3b', blush: .1, rx: .97, ry: 1.2, jaw: 1.12, chin: .06, jowl: .04, nose: [.32, .18], shades: '#33291c', rim: '#d8a838', brow: ['#17110d', .06, .02], lips: '#8a4436', beard: { c: '#17120f', len: .16, side: .06 }, scarf: true,
    robe: '#f6f4ee', vest: '#17181c', watch: true, mini: 'vest', smile: .8, open: .75 },
  { name: 'rabbi', skin: '#e9ad88', blush: .4, rx: .98, ry: 1.18, jaw: 1.1, chin: .02, jowl: .08, nose: [.32, .19], eye: '#5b4028', lid: .3, brow: ['#3b2719', .065, 0], lips: '#b8685a', beard: { c: '#3f2a1b', len: .75, side: .14 }, specs: '#b9bcc2', hat: true,
    hair: { c: '#38251a', F: .9, S: .1, B: -.72, t: .09, top: .02, quiff: 0, side: 0, f: 10 }, suit: '#1d1b1c', tie: '#5b3d8c', stripes: '#9a86c4', coat: true, belly: .1, mini: 'scroll', smile: .75, open: .3 },
  { name: 'lindner', skin: '#efb692', blush: .3, rx: .93, ry: 1.25, jaw: 1.08, chin: .06, jowl: .02, nose: [.28, .15], eye: '#5b8fb5', lid: .22, brow: ['#a8794a', .045, -.1], lips: '#c07f6e', ears: 1.1,
    hair: { c: '#c08c50', F: .62, S: .06, B: -.72, t: .09, top: .13, quiff: .2, side: .12, f: 12 }, suit: '#6a6e76', tie: '#8c2431', mini: 'paper', smile: .15, open: 0 },
  { name: 'musk', skin: '#eeb492', blush: .25, rx: 1, ry: 1.21, jaw: 1.18, chin: .07, jowl: .05, nose: [.27, .16], eye: '#5f8a72', lid: .3, brow: ['#4e3322', .055, .02], lips: '#bf7767',
    hair: { c: '#4d2f20', F: .62, S: .04, B: -.72, t: .09, top: .24, quiff: .26, side: -.05, f: 7, wild: .09 }, suit: '#1b2137', satin: '#0c0e16', open: true, mini: 'toss', smile: .5 },
  { name: 'general', skin: '#e2a27c', blush: .35, rx: .99, ry: 1.17, jaw: 1.24, chin: .1, jowl: .08, nose: [.3, .18], shades: '#241a10', rim: '#c79a3a', brow: ['#a5a5a3', .06, .02], lips: '#b26c5a', cap: true,
    hair: { c: '#a9adaf', F: .95, S: .05, B: -.7, t: .07, top: 0, quiff: 0, side: 0, f: 9 }, suit: '#4c5230', tie: '#26261c', army: true, belly: .08, mini: 'back', smile: .45, open: 0 },
  { name: 'kim', skin: '#f0b995', blush: .35, rx: 1.09, ry: 1.14, jaw: 1.13, chin: .02, jowl: .11, nose: [.22, .2], eye: '#2c1d15', lid: .72, brow: ['#17130f', .042, -.12], lips: '#c4716a', ears: 1.1,
    hair: { c: '#17161a', F: .74, S: .5, B: .36, t: .07, top: .26, quiff: .12, side: 0, f: 12, box: .1, fade: true }, suit: '#1e1f24', lapel: '#26272d', tie: '#b9b7ad', belly: .34, mini: 'fist', smile: -.3, open: 0 },
  { name: 'epstein', skin: '#dd9d7c', blush: .35, rx: .94, ry: 1.26, jaw: 1.1, chin: .08, jowl: .03, nose: [.33, .17], eye: '#4b3626', lid: .4, brow: ['#57504b', .055, -.06], lips: '#b56d5c', ears: 1.1,
    hair: { c: '#b3b5b8', F: .66, S: -.02, B: -.8, t: .1, top: .16, quiff: .2, side: .08, f: 8, wild: .06 }, suit: '#1f2745', knit: '#8b8d90', emblem: '#b5232f', pants: '#4a6a8c', shoes: '#2f2d2c', watch: '#191a1d', open: true, belly: .04, mini: 'calm', smile: .4 },
];

// ---------- Flächen ----------
// Rasterfläche aus einer Funktion (u, v) mit rechnerisch bestimmten Normalen
function surf(f, nu, nv) {
  const pos = [], nor = [], uv = [], idx = [], a = V(), b = V(), n = V(), e = 1e-3, put = (t, p) => t.set(...p);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, q = clamp(v, .012, .988); pos.push(...f(u, v)); uv.push(u, v);
    put(a, f(u + e, q)).sub(put(n, f(u - e, q))); put(b, f(u, min(1, q + e))).sub(put(n, f(u, max(0, q - e)))); n.crossVectors(b, a).normalize(); nor.push(n.x, n.y, n.z);
    if (i < nu && j < nv) { const o = j * (nu + 1) + i; idx.push(o, o + nu + 1, o + 1, o + 1, o + nu + 1, o + nu + 2); }
  }
  return { pos, nor, uv, idx };
}
const ell = (x, y, z, rx, ry = rx, rz = rx, e = 1, nu = 16, nv = 12) => surf((u, v) => { const t = u * 2 * PI, p = v * PI, s = pow(sin(p), e); return [x + rx * s * pow(sin(t), e), y + ry * pow(cos(p), e), z + rz * s * pow(cos(t), e)]; }, nu, nv);
// Rohr entlang -y mit Radien an Stützstellen [y, rx, rz, z-Versatz]
const rings = (R, y) => { let i = 0; while (i < R.length - 2 && y < R[i + 1][0]) i++; const [a, b] = [R[i], R[i + 1]], k = step(a[0], b[0], y); return a.map((q, j) => (j ? mix(q, b[j], k) : y)); };
const loft = (R, x = 0, nu = 20, nv = 16, e = 1) => { const y0 = R[0][0], y1 = R.at(-1)[0]; return surf((u, v) => { const y = mix(y0, y1, v), r = rings(R, y), t = u * 2 * PI; return [x + r[1] * pow(sin(t), e), y, (r[3] || 0) + r[2] * pow(cos(t), e)]; }, nu, nv); };
const move = (s, m) => { const M = m.isMatrix4 ? m : new THREE.Matrix4().compose(V(...m.slice(0, 3)), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(m.slice(3, 6).length ? m.slice(3, 6) : [0, 0, 0]))), V(1, 1, 1)), N = new THREE.Matrix3().getNormalMatrix(M), p = V(); for (let i = 0; i < s.pos.length; i += 3) { p.fromArray(s.pos, i).applyMatrix4(M).toArray(s.pos, i); p.fromArray(s.nor, i).applyMatrix3(N).normalize().toArray(s.nor, i); } return s; };
const from = g => ({ pos: [...g.attributes.position.array], nor: [...g.attributes.normal.array], uv: [...g.attributes.uv.array], idx: g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()] });
const torus = (R, r, arc = PI * 2, n = 32) => from(new THREE.TorusGeometry(R, r, 8, n, arc)), tube = (pts, r, n = 24, m = 8) => from(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, r, m));

// ---------- Kopf ----------
function headShape(c) {
  const { rx, ry, jaw, chin, jowl, nose: [nz, nw] } = c, rz = 1.06;
  const raw = (t, p) => { const s = sin(p), dx = s * pow(sin(t), .92), dy = cos(p), dz = s * pow(cos(t), .96); let x = dx * rx, y = dy * ry, z = dz * rz; if (y < 0) { const k = step(0, .85, -dy); x *= 1 + (jaw - 1) * k; if (dz > 0) z += k * chin * 1.2; y *= 1 - .07 * k; } if (dz < 0) z *= 1.04; return [x, y, z, dx, dy, dz]; };
  const bump = (x, y) => nz * .42 * bell(x, 0, nw * .62) * bell(y, .06, .26) + nz * bell(x, 0, nw) * bell(y, -.17, .15) + nz * .36 * (bell(x, nw * .95, nw * .5) + bell(x, -nw * .95, nw * .5)) * bell(y, -.21, .09)
    - .09 * (bell(x, .4, .2) + bell(x, -.4, .2)) * bell(y, .12, .16) + .055 * bell(y, .4, .12) * bell(x, 0, .75) + .06 * (bell(x, .55, .22) + bell(x, -.55, .22)) * bell(y, -.2, .22) + .05 * bell(y, -.56, .2) * bell(x, 0, .42) - .035 * bell(y, -.76, .06) * bell(x, 0, .26) + chin * .9 * bell(y, -.98, .14) * bell(x, 0, .26);
  const at = (t, p, bare) => { const [x, y, z, dx, , dz] = raw(t, p); const front = step(0, .35, dz), J = jowl * (bell(y, -.72, .26)) * bell(abs(dx), .72, .3) * (dz > -.2 ? 1 : .3); return [x + sign(x) * J, y - J * .25, z + (bare ? 0 : bump(x, y) * front) + J * .3 * max(0, dz)]; };
  // Tiefenkarte des Gesichts, um Augen, Brauen, Brille und Mund aufzusetzen
  const n = 72, G = new Float32Array(n * n).fill(-9), X = 1.3, Y = 1.4; for (let i = 0; i <= 300; i++) for (let j = 0; j <= 300; j++) { const [x, y, z] = at((i / 300 - .5) * PI * .98, j / 300 * PI), a = Math.round((x / X + 1) / 2 * (n - 1)), b = Math.round((y / Y + 1) / 2 * (n - 1)); if (a >= 0 && b >= 0 && a < n && b < n) G[b * n + a] = max(G[b * n + a], z); }
  const z = (x, y) => { const a = clamp((x / X + 1) / 2 * (n - 1), 0, n - 1.01), b = clamp((y / Y + 1) / 2 * (n - 1), 0, n - 1.01), i = a | 0, j = b | 0, q = (I, J) => max(-1, G[J * n + I]); return mix(mix(q(i, j), q(i + 1, j), a - i), mix(q(i, j + 1), q(i + 1, j + 1), a - i), b - j); };
  return { at, z };
}
const warp = u => { const a = (u - .5) * 2 * PI; return a - .5 * sin(a); }; // mehr Punkte im Gesicht

// ---------- Kleidung als Zeichnung: links vorn, rechts hinten ----------
function outfit(c) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d'), base = c.robe || c.suit, tone = (h, k) => { const q = C(h), t = C(k > 0 ? '#fff' : '#000'); return `#${q.lerp(t, abs(k)).getHexString()}`; };
  g.fillStyle = base; g.fillRect(0, 0, 1024, 512);
  const side = back => g.setTransform(256 / 1.4, 0, 0, -160, back ? 768 : 256, 416), poly = (pts, f, s, w = .012) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w; g.stroke(); } }, line = (pts, s, w = .015) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.strokeStyle = s; g.lineWidth = w; g.stroke(); }, dot = (x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); }, twin = f => { f(1); f(-1); };
  const dark = tone(base, -.35), light = tone(base, c.army ? .1 : .07);
  side(1); line([[0, 2.4], [0, -.6]], dark, .014); for (const s of [-1, 1]) line([[s * .5, 1.9], [s * .42, .9], [s * .5, -.6]], dark, .01);
  side(0);
  if (c.robe) {
    line([[0, 2.6], [0, -.6]], '#d9d5ca', .02); for (let i = 0; i < 4; i++) dot(0, 2.1 - i * .28, .03, '#cfcabd'); twin(s => { poly([[s * .3, 2.6], [s * 1.4, 2.6], [s * 1.4, -.25], [s * .42, -.25], [s * .36, 1.5]], c.vest, '#060607'); line([[s * .33, 2.6], [s * .39, 1.5], [s * .45, -.25]], '#34363d', .03); line([[s * .62, .55], [s * 1, .6]], '#34363d', .025); });
    side(1); g.fillStyle = c.vest; g.fillRect(-1.4, -.25, 2.8, 3); line([[-1.4, -.25], [1.4, -.25]], '#34363d', .03);
  } else if (c.knit) { // Pullover mit kurzem Reißverschluss, graues Shirt darunter
    poly([[-.34, 2.6], [.34, 2.6], [.03, 1.72], [-.03, 1.72]], dark); poly([[-.26, 2.6], [.26, 2.6], [.02, 1.8], [-.02, 1.8]], c.skin); poly([[-.22, 2.34], [.22, 2.34], [.02, 1.8], [-.02, 1.8]], c.knit); twin(s => line([[s * .3, 2.6], [s * .025, 1.76]], '#a9adb4', .022)); line([[0, 1.76], [0, 1.4]], '#a9adb4', .02); g.fillStyle = '#8f9298'; g.fillRect(-.035, 1.3, .07, .16);
    twin(s => { const e = c.emblem, x = .62, y = 1.62; poly([[x, y + .2], [x + s * .12, y], [x, y - .2]], null, e, .028); poly([[x, y + .11], [x + s * .06, y], [x, y - .11]], null, e, .024); line([[x + s * .05, y + .12], [x + s * .15, y + .06], [x + s * .12, y - .04]], e, .022); }); line([[.62, 1.8], [.62, 1.44]], c.emblem, .022);
    for (const q of [0, 1]) { side(q); g.fillStyle = dark; g.fillRect(-1.4, -.6, 2.8, .42); for (let i = 0; i < 70; i++) line([[-1.4 + i * .04, -.6], [-1.4 + i * .04, -.19]], tone(base, .05), .012); }
  } else {
    const low = c.army ? 1.5 : c.coat ? .55 : .95; poly([[-.5, 2.6], [.5, 2.6], [0, low]], '#f7f7f5'); if (c.army) poly([[-.5, 2.6], [.5, 2.6], [0, low]], '#c9bf95');
    if (c.open) { poly([[-.2, 2.6], [.2, 2.6], [0, 1.95]], c.skin); line([[0, 1.95], [0, .95]], '#cfd2d6', .015); twin(s => poly([[s * .16, 2.6], [s * .42, 2.6], [s * .3, 2.12], [s * .02, 1.95]], '#ffffff', '#d4d7db')); }
    if (c.tie) { const L = c.coat ? .6 : c.army ? 1.4 : .78, T = [[-.1, 2.28], [.1, 2.28], [.15, L + .22], [0, L], [-.15, L + .22]]; poly(T, c.tie); if (c.stripes) { g.save(); poly(T); g.clip(); for (let i = 0; i < 14; i++) line([[-.3, .5 + i * .16], [.3, .72 + i * .16]], c.stripes, .035); g.restore(); } poly(T, null, tone(c.tie, -.35)); poly([[-.13, 2.44], [.13, 2.44], [.08, 2.24], [-.08, 2.24]], tone(c.tie, .06), tone(c.tie, -.35)); }
    if (c.coat) { twin(s => { poly([[s * .3, 1.5], [s * 1.4, 1.5], [s * 1.4, -.6], [s * .3, -.6]], base); }); poly([[-.3, .62], [.3, .62], [.34, .05], [-.34, .05]], '#f2f1ee'); poly([[-.36, .05], [.36, .05], [.4, -.6], [-.4, -.6]], '#131214'); g.fillStyle = '#0a0a0b'; g.fillRect(-.36, .02, .72, .09); g.fillStyle = '#c9c9cc'; g.fillRect(-.07, .02, .14, .09); }
    const lap = c.satin || c.lapel || light; twin(s => { const e = c.coat ? .34 : .02, b = c.coat ? .3 : low - .05; poly([[s * .46, 2.6], [s * .78, 2.3], [s * .74, 1.98], [s * .6, 1.92], [s * .68, 1.78], [s * e, b], [s * (c.coat ? .3 : 0), b + .1]], lap, dark, .018); });
    if (!c.coat) { line([[0, low], [.03, .1], [.16, -.6]], dark, .02); for (const y of c.army ? [1.3, .85, .4] : [.72, .3]) { dot(.05, y, .045, c.army ? '#caa23f' : tone(base, -.5)); if (c.army) dot(.04, y + .012, .02, '#f0d27c'); } }
    twin(s => { poly([[s * .5, .42], [s * .98, .5], [s * .98, .36], [s * .5, .28]], light, dark); if (c.army) { poly([[s * .42, 1.62], [s * .9, 1.62], [s * .9, 1.5], [s * .66, 1.42], [s * .42, 1.5]], light, dark); line([[s * .42, 1.6], [s * .42, 1.1], [s * .9, 1.1], [s * .9, 1.6]], dark); dot(s * .66, 1.48, .035, '#caa23f'); } });
    if (c.army) { const R = [['#c23b32', '#f2e6c8', '#3a62a8'], ['#e3b93f', '#3d6b3c', '#e3b93f'], ['#3a62a8', '#c23b32', '#3a62a8']]; for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) R[(r + i) % 3].forEach((q, k) => { g.fillStyle = q; g.fillRect(.36 + i * .19 + k * .058, 1.68 + r * .1, .058, .08); }); dot(-.66, 1.78, .08, '#d9ae45'); dot(-.66, 1.78, .04, '#8c2b26'); g.fillStyle = '#3a3f24'; g.fillRect(-1.4, .56, 2.8, .16); g.fillStyle = '#caa23f'; g.fillRect(-.12, .55, .24, .18); }
    else if (!c.coat) line([[.42, 1.62], [.74, 1.68]], dark, .025);
    if (c.pin) dot(.68, 2.06, .045, '#e8eef8'), dot(.68, 2.06, .022, '#c33'); if (c.satin) poly([[.44, 1.62], [.72, 1.68], [.6, 1.84]], '#d8c4a4');
  }
  // Weiche Faltenschatten
  g.setTransform(1, 0, 0, 1, 0, 0); for (const x of [0, 512]) for (const s of [0, 1]) { const G = g.createLinearGradient(x + (s ? 512 : 0), 0, x + (s ? 400 : 112), 0); G.addColorStop(0, 'rgba(0,0,0,.3)'); G.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = G; g.fillRect(x + (s ? 400 : 0), 0, 112, 512); }
  g.fillStyle = '#fff'; g.fillRect(1000, 488, 24, 24); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const WHITE = [1012 / 1024, 12 / 512];

// ---------- Zusammenbau ----------
function assemble(c, leg) {
  const O = { pos: [], nor: [], uv: [], col: [], rgh: [], si: [], sw: [], idx: [] }, H = headShape(c), top = leg + HEAD, S = s => (s > 0 ? 'L' : 'R');
  // bone: Name oder Funktion(x, y, z) → [[Name, Gewicht], …]; Farben: Wert oder Funktion
  const add = (s, bone, color, rough = .62, uvf) => {
    const o = O.pos.length / 3, fc = typeof color === 'function' ? color : (q => () => q)(C(color)); O.pos.push(...s.pos); O.nor.push(...s.nor); s.idx.forEach(i => O.idx.push(i + o));
    for (let i = 0; i < s.pos.length; i += 3) { const p = [s.pos[i], s.pos[i + 1], s.pos[i + 2]], q = fc(...p, s.nor[i + 2]), w = typeof bone === 'function' ? bone(...p) : [[bone, 1]]; O.col.push(q.r, q.g, q.b); O.rgh.push(rough); for (let k = 0; k < 4; k++) { O.si.push(w[k] ? B[w[k][0]] : 0); O.sw.push(w[k] ? w[k][1] : 0); } O.uv.push(...(uvf ? uvf(...p, s.nor[i + 2]) : WHITE)); }
  };
  const onHead = s => { for (let i = 1; i < s.pos.length; i += 3) s.pos[i] += top; return s; }, cloth = c.suit || c.robe;
  const skin = C(c.skin), warm = C('#d9553f'), deep = skin.clone().lerp(C('#6b2f1c'), .35), T = new THREE.Color();

  // Kopf mit Wangenröte und dunkleren Augenhöhlen
  add(onHead(surf((u, v) => H.at(warp(u), v * PI), 84, 60)), 'head', (x, y, z) => { y -= top; T.copy(skin); if (z > 0) { T.lerp(warm, c.blush * .42 * ((bell(x, .56, .26) + bell(x, -.56, .26)) * bell(y, -.24, .22) + .7 * bell(x, 0, .16) * bell(y, -.18, .13))); T.lerp(deep, .3 * (bell(x, .4, .24) + bell(x, -.4, .24)) * bell(y, .06, .2) + .22 * bell(y, -.36, .05) * bell(x, 0, .2) + .3 * bell(y, -.76, .05) * bell(x, 0, .22) + .2 * (bell(x, .36 - y * .12, .045) + bell(x, -.36 + y * .12, .045)) * bell(y, -.42, .13)); } if (y < -1) T.lerp(deep, .25); if (c.hair?.fade) { const k = step(-.5, .38, y) * (1 - step(.12, .5, z)); T.lerp(C(c.hair.c), .9 * k); } return T.clone(); }, .52);
  for (const s of [-1, 1]) { const e = c.ears || 1; add(onHead(ell(s * c.rx * 1.02, -.04, -.1, .1 * e, .26 * e, .17 * e)), 'head', skin.clone().lerp(warm, .12), .55); add(onHead(ell(s * (c.rx * 1.02 + .055 * e), -.02, -.06, .06, .16 * e, .09 * e)), 'head', deep, .6); }

  // Haare: Schale über dem Schädel, deren Dicke am Haaransatz auf null fällt
  if (c.hair) {
    const h = c.hair, col = C(h.c), lo = col.clone().multiplyScalar(.6), hi = col.clone().lerp(C('#fff'), .28), str = (t, y) => sin(t * h.f + y * 5) * .6 + sin(t * h.f * 2.3 + y * 9 + 1) * .4;
    const flat = c.cap || c.hat, shell = (u, v) => { const t = warp(u), p = v * PI * .9, q = cos(t), [x, y, z] = H.at(t, p, true), line = q > 0 ? mix(h.S, h.F, step(.2, .72, q)) : mix(h.S, h.B, step(0, .55, -q)), k = step(line - .05, line + .2, y), up = step(.35, 1.05, y), fr = step(.1, .8, q) * step(h.F - .05, h.F + .3, y), w = h.wild ? h.wild * (sin(t * 5 + y * 4) + sin(t * 9 - y * 3)) * up : 0, th = (h.t + h.top * up + w + .018 * str(t, y)) * k - .07 * (1 - k), l = hypot(x, y, z), side = h.side * mix(-.4, 1, step(-.2, .2, x)) * up; const bx = h.box ? h.box * up : 0; if (flat && y > .5) return [x * .94, .5 + (y - .5) * .5, z * .94]; return [x * (1 + bx * k) + x / l * th * (1 + (y < .5 ? .5 : 0)) + side * .5 * k, y + y / l * th + side * .35 + h.quiff * .42 * fr, z + z / l * th + h.quiff * .8 * fr * (1 - .4 * up)]; };
    add(onHead(surf(shell, 84, 44)), 'head', (x, y, z) => { const t = Math.atan2(x, z), n = str(t, y - top); return T.copy(col).lerp(n > 0 ? hi : lo, abs(n) * .42).clone(); }, .5);
    if (h.quiff > .4) for (const s of [-1, 1]) add(onHead(ell(s * 1.03, .12, .12, .13, .36, .36)), 'head', (x, y, z) => T.copy(col).lerp(lo, .25 + .25 * sin(z * 22)).clone(), .5);
  }
  if (c.beard) {
    const b = c.beard, col = C(b.c), hi = col.clone().lerp(C('#c79a74'), .22), curl = (x, y, z) => sin(x * 17 + sin(y * 9) * 2) * sin(y * 13 + z * 6);
    add(onHead(surf((u, v) => { const t = mix(-1.75, 1.75, u), p = mix(.44, 1, v) * PI, [x, y, z] = H.at(t, p, true), a = abs(t), line = mix(-.34, .08, step(.75, 1.45, a)) - .1 * bell(a, .55, .3), k = step(line + .06, line - .14, y), m = bell(x, 0, .3) * bell(y, -.57, .1), dn = step(-.55, -1.2, y); const th = mix(-.1, mix(b.side + .07, b.side + .1, dn), k) - m * .1 + .03 * curl(x, y, z) * k; const l = hypot(x, y, z); return [x + x / l * th, y + y / l * th - b.len * dn * (1 - .5 * step(.4, 1.5, a)), z + z / l * th + b.len * .32 * dn * max(0, cos(t))]; }, 64, 34)), 'head', (x, y, z) => T.copy(col).lerp(hi, .5 + .5 * curl(x, y - top, z)).clone(), .8);
    for (const s of [-1, 1]) add(onHead(move(ell(0, 0, 0, .24, .075, .09), [s * .2, -.41, H.z(.2, -.41) + .04, 0, s * .35, s * -.28])), 'head', col, .8);
  }

  // Augen, Lider, Brauen
  const EX = .39, EY = .1, ez = H.z(EX, EY) - .1; const [bc, bh, bt] = c.brow;
  if (!c.shades) for (const s of [-1, 1]) {
    const q = S(s); add(onHead(ell(s * EX, EY, ez, .215, .205, .2)), 'eye' + q, '#fbfaf7', .18); add(onHead(ell(s * EX, EY, ez + .115, .108, .108, .1)), 'eye' + q, c.eye, .12); add(onHead(ell(s * EX, EY, ez + .166, .058, .058, .056)), 'eye' + q, '#0b0a0a', .08); add(onHead(ell(s * EX + .035, EY + .04, ez + .213, .018)), 'eye' + q, '#ffffff', .1);
    const lid = (dn, r) => surf((u, v) => { const t = u * 2 * PI, p = v * PI / 2; return [r * sin(p) * sin(t), (dn ? -1 : 1) * r * .97 * cos(p), r * sin(p) * cos(t)]; }, 18, 8);
    add(onHead(move(lid(0, .234), [s * EX, EY, ez])), 'lid' + q, skin.clone().lerp(deep, .3), .55); const low = lid(1, .23); low.idx.reverse(); for (let i = 0; i < low.nor.length; i++) low.nor[i] *= -1; add(onHead(move(low, [s * EX, EY, ez, .62, 0, 0])), 'head', skin.clone().lerp(deep, .22), .55);
  }
  for (const s of [-1, 1]) add(onHead(move(ell(0, 0, 0, .235, bh * 1.25, .06), [s * .41, .43, H.z(.41, .43) + .015, 0, s * .4, s * -(bt + .1)])), 'brow' + S(s), bc, .8);
  if (c.shades || c.specs) {
    const y = EY - .01, zf = H.z(.12, y) + .12;
    for (const s of [-1, 1]) {
      if (c.shades) { add(onHead(move(ell(0, 0, 0, .335, .235, .055, .72, 24, 14), [s * .4, y, zf - .02, 0, s * .22, s * -.06])), 'head', c.shades, .08); if (c.rim) add(onHead(move(torus(.31, .022), new THREE.Matrix4().compose(V(s * .4, y, zf + .015), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * .22, 0)), V(1.07, .76, 1)))), 'head', c.rim, .2); }
      else add(onHead(move(torus(.27, .02), new THREE.Matrix4().compose(V(s * .39, y, zf + .03), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * .18, 0)), V(1.02, .84, 1)))), 'head', c.specs, .2);
      add(onHead(tube([[s * .7, y + .06, zf - .1], [s * c.rx * 1.05, y + .06, .25], [s * c.rx * 1.05, y + .04, -.1]], .026)), 'head', c.rim || c.shades || c.specs, .25);
    }
    add(onHead(tube([[-.13, y + .05, zf + .01], [0, y + .09, zf + .07], [.13, y + .05, zf + .01]], .024, 10)), 'head', c.rim || c.shades || c.specs, .25);
  }
  if (c.coil) { const p = []; for (let i = 0; i <= 60; i++) { const k = i / 60; p.push([1.06 + cos(i * 1.5) * .045 - k * .3, -.05 - k * 1.3, -.02 + sin(i * 1.5) * .045 - k * .12]); } add(onHead(tube(p, .017, 240, 5)), 'head', '#e8e8ea', .4); }

  // Kopfbedeckungen
  if (c.hat) { add(onHead(move(surf((u, v) => { const t = u * 2 * PI, r = mix(.3, 1.72, v), z = r * cos(t); return [r * sin(t) * .98, .1 * (abs(sin(t)) ** 2) * v * v + .045 * (1 - v) - .06 * max(0, cos(t)) * v, z * 1.02]; }, 48, 10), [0, .62, -.02, -.06, 0, 0])), 'head', '#141314', .7); add(onHead(move(torus(1.7, .045), new THREE.Matrix4().makeRotationX(PI / 2 - .06).setPosition(0, .68, -.02))), 'head', '#0c0b0c', .6);
    add(onHead(move(surf((u, v) => { const t = u * 2 * PI, r = mix(1.42, 1.7, v), k = 1; return [r * sin(t) * .98 * k, -.01 + .1 * (abs(sin(t)) ** 2) * v * v - .06 * max(0, cos(t)) * v, r * cos(t) * 1.02]; }, 48, 4), [0, .6, -.02, -.06, 0, 0])), 'head', '#0c0b0c', .7);
    add(onHead(move(loft([[1.02, .02, .02, 0], [1, .5, .6, 0], [.9, .86, .94, 0], [.5, .99, 1.07, 0], [0, 1.06, 1.12, 0]], 0, 40, 20), [0, .62, -.04, -.06, 0, 0])), 'head', (x, y, z) => C(y - top > .7 && y - top < .9 ? '#080808' : '#1b1a1b').lerp(C('#000'), .5 * bell(x, 0, .16) * step(1.4, 1.6, y - top)), .68); }
  if (c.cap) { add(onHead(loft([[1.2, 1.12, 1.15, -.05], [.92, 1.1, 1.14, -.03], [.75, 1.09, 1.13, -.03], [.5, 1.07, 1.11, -.03]], 0, 40, 10)), 'head', (x, y) => C(abs(y - top - .84) < .06 ? '#d6a93c' : '#6d2128'), .5);
    add(onHead(move(loft([[.62, .02, .02, 0], [.6, .9, .9, 0], [.52, 1.36, 1.34, 0], [.4, 1.46, 1.42, 0], [.22, 1.3, 1.27, 0], [0, 1.09, 1.13, 0]], 0, 44, 24), [0, .88, -.04, -.12, 0, 0])), 'head', '#50562f', .75);
    add(onHead(move(surf((u, v) => { const t = mix(-1.15, 1.15, u), r = mix(1.04, 1.62, v); return [r * sin(t) * .98, -.3 * v * v - .05 * v + .1 * abs(sin(t)) * v, r * cos(t)]; }, 26, 8), [0, .52, -.02])), 'head', '#0f1010', .12); add(onHead(move(surf((u, v) => { const t = mix(1.15, -1.15, u), r = mix(1.04, 1.62, v); return [r * sin(t) * .98, -.32 * v * v - .06 * v + .1 * abs(sin(t)) * v, r * cos(t)]; }, 26, 8), [0, .52, -.02])), 'head', '#0f1010', .3);
    add(onHead(tube(Array.from({ length: 9 }, (_, i) => { const t = -1 + i * .25; return [sin(t) * 1.44, .28 + .05 * abs(sin(t)), cos(t) * 1.44 + .02]; }), .035)), 'head', '#d6a93c', .3); add(onHead(ell(0, 1.12, 1.27, .16, .18, .05)), 'head', '#e2b84c', .25); add(onHead(ell(0, 1.12, 1.32, .07, .08, .03)), 'head', '#8c2b26', .3); for (const s of [-1, 1]) add(onHead(move(ell(0, 0, 0, .17, .05, .03), [s * .2, 1.14, 1.25, 0, 0, s * .4])), 'head', '#e2b84c', .25); }
  if (c.scarf) { const w = C('#f7f6f2'), sh = C('#cfccc4'); // Tuch: über den Kopf, seitlich und hinten bis auf den Rücken
    add(onHead(surf((u, v) => { const t = mix(.72, 2 * PI - .72, u), k = v * 1.55, a = abs(PI - t) / (PI - .72); if (k < 1) { const p = k * PI * .54, r = 1.13 + .03 * sin(t * 9) * k; return [r * sin(p) * sin(t) * 1.02, 1.29 * cos(p) + .02, r * sin(p) * cos(t) * 1.02 - .03]; } const d = (k - 1) / .55, f = 1 + .05 * sin(t * 13) * d, r = mix(1.13, 1.32 - .1 * a, d) * f; return [r * sin(t) * mix(1.02, 1.08, d), mix(-.14, -1.5 - .95 * (1 - a), d), r * cos(t) * mix(1, .9, d) - .03 + .05 * d * a]; }, 90, 40)), (x, y) => { const k = step(top - .7, top - 1.9, y); return [['head', 1 - k], ['chest', k]]; }, (x, y, z) => T.copy(w).lerp(sh, .45 + .45 * sin(Math.atan2(x, z) * 13)).clone(), .85);
    add(onHead(surf((u, v) => { const t = mix(-.74, .74, u), p = v * PI * .315; return [1.13 * sin(p) * sin(t) * 1.02, 1.29 * cos(p) + .02, 1.13 * sin(p) * cos(t) * 1.02 - .03]; }, 30, 14)), 'head', w, .85); for (const y of [.74, .87]) add(onHead(move(torus(y < .8 ? 1.0 : .93, .075, PI * 2, 40), new THREE.Matrix4().makeRotationX(PI / 2 - .1).setPosition(0, y, -.05))), 'head', '#131315', .55); }

  // Rumpf mit aufgemalter Kleidung
  const b = c.belly || 0, R = [[2.56, .4, .38, .02], [2.42, .56, .46, .01], [2.24, .93, .56, 0], [1.95, 1.1, .64, .01], [1.4, 1.03, .7 + b * .5, .02 + b * .3], [.7, .97 + b * .5, .69 + b, .03 + b * .6], [0, 1 + b * .5, .7 + b * .6, .02 + b * .3], [-.4, 1.05 + b * .4, .74 + b * .5, 0]].map(([y, ...r]) => [y + leg, ...r]), spine = (x, y) => { y -= leg; const a = step(.05, .65, y), d = step(.8, 1.7, y); return [['hips', 1 - a], ['spine', a * (1 - d)], ['chest', a * d]]; };
  const long = leg === MINI_LEG && (c.robe || c.coat); if (long) R.push([(c.robe ? .28 : .95) - 0, 1.12, .86, 0]);
  { const s = loft(R, 0, 60, 44, .86), px = (x, y, back) => [(clamp(x / 1.4, -.98, .98) * 256 + (back ? 768 : 256)) / 1024, 1 - clamp((416 - (y - leg) * 160) / 512, .004, .996)]; // vorn und hinten getrennt, damit die Zeichnung an der Seite nicht verschmiert
    const half = back => { const map = new Map(), o = { pos: [], nor: [], uv: [], idx: [] }; for (let i = 0; i < s.idx.length; i += 3) { const t = [s.idx[i], s.idx[i + 1], s.idx[i + 2]], z = t.reduce((a, j) => a + s.pos[j * 3 + 2] - rings(R, s.pos[j * 3 + 1])[3], 0); if (z < 0 !== back) continue; for (const j of t) { if (!map.has(j)) { map.set(j, o.pos.length / 3); o.pos.push(...s.pos.slice(j * 3, j * 3 + 3)); o.nor.push(...s.nor.slice(j * 3, j * 3 + 3)); } o.idx.push(map.get(j)); } } return o; };
    for (const back of [false, true]) add(half(back), spine, '#ffffff', .72, (x, y) => px(back ? -x : x, y, back)); }
  add(loft([[2.95, .4, .4, .02], [2.5, .4, .4, .02], [2.3, .44, .42, 0]].map(([y, ...r]) => [y + leg, ...r]), 0, 20, 6), (x, y) => { const k = step(2.4, 2.85, y - leg); return [['chest', 1 - k], ['head', k]]; }, skin.clone().lerp(deep, .3), .6);
  if (!c.open || c.open === .55 || c.open === .75 || c.open === .3) add(loft([[2.72, .46, .45, .03], [2.45, .5, .48, .02]].map(([y, ...r]) => [y + leg, ...r]), 0, 24, 3), 'chest', c.army ? '#c9bf95' : '#fafafa', .7);
  if (c.knit) for (const k of [0, .035]) add(surf((u, v) => { const t = mix(.5, 2 * PI - .5, u), q = k ? 1 - v : v, w = .47 + .05 * q - k; return [w * sin(t), leg + 2.36 + .46 * q - .1 * max(0, cos(t)) * q, w * cos(t) + .02]; }, 34, 6), 'chest', C(c.suit).lerp(C('#fff'), k ? 0 : .04), .8);
  else for (const s of [-1, 1]) add(move(ell(0, 0, 0, .42, .09, .17), [s * .44, 2.42 + leg, -.02, 0, s * .4, s * -.45]), 'chest', c.robe ? c.vest : C(c.satin || c.suit).lerp(C('#fff'), .04), .7); // Jackenkragen im Nacken

  // Arme: Ärmel, Manschette, Hand mit beweglichen Fingern
  const slv = C(c.robe || c.suit), sy = leg + SHOULDER[1], el = sy - ARM[0], wr = el - ARM[1];
  for (const s of [-1, 1]) {
    const q = S(s), x = s * SHOULDER[0], arm = (X, y) => { const a = step(sy + .15, sy - .3, y), f = step(el + .22, el - .22, y); return [['chest', (1 - a) * .6], ['arm' + q, (1 - f) * (a + (1 - a) * .4)], ['fore' + q, f * (a + (1 - a) * .4)]]; };
    add(ell(x, sy - .04, 0, .4, .4, .42), arm, slv, .72); add(loft(c.knit ? [[sy, .4, .42, 0], [sy - .5, .38, .4, 0], [el, .36, .37, 0], [el - .22, .37, .38, 0], [el - .36, .33, .34, 0], [el - .39, .2, .2, 0]] : [[sy, .4, .42, 0], [sy - .5, .37, .39, 0], [el, .335, .345, 0], [el - .5, .32, .33, 0], [wr + .16, .29, .3, 0], [wr + .13, .2, .2, 0]], x, 20, 26), arm, slv, .72);
    if (c.knit) add(loft([[el - .1, .24, .25, 0], [el - .5, .235, .25, 0], [wr + .05, .175, .2, 0]], x, 18, 8), arm, skin, .55), add(ell(x, wr + .03, 0, .178, .16, .205), 'fore' + q, skin, .55);
    else add(loft([[wr + .22, .262, .262, 0], [wr + .06, .255, .255, 0], [wr + .05, .15, .15, 0]], x, 18, 4), 'fore' + q, c.army ? '#4c5230' : '#fbfbfb', .7); if (c.watch === true) add(move(torus(.25, .06), new THREE.Matrix4().makeRotationX(PI / 2).setPosition(x, wr + .02, 0)), 'fore' + q, '#e0b040', .2);
    else if (c.watch && s > 0) { add(loft([[wr + .24, .2, .22, 0], [wr + .1, .195, .215, 0]], x, 20, 2), 'fore' + q, c.watch, .4); add(ell(x + .2, wr + .17, 0, .045, .13, .13), 'fore' + q, c.watch, .2); add(ell(x + .235, wr + .17, 0, .02, .09, .09), 'fore' + q, '#5b6068', .15); }
    if (c.army) { add(move(ell(0, 0, 0, .42, .05, .22), [s * .88, 2.42 + leg - .06, 0, 0, 0, s * -.42]), 'chest', '#3e4426', .7); for (let i = 0; i < 3; i++) add(ell(s * (.72 + i * .15), 2.44 + leg - i * .065, .04, .05), 'chest', '#e2b84c', .25); add(ell(x + s * .385, sy - .42, 0, .03, .19, .16), 'arm' + q, '#8c2b26', .6); add(ell(x + s * .4, sy - .42, 0, .03, .1, .08), 'arm' + q, '#e2b84c', .4); }
    const hc = skin, h = (g, bone) => add(g, bone, hc, .55); h(loft([[wr + .12, .17, .18, 0], [wr - .06, .17, .2, 0]], x, 14, 3), 'hand' + q); h(ell(x, wr - .22, .01, .135, .25, .245, .85), 'hand' + q);
    const fin = (z, L, r, a, t, base = wr - .4) => { h(ell(x, base - L * .28, z, r, L * .36, r, .9, 10, 8), a); h(ell(x, base - L * .74, z, r * .94, L * .34, r * .94, .9, 10, 8), t); };
    fin(.15, .42, .073, 'idx' + q, 'idxt' + q); fin(.03, .45, .074, 'fing' + q, 'tip' + q); fin(-.085, .42, .07, 'fing' + q, 'tip' + q); fin(-.185, .35, .062, 'fing' + q, 'tip' + q); h(move(ell(0, 0, 0, .078, .23, .078), [x - s * .05, wr - .3, .3, -.5, 0, 0]), 'thumb' + q);
  }
  // Beine und Schuhe
  const pants = c.pants ? C(c.pants) : c.robe ? C(c.robe) : c.coat ? C('#131214') : C(c.suit).multiplyScalar(.86), kn = leg * .5, wide = c.robe ? 1.25 : 1;
  for (const s of [-1, 1]) {
    const q = S(s), x = s * .46, w = (X, y) => { const k = step(kn + .25, kn - .25, y), a = step(leg + .1, leg - .35, y); return [['hips', 1 - a], ['leg' + q, a * (1 - k)], ['shin' + q, a * k]]; };
    if (!(long && c.robe)) add(loft([[leg + .1, .5 * wide, .55, 0], [leg - .5, .47 * wide, .52, 0], [kn, .4 * wide, .43, 0], [.3, .34 * wide, .37, 0], [.24, .2, .2, 0]], x, 20, 26), w, pants, .75);
    if (c.army) add(ell(x + s * .4, kn + .1, 0, .03, leg * .42, .05), w, '#8c2b26', .6);
    if (c.robe) { add(ell(x, .16, .22, .23, .13, .42, .8), 'shin' + q, skin, .55); add(ell(x, .06, .22, .27, .06, .48, .7), 'shin' + q, '#2b1a10', .5); add(move(torus(.22, .05, PI), [x, .12, .3]), 'shin' + q, '#2b1a10', .5); } else { add(ell(x, .17, .16, .28, .19, .52, .75), 'shin' + q, c.shoes || '#0f0d0d', c.shoes ? .6 : .14); add(ell(x, .04, .16, .3, .05, .55, .6), 'shin' + q, c.shoes ? '#6b6258' : '#070606', .5); }
  }
  // Knochen: Lage in der Grundhaltung und Elternteil
  const J = { hips: [0, leg, 0], spine: [0, leg + .3, 0, 'hips'], chest: [0, leg + 1.25, 0, 'spine'], head: [0, leg + 2.6, -.05, 'chest'] };
  for (const s of [-1, 1]) { const q = S(s), x = s * SHOULDER[0]; Object.assign(J, { ['eye' + q]: [s * EX, top + EY, ez, 'head'], ['lid' + q]: [s * EX, top + EY, ez, 'head'], ['brow' + q]: [s * .41, top + .43, H.z(.41, .43), 'head'], ['arm' + q]: [x, sy, 0, 'chest'], ['fore' + q]: [x, el, 0, 'arm' + q], ['hand' + q]: [x, wr, 0, 'fore' + q], ['fing' + q]: [x, wr - .38, 0, 'hand' + q], ['tip' + q]: [x, wr - .62, 0, 'fing' + q], ['idx' + q]: [x, wr - .38, .15, 'hand' + q], ['idxt' + q]: [x, wr - .62, .15, 'idx' + q], ['thumb' + q]: [x - s * .02, wr - .14, .19, 'hand' + q], ['leg' + q]: [s * .46, leg - .02, 0, 'hips'], ['shin' + q]: [s * .46, kn, 0, 'leg' + q] }); }
  const geo = new THREE.BufferGeometry(), f = (n, a, k) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', O.pos, 3); f('normal', O.nor, 3); f('uv', O.uv, 2); f('color', O.col, 3); f('rgh', O.rgh, 1); f('skinWeight', O.sw, 4); geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(O.si, 4)); geo.setIndex(O.idx);
  return { geo, J, H };
}
// Ein Material je Figur; die Rauheit steckt in den Eckpunkten
function material(map) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 1 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rgh; varying float vRgh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRgh = rgh;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRgh;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRgh;'); }; m.customProgramCacheKey = () => 'figur'; return m;
}
// Mund: kleine Fläche, deren Lippen sich je nach Lächeln (−1 … 1) und Öffnung (0 … 1) verformen
class Mouth {
  constructor(c, H) {
    this.H = H; this.y = -.57; this.out = c.beard ? c.beard.side + .02 : .012; const lip = C(c.lips), dk = C('#3a1210'), th = C('#f6f3ea'), tg = C('#b34d4a'), rim = lip.clone().lerp(dk, .45); this.rows = [[0, lip], [1, lip], [1, rim], [2, dk], [2, th], [3, th], [3, dk], [4, dk], [4, tg], [5, tg], [5, rim], [6, lip], [7, lip]]; this.n = 17;
    const g = this.geo = new THREE.BufferGeometry(), N = this.n * this.rows.length, idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.rows.flatMap(([, q]) => Array.from({ length: this.n }, () => [q.r, q.g, q.b]).flat()), 3));
    for (let r = 0; r < this.rows.length - 1; r++) for (let i = 0; i < this.n - 1; i++) { const o = r * this.n + i; idx.push(o, o + this.n, o + 1, o + 1, o + this.n, o + this.n + 1); } g.setIndex(idx); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: N }, () => [0, .1, .995]).flat(), 3));
    this.set(c.smile, 0);
  }
  set(sm, op) {
    if (abs(sm - this.sm) < .004 && abs(op - this.op) < .004) return; this.sm = sm; this.op = op; const P = this.geo.attributes.position, W = .33 + .1 * max(0, sm) - .05 * op * (sm < .2 ? 1 : 0); let k = 0;
    for (const [r] of this.rows) for (let i = 0; i < this.n; i++) { const u = i / (this.n - 1) * 2 - 1, e = 1 - u * u, x = u * W, up = this.y + sm * .17 * (u * u - .4) + .05 * op * e, gap = (op * .4 * e ** .75 + .012) * (1 - .1 * abs(u)), lp = .045 * e ** .6, tooth = min(gap * .42, .1), y = [up + lp, up, up - .004, up - .004 - tooth, up - gap * .62, up - gap, up - gap - .003, up - gap - lp * 1.25][r]; P.setXYZ(k++, x, y + HEAD, this.H.z(x, y) + this.out + ([0, 7].includes(r) ? .002 : r > 1 && r < 6 ? .012 : .026)); }
    P.needsUpdate = true;
  }
}

const cache = []; // Geometrie und Zeichnung werden je Figur nur einmal berechnet
const parts = (i, leg) => { const K = cache[i] ??= { map: outfit(FIG[i]) }; return K[leg] ??= assemble(FIG[i], leg); };
export const spec = i => FIG[i];
// Mensch in voller Größe: Gruppe mit Knochen (rig.b.<Name>), Ursprung an den Füßen
export function person(i, leg = LEG) {
  const c = FIG[i], { geo, J, H } = parts(i, leg), b = {}, list = BONES.map(n => { const o = new THREE.Bone(); o.name = n; b[n] = o; return o; }), root = new THREE.Group();
  for (const n of BONES) { const [x, y, z, p] = J[n], q = p ? J[p] : [0, 0, 0]; b[n].position.set(x - q[0], y - q[1], z - q[2]); (p ? b[p] : root).add(b[n]); } for (const n of BONES) b[n].userData.home = b[n].position.clone();
  root.updateMatrixWorld(true); const mat = material(cache[i].map), mesh = new THREE.SkinnedMesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); mesh.bind(new THREE.Skeleton(list), new THREE.Matrix4());
  const mouth = new Mouth(c, H), lips = new THREE.Mesh(mouth.geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, side: THREE.DoubleSide })); lips.frustumCulled = false; lips.position.set(0, -2.6, .05); b.head.add(lips);
  return { root, b, mesh, lips, mouth, c, leg, mats: [mat, lips.material], dispose() { mesh.skeleton.dispose(); mouth.geo.dispose(); mat.dispose(); lips.material.dispose(); } };
}

// ---------- Haltung ----------
// Hand (s: +1 links, −1 rechts) an einen Punkt führen: at = Handgelenk, f = Fingerrichtung, p = Richtung der Handfläche; x zeigt jeweils nach außen.
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), v = Array.from({ length: 9 }, () => V());
export function reach(R, s, at, f, p, pole) {
  const b = R.b, q = s > 0 ? 'L' : 'R', A = b['arm' + q], F = b['fore' + q], HD = b['hand' + q], [S, d, e, E, X, Y, Z] = v, chain = [b.hips, b.spine, b.chest];
  S.copy(A.position); q0.identity(); for (const o of chain.toReversed()) S.applyQuaternion(o.quaternion).add(o.position); for (const o of chain) q0.multiply(o.quaternion);
  d.set(s * at[0], at[1], at[2]).add(b.hips.position).sub(S); const [a, c] = ARM, L = clamp(d.length(), .5, a + c - .02); d.normalize(); e.set(s * pole[0], pole[1], pole[2]); e.addScaledVector(d, -e.dot(d)).normalize(); const k = (a * a - c * c + L * L) / (2 * L), h = Math.sqrt(max(0, a * a - k * k));
  E.copy(d).multiplyScalar(k).addScaledVector(e, h); X.crossVectors(d, e).normalize();
  const turn = (dir, out) => { Y.copy(dir).normalize().negate(); Z.crossVectors(X, Y).normalize(); return out.setFromRotationMatrix(m4.makeBasis(v[7].crossVectors(Y, Z), Y, Z)); };
  turn(E, q1); A.quaternion.copy(q0).invert().multiply(q1); turn(d.multiplyScalar(L).sub(E), q2); F.quaternion.copy(q1).invert().multiply(q2);
  Y.set(-s * f[0], -f[1], -f[2]).normalize(); X.set(-s * s * p[0], -s * p[1], -s * p[2]); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); q1.setFromRotationMatrix(m4.makeBasis(X, Y, Z)); HD.quaternion.copy(q2).invert().multiply(q1);
}
// Finger: curl 0 offen … 1 Faust, idx und thumb getrennt
export function fingers(R, s, curl, idx = curl, thumb = curl) { const q = s > 0 ? 'L' : 'R', b = R.b, z = -s; b['fing' + q].rotation.z = z * curl * 1.35; b['tip' + q].rotation.z = z * curl * 1.75; b['idx' + q].rotation.z = z * idx * 1.35; b['idxt' + q].rotation.z = z * idx * 1.75; b['thumb' + q].rotation.set(thumb * .75, 0, z * thumb * .95); }

// ---------- Miniaturen ----------
const POSES = { // [rechte Hand, linke Hand] mit at, f, p, curl
  thumb: [[[1.2, 1.55, 1.05], [-.35, .1, 1], [-1, 0, -.35], 1, 1, -.5], [[1.75, 1.05, .75], [.7, 0, .7], [0, 1, 0], .3]], open: [[[1.65, 1.25, .8], [.6, .1, .8], [0, 1, 0], .3], [[1.8, 1.2, .75], [.75, .05, .65], [.1, 1, .1], .12]],
  case: [[[1.3, .05, .05], [0, -1, 0], [-1, 0, 0], .35], [[1.32, .1, .08], [0, -1, .05], [-1, 0, 0], .95]], vest: [[[.62, 1.4, 1.02], [-.7, .15, .5], [-.4, 0, -1], .95], [[.62, 1.4, 1.02], [-.7, .15, .5], [-.4, 0, -1], .95]],
  scroll: [[[.95, 1.2, 1], [-.7, .1, .7], [-.6, 0, -.8], 1], [[1.35, 1.3, .95], [-.2, .2, 1], [-1, .1, 0], .8]], paper: [[[1.05, .3, .5], [-.2, -1, .1], [-1, 0, 0], .5], [[1.05, 1.3, 1.1], [-.65, .2, .7], [-.6, .2, -.7], .5]],
  toss: [[[1.8, 1.5, .85], [.55, .45, .7], [-.15, 1, 0], .22], [[1.08, .3, .45], [-.2, -1, .1], [-1, 0, 0], .5]], back: [[[1.12, .45, -.6], [-1, -.3, -.2], [0, 0, -1], .4], [[1.12, .45, -.6], [-1, -.3, -.2], [0, 0, -1], .4]],
  fist: [[[.95, 1.3, 1.15], [-.6, .25, .75], [-.75, 0, -.6], .85], [[1.42, .12, .15], [.05, -1, .1], [-1, 0, 0], .35]], calm: [[[1.4, .1, .12], [.08, -1, .12], [-1, 0, .1], .3], [[1.4, .1, .12], [.08, -1, .12], [-1, 0, .1], .3]],
};
const die = (s, x, y, z, r) => { const t = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#16171b'; for (const [a, b] of [[16, 16], [48, 48], [32, 32], [16, 48], [48, 16]]) { g.beginPath(); g.arc(a, b, 6, 0, 7); g.fill(); } const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; return q; })(), m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ map: t, roughness: .3 })); m.position.set(x, y, z); m.rotation.set(r, r * 2, r * .5); return m; };
const minis = [];
function mini(i) {
  if (minis[i]) return minis[i]; const c = FIG[i], R = person(i, MINI_LEG), [r, l] = POSES[c.mini], g = new THREE.Group();
  for (const [s, [at, f, p, curl, idx, th]] of [[-1, r], [1, l]]) { reach(R, s, at, f, p, [.5, -.5, -.6]); fingers(R, s, curl, idx, th); } R.b.lidL.rotation.x = R.b.lidR.rotation.x = -.95 + (c.lid || 0); R.mouth.set(c.smile, c.open === true ? 0 : c.open || 0);
  R.root.updateMatrixWorld(true); R.mesh.skeleton.update(); const src = R.mesh.geometry, P = src.attributes.position, geo = new THREE.BufferGeometry(), out = new Float32Array(P.count * 3), t = V(); for (let k = 0; k < P.count; k++) { t.fromBufferAttribute(P, k); R.mesh.applyBoneTransform(k, t); t.toArray(out, k * 3); }
  geo.setAttribute('position', new THREE.BufferAttribute(out, 3)); for (const n of ['uv', 'color', 'rgh']) geo.setAttribute(n, src.attributes[n]); geo.setIndex(src.index);
  { const N = src.attributes.normal, o = new Float32Array(P.count * 3), M = new THREE.Matrix4(), S = R.mesh.skeleton, si = src.attributes.skinIndex, sw = src.attributes.skinWeight, a = V(); for (let k = 0; k < P.count; k++) { t.set(0, 0, 0); for (let j = 0; j < 4; j++) { const w = sw.getComponent(k, j); if (w) t.addScaledVector(a.fromBufferAttribute(N, k).transformDirection(M.fromArray(S.boneMatrices, si.getComponent(k, j) * 16)), w); } t.normalize().toArray(o, k * 3); } geo.setAttribute('normal', new THREE.BufferAttribute(o, 3)); }
  const body = new THREE.Mesh(geo, R.mats[0]), lg = R.mouth.geo.clone(); lg.applyMatrix4(R.lips.matrixWorld); g.add(body, new THREE.Mesh(lg, R.mats[1]));
  const put = (geo, color, x, y, z, o = {}, rot = [0, 0, 0]) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .45, ...o })); m.position.set(x, y, z); m.rotation.set(...rot); g.add(m); return m; }, H = s => R.b[s > 0 ? 'fingL' : 'fingR'].getWorldPosition(V());
  if (c.mini === 'thumb') { const h = H(1); g.add(die(.34, h.x + .02, h.y + .28, h.z + .02, .5), die(.34, h.x + .3, h.y + .24, h.z + .12, 1.1)); } if (c.mini === 'open') { const h = H(-1); g.add(die(.38, h.x, h.y + .28, h.z, .6)); }
  if (c.mini === 'toss') { const h = H(-1); g.add(die(.36, h.x, h.y + .75, h.z, .7), die(.36, h.x + .3, h.y + 1.25, h.z, 1.4)); }
  if (c.mini === 'case') { const h = H(1); put(new THREE.BoxGeometry(.42, .92, 1.3), '#17181b', h.x, h.y - .68, h.z, { roughness: .35 }); put(new THREE.TorusGeometry(.2, .045, 8, 16, PI), '#0c0d0f', h.x, h.y - .22, h.z, {}, [0, PI / 2, 0]); for (const z of [-.35, .35]) put(new THREE.BoxGeometry(.46, .1, .12), '#b9bcc2', h.x, h.y - .4, h.z + z, { metalness: .9 }); }
  if (c.mini === 'scroll') { const h = H(1); put(new THREE.CylinderGeometry(.17, .17, 1.5, 20), '#efe0bb', h.x - .05, h.y + .25, h.z - .02, { roughness: .8 }, [.1, 0, -.22]); for (const y of [-.5, 1]) put(new THREE.CylinderGeometry(.19, .19, .1, 20), '#b98b4a', h.x - .05 + y * .2, h.y + y * .98 + .01, h.z - .02 + y * .08, {}, [.1, 0, -.22]); }
  if (c.mini === 'paper') { const h = H(1); put(new THREE.BoxGeometry(1.05, 1.35, .03), '#fbfbf9', h.x - .25, h.y + .35, h.z + .06, { roughness: .9 }, [-.35, -.25, .12]); for (let k = 0; k < 6; k++) put(new THREE.BoxGeometry(.7, .03, .005), '#9aa0a8', h.x - .25, h.y + .75 - k * .15, h.z - .07 + k * .055 + .02, {}, [-.35, -.25, .12]); }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.58, .22, 56), new THREE.MeshStandardMaterial({ color: '#f1f3f5', roughness: .22 })); base.position.y = -.1; g.add(base); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.position.y = .21; return minis[i] = g;
}
export const MINI = .2; // Miniatur-Maßstab: gut 1,5 Einheiten hoch
export function tokenMesh(i) { const g = new THREE.Group(), t = mini(i).clone(); t.position.y *= MINI; t.scale.setScalar(MINI); g.add(t); return g; }

// Fertige Porträts (aus denselben Modellen gerendert): Kopf für runde Anzeigen, Ganzkörper für die Auswahl
export const portrait = (i, full) => `img/${FIG[i].name}${full ? '-full' : ''}.webp`;
