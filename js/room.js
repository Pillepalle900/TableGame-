// Penthouse hoch über Tel Aviv: weißer Hochglanztisch mit schwarzen Ledersesseln, bodentiefe Panoramafenster auf drei Seiten, ringsum die Skyline.
import * as THREE from 'three';
import { canvas, texture, stoneCanvas, FONT } from './textures.js';
import { buildDiorama } from './diorama.js';

export const LIFT = { x: 40, w: 17, h: 36.5, z: 52 }; // Fahrstuhl in der Rückwand: Türmitte, Öffnung, Wandebene
export const TABLE_Y = -.12, FLOOR = -15, TABLE = 45; // Höhe der Tischplatte und des Bodens, Kantenlänge des Tischs
// Teile [Geometrie, x, y, z, rx, ry, rz] zu einem Netz verbinden, damit Möbel nur wenige Zeichenaufrufe kosten
function merge(list) {
  const out = { position: [], normal: [], uv: [] }, m = new THREE.Matrix4(), e = new THREE.Euler();
  for (const [g, x = 0, y = 0, z = 0, a = 0, b = 0, c = 0] of list) { const k = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m.makeRotationFromEuler(e.set(a, b, c)).setPosition(x, y, z)); for (const n in out) for (const v of k.attributes[n].array) out[n].push(v); }
  const G = new THREE.BufferGeometry(); for (const n in out) G.setAttribute(n, new THREE.Float32BufferAttribute(out[n], n === 'uv' ? 2 : 3)); return G;
}
// Konferenzsessel: gestepptes schwarzes Leder, Chromrahmen, Drehkreuz auf Rollen. Vorn ist +z, Ursprung am Boden unter dem Sitz.
let seatKit; export function buildChair() {
  seatKit ??= (() => {
    const L = [], M = [], roll = (w, r) => new THREE.CapsuleGeometry(r, w, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, .62), rod = (a, b, r = .16) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), 10); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return [g, p.x + (b[0] - a[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; };
    for (let i = 0; i < 6; i++) L.push([roll(5.6, .62).rotateX(Math.PI / 2), 0, 8.75 - .02 * i, -2.6 + i * 1.08]); // Sitzfläche
    for (let i = 0; i < 10; i++) { const t = i / 9; L.push([roll(5.6 - t * .5, .66), 0, 9.6 + i * 1.12, -3.35 - t * 1.15 - .5 * Math.sin(t * Math.PI), -.12]); } // Rückenlehne
    for (const s of [-1, 1]) { M.push(rod([s * 3.35, 8.6, 3], [s * 3.35, 8.6, -3.1]), rod([s * 3.35, 8.6, -3.1], [s * 3.25, 14.5, -4.35]), rod([s * 3.25, 14.5, -4.35], [s * 3.05, 20.2, -4.55]), rod([s * 3.6, 8.6, 1.6], [s * 3.75, 11.3, 1.4]), rod([s * 3.6, 8.6, -2.4], [s * 3.75, 11.3, -2.6])); L.push([new THREE.CapsuleGeometry(.36, 4.4, 4, 10).rotateX(Math.PI / 2), s * 3.75, 11.45, -.6]); }
    M.push(rod([-3.05, 20.2, -4.55], [3.05, 20.2, -4.55]), [new THREE.CylinderGeometry(.42, .42, 7, 16), 0, 4.8, 0], [new THREE.CylinderGeometry(.75, .75, 1.6, 16), 0, 7.6, 0]);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4 + .3, x = Math.sin(a), z = Math.cos(a); M.push(rod([0, 1.7, 0], [x * 3.7, 1, z * 3.7], .3)); L.push([new THREE.SphereGeometry(.55, 12, 8), x * 3.7, .55, z * 3.7]); }
    return [[merge(L), new THREE.MeshStandardMaterial({ color: '#17181b', roughness: .42 })], [merge(M), new THREE.MeshStandardMaterial({ color: '#c9ced3', metalness: 1, roughness: .18 })]];
  })();
  const g = new THREE.Group(); for (const [geo, m] of seatKit) { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); } return g;
}
// Fahrstuhl zum Penthouse: gebürsteter Stahl, zwei Türflügel, Kabine mit Holz und Handlauf, Anzeige über der Tür
function buildLift({ add, box, plane, mat, F, W, oak, aniso, host }) {
  const { x: X, w, h } = LIFT, steel = texture(canvas(256, 512, (g, a, b) => { const s = g.createLinearGradient(0, 0, a, 0); s.addColorStop(0, '#aeb5bc'); s.addColorStop(.35, '#d9dee2'); s.addColorStop(.6, '#bfc6cc'); s.addColorStop(1, '#a3abb3'); g.fillStyle = s; g.fillRect(0, 0, a, b); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '60,70,80'},.07)`; g.fillRect(0, Math.random() * b, a, 1); } }), aniso);
  const metal = mat('#ffffff', { map: steel, roughness: .34, metalness: .45, emissive: '#8b939b', emissiveIntensity: .22 }), trim = mat('#3a3f45', { metalness: .7, roughness: .35 }), inner = mat('#b7bcc1', { side: THREE.BackSide, roughness: .35, metalness: .35, emissive: '#cfc6b8', emissiveIntensity: .34 }), lamp = new THREE.MeshBasicMaterial({ color: '#fff4dc' });
  const cab = new THREE.Group(); cab.position.set(X, F, W); cab.visible = false; host.add(cab);
  add(new THREE.BoxGeometry(22, 40, 25), inner, 0, 19.96, 12.9, cab); const wood = (W2, x, z, r) => { const o = add(new THREE.PlaneGeometry(W2, 15), oak, x, 8, z, cab); o.rotation.y = r; }; wood(21.6, 0, 25.2, Math.PI); wood(24, -10.8, 12.8, Math.PI / 2); wood(24, 10.8, 12.8, -Math.PI / 2);
  add(new THREE.PlaneGeometry(21.8, 24.6).rotateX(-Math.PI / 2), mat('#4a4f56', { roughness: .4 }), 0, .06, 12.8, cab); add(new THREE.PlaneGeometry(15, 17).rotateX(Math.PI / 2), lamp, 0, 39.8, 12.8, cab); for (const [L, x, z, r] of [[20, 0, 24.4, 0], [23, -10.2, 12.8, 1], [23, 10.2, 12.8, 1]]) { const o = add(new THREE.CylinderGeometry(.3, .3, L, 12), trim, x, 16.6, z, cab); if (r) o.rotation.x = Math.PI / 2; else o.rotation.z = Math.PI / 2; }
  const leaf = [-1, 1].map(s => { const o = plane(w / 2 + .04, h, X + s * w / 4, F + h / 2, W + .5, Math.PI, metal); o.userData = { s }; const seam = add(new THREE.PlaneGeometry(.12, h), trim, s * (w / 4 - .02), 0, .02, o); seam.position.x = s * w / 4; return o; });
  for (const s of [-1, 1]) box(1.1, h + 1.1, 1.2, trim, X + s * (w / 2 + .5), F + h / 2 + .5, W - .2); box(w + 2.1, 1.1, 1.2, trim, X, F + h + .55, W - .2);
  const face = canvas(256, 96, () => {}), shown = texture(face), sign = new THREE.MeshBasicMaterial({ map: shown, toneMapped: false }), text = t => { const g = face.getContext('2d'); g.fillStyle = '#0c1117'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#ffb347'; g.font = `600 62px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 52); shown.needsUpdate = true; }; plane(7, 2.6, X, F + h + 3.2, W - .32, Math.PI, sign); box(7.6, 3.2, .3, trim, X, F + h + 3.2, W - .12);
  box(1.7, 3.6, .3, trim, X - w / 2 - 2.6, F + 17, W - .15); const knob = plane(.8, .8, X - w / 2 - 2.6, F + 17.6, W - .34, Math.PI, new THREE.MeshBasicMaterial({ color: '#ffb347' })); knob.geometry = new THREE.CircleGeometry(.42, 20);
  text('PH');
  return { text, power(k) { lamp.color.set('#fff4dc').multiplyScalar(.05 + .95 * k); sign.color.setScalar(.1 + .9 * k); }, set(k) { cab.visible = k > .001; leaf.forEach(o => { o.position.x = X + o.userData.s * (w / 4 + k * (w / 2 - .3)); }); } };
}
export function buildRoom(aniso, mirror) {
  const root = new THREE.Group(), mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
  const add = (geo, m, x, y, z, p = root) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; }, box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const q = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711), C = new THREE.Color(), m4 = new THREE.Matrix4();
  const F = FLOOR, W = 52, H = 44; // Bodenhöhe, halbe Raumbreite, Raumhöhe
  const rounded = (w, d, r) => { const s = new THREE.Shape(), a = w / 2, b = d / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };

  // ---------- Konferenztisch: weißer Klavierlack auf massivem Mittelfuß ----------
  const lacquer = mat('#f4f6f8', { roughness: .16 }), T = TABLE, white = mat('#f6f7f8', { roughness: .32 });
  const top = add(new THREE.ShapeGeometry(rounded(T, T, 7.5), 24).rotateX(-Math.PI / 2), mirror.apply(mat('#eef1f4', { roughness: .22 })), 0, TABLE_Y, 0); top.receiveShadow = true;
  const slab = add(new THREE.ExtrudeGeometry(rounded(T, T, 7.5), { depth: .9, bevelEnabled: true, bevelSize: .16, bevelThickness: .16, bevelSegments: 4, curveSegments: 24 }).rotateX(Math.PI / 2), lacquer, 0, TABLE_Y - .17, 0);
  { const f = new THREE.ExtrudeGeometry(rounded(21, 21, 6), { depth: -F - 1.4, bevelEnabled: false, curveSegments: 16 }).rotateX(Math.PI / 2), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - .16 * Math.abs(p.getY(i)) / 13.6; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } f.computeVertexNormals(); add(f, lacquer, 0, TABLE_Y - 1.3, 0); }

  // ---------- Raum ----------
  const floor = texture(stoneCanvas(), aniso); floor.wrapS = floor.wrapT = THREE.RepeatWrapping; floor.repeat.set(4, 4);
  add(new THREE.PlaneGeometry(W * 2, W * 2).rotateX(-Math.PI / 2), mat('#8b929b', { map: floor, roughness: .16, metalness: .12 }), 0, F, 0);
  const blob = texture(canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(20,28,38,.6)'); r.addColorStop(.55, 'rgba(20,28,38,.4)'); r.addColorStop(1, 'rgba(20,28,38,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })), shade = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false });
  add(new THREE.PlaneGeometry(74, 74).rotateX(-Math.PI / 2), shade, 0, F + .06, 0);
  // Decke und Rückwand sind nur von innen sichtbar, damit die Kamera auch von außen freie Sicht hat
  const plane = (w, h, x, y, z, ry, m) => { const o = add(new THREE.PlaneGeometry(w, h), m, x, y, z); o.rotation.y = ry; return o; };
  const lit = new THREE.MeshBasicMaterial({ color: '#fff8ea' });
  add(new THREE.PlaneGeometry(W * 2, W * 2).rotateX(Math.PI / 2), mat('#f3f4f5', { emissive: '#dfe6ee', emissiveIntensity: .35 }), 0, F + H, 0);
  for (const s of [-1, 1]) { add(new THREE.PlaneGeometry(62, .9).rotateX(Math.PI / 2), lit, 0, F + H - .1, s * 30); add(new THREE.PlaneGeometry(.9, 62).rotateX(Math.PI / 2), lit, s * 30, F + H - .1, 0); }
  const panel = mat('#e9ebec', { roughness: .5, emissive: '#e9ebec', emissiveIntensity: .42 }), oak = mat('#c9b090', { roughness: .6, emissive: '#c9b090', emissiveIntensity: .3 });
  { const s = new THREE.Shape([[-W, 0], [W, 0], [W, H], [-W, H]].map(a => new THREE.Vector2(...a))), o = LIFT.w / 2, X = -LIFT.x; s.holes.push(new THREE.Path([[X - o, 0], [X + o, 0], [X + o, LIFT.h], [X - o, LIFT.h]].map(a => new THREE.Vector2(...a)))); add(new THREE.ShapeGeometry(s), panel, 0, F, W).rotation.y = Math.PI; }
  const lift = buildLift({ add, box, plane, mat, F, W, oak, aniso, host: root });
  for (let i = 0; i < 31; i++) plane(.9, H, -W + 3 + i * 1.5, F + H / 2, W - .3, Math.PI, oak);
  // Großes Bild der Strandpromenade an der Rückwand
  const pic = texture(canvas(1024, 512, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#7fb6de'); s.addColorStop(.6, '#e6f1f6'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#2f9db2'; g.fillRect(0, 316, w, 90); for (let x = 420; x < w; x += 36) { const t = 60 + q() * 190; g.fillStyle = ['#8fa3b4', '#b4c2cc', '#74899b'][Math.floor(q() * 3)]; g.fillRect(x, 330 - t, 33, t); g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < t / 18; i++) g.fillRect(x + 4 + q() * 20, 336 - t + i * 17, 5, 6); } g.fillStyle = '#efdcb2'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 440); g.quadraticCurveTo(400, 380, w, 326); g.lineTo(w, h); g.fill(); }), aniso);
  const art = new THREE.MeshBasicMaterial({ map: pic }); plane(29, 15, 12.5, F + 21, W - .3, Math.PI, white); plane(28, 14, 12.5, F + 21, W - .4, Math.PI, art);
  box(30, 5, 7, white, 12, F + 4.5, W - 5); box(30, .4, 7.4, oak, 12, F + 7.2, W - 5);

  // ---------- Bodentiefe Fenster: dunkle Profile, kaum sichtbares Glas ----------
  const frame = mat('#2b2e33', { metalness: .5, roughness: .4 }), glass = new THREE.MeshStandardMaterial({ color: '#dff0fa', transparent: true, opacity: .07, roughness: .04, metalness: .3, depthWrite: false });
  for (const [x, z, r] of [[0, -W, 0], [-W, 0, Math.PI / 2], [W, 0, -Math.PI / 2]]) {
    const S = new THREE.Group(); S.position.set(x, F, z); S.rotation.y = r; root.add(S);
    box(W * 2, .35, .8, frame, 0, .17, 0, S); box(W * 2, .6, .8, frame, 0, H - .3, 0, S); for (let i = 0; i <= 6; i++) box(i % 6 ? .32 : .9, H, .7, frame, -W + i * W / 3, H / 2, 0, S);
    add(new THREE.PlaneGeometry(W * 2, H), glass, 0, H / 2, 0, S).renderOrder = 2;
  }

  // ---------- Spielzubehör auf den Tischecken ----------
  const lathe = p => new THREE.LatheGeometry(p.map(a => new THREE.Vector2(...a)), 20), pawn = lathe([[0, 0], [.5, 0], [.5, .14], [.36, .24], [.2, .5], [.16, .95], [.3, 1.05], [.16, 1.12], [.27, 1.3], [.28, 1.45], [.18, 1.62], [0, 1.68]]), rook = lathe([[0, 0], [.52, 0], [.52, .16], [.34, .28], [.26, .9], [.42, 1.05], [.42, 1.4], [.3, 1.4], [.3, 1.25], [0, 1.25]]), coin = new THREE.CylinderGeometry(.62, .62, .15, 24), Y = TABLE_Y;
  const props = [['#2b62c4', [[pawn, 16.6, Y, -17.3], [rook, 17.9, Y, -15.7]]], ['#c22531', [[pawn, -16.4, Y, 17.2], [rook, -17.8, Y, 16]]], ['#2e8b45', [[rook, 17.2, Y, 16.2], [pawn, 18.4, Y, 17]]], ['#6b3fb0', [[rook, -17.4, Y, -16], [pawn, -16.2, Y, -17.4], [rook, -18.6, Y, -14.6]]], ['#e2b13c', Array.from({ length: 16 }, (_, i) => [coin, i < 10 ? 15.4 : 16.7, Y + .08 + (i < 10 ? i : i - 10) * .16, i < 10 ? 18.2 : 18.6])], ['#c3c8ce', Array.from({ length: 9 }, (_, i) => [coin, -15, Y + .08 + i * .16, -18.4])]];
  for (const [c, l] of props) { const o = add(merge(l), mat(c, c === '#e2b13c' || c === '#c3c8ce' ? { metalness: .9, roughness: .25 } : { roughness: .22 }), 0, 0, 0); o.castShadow = o.receiveShadow = true; }
  const dice = [], cube = new THREE.BoxGeometry(.95, .95, .95), pips = texture(canvas(64, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#20242a'; for (const [x, y] of [[16, 16], [48, 16], [32, 32], [16, 48], [48, 48]]) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } }));
  [['#19a0b4', -18.8, 14.4, .4], ['#e04848', 14.6, -18.6, 1.1], ['#8a5ad6', 18.9, 14.3, .7], ['#e9c23a', -14.4, 18.8, .2]].forEach(([c, x, z, a]) => { const o = add(cube, mat(c, { map: pips, roughness: .25 }), x, Y + .475, z); o.rotation.y = a; o.castShadow = true; dice.push(o); });
  // Neben jedem Platz: Glas mit Eis und Espresso, an zwei Seiten eine Schale Nüsse. Sie klirren, wenn der Tisch wackelt
  const loose = [], wares = { glass: [], cup: [], bowl: [] }; { const wall = new THREE.MeshStandardMaterial({ color: '#e9f4fa', transparent: true, opacity: .3, roughness: .05, metalness: .1, side: THREE.DoubleSide, depthWrite: false }), tea = mat('#b8641a', { transparent: true, opacity: .8, roughness: .1 }), cup = lathe([[0, .06], [.62, .06], [.7, 1.75], [.74, 1.75], [.66, 0], [0, 0]]), fill = new THREE.CylinderGeometry(.65, .6, .95, 20);
    const china = mat('#fbfbf9', { roughness: .22, side: THREE.DoubleSide }), ice = mat('#eef8ff', { transparent: true, opacity: .62, roughness: .08 }), brew = mat('#2a160c', { roughness: .25 }), nut = mat('#c08a4e', { roughness: .6 }), iceGeo = merge([[new THREE.BoxGeometry(.42, .42, .42), .17, 1.02, .1, .3, .5, .2], [new THREE.BoxGeometry(.4, .4, .4), -.2, 1.06, -.12, .1, 1.1, .5]]);
    const cupGeo = lathe([[0, .12], [.34, .12], [.52, .5], [.55, .95], [.49, .95], [.44, .5], [.3, .2], [0, .2]]), ear = new THREE.TorusGeometry(.2, .055, 8, 16), dish = lathe([[0, .02], [.55, .02], [.95, .14], [.93, .18], [.5, .08], [0, .08]]), bowlGeo = lathe([[0, .04], [.5, .04], [1.05, .62], [1.02, .68], [.45, .14], [0, .14]]), nuts = merge(Array.from({ length: 16 }, (_, i) => [new THREE.SphereGeometry(.17, 8, 6).scale(1, .75, 1.35), Math.cos(i * 2.4) * (.1 + i * .045), .38 + (i % 3) * .06, Math.sin(i * 2.4) * (.1 + i * .045), 0, i, 0]));
    const put = (k, a, x, r, parts, size = 1) => { const g = new THREE.Group(); for (const [geo, m, X = 0, y = 0] of parts) { const o = new THREE.Mesh(geo, m); o.position.set(X, y, 0); o.castShadow = !m.transparent; if (m === wall) o.renderOrder = 1; g.add(o); } g.position.set(x * Math.cos(a) + r * Math.sin(a), Y, r * Math.cos(a) - x * Math.sin(a)); g.rotation.y = a; g.scale.setScalar(size); root.add(g); if (k) { wares[k].push(g); loose.push(g); } return g; };
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; put('glass', a, -10.2, 19.4, [[fill, tea, 0, .56], [iceGeo, ice], [cup, wall]]); put(null, a, 9.6, 20.9, [[dish, china]], 1.3); put('cup', a, 9.6, 20.9, [[cupGeo, china], [ear, china, .66, .55], [new THREE.CircleGeometry(.5, 20).rotateX(-Math.PI / 2), brew, 0, .82]], 1.3); if (i % 2 === 0) put('bowl', a, -10.4, 16.2, [[bowlGeo, china], [nuts, nut]]); } }
  // LED-Streifen unter der Tischkante, im Alltag kaum zu sehen
  const led = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), spill = new THREE.MeshBasicMaterial({ color: '#1fc4c0', map: texture(canvas(256, 256, g => { const r = g.createRadialGradient(128, 128, 30, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.25)'); r.addColorStop(.6, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); })), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  { const P = rounded(T + .5, T + .5, 7.7).getSpacedPoints(120).slice(0, -1).map(p => new THREE.Vector3(p.x, 0, p.y)), G = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true), 240, .17, 6, true), p = G.attributes.position, c = []; for (let i = 0; i < p.count; i++) { C.set('#19e08a').lerp(new THREE.Color('#2a7bff'), .5 + .5 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 2)); c.push(C.r, C.g, C.b); } G.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); add(G, led, 0, Y - 1.5, 0); }
  add(new THREE.PlaneGeometry(82, 82).rotateX(-Math.PI / 2), spill, 0, F + .1, 0).visible = false; const spillAt = root.children.at(-1);
  // Einzelner Streifen, der kurz flackern kann: heller Balken unter einer Tischkante mit Schein darunter
  const zap = new THREE.Group(), zapM = new THREE.MeshBasicMaterial({ color: '#5ff7e4', toneMapped: false }); zap.add(new THREE.Mesh(new THREE.BoxGeometry(T - 14, .34, .34), zapM), new THREE.Mesh(new THREE.PlaneGeometry(T - 8, 13), new THREE.MeshBasicMaterial({ color: '#35e8d2', transparent: true, opacity: .65, depthWrite: false, side: THREE.DoubleSide }))); zap.children[1].material.map = texture(canvas(128, 64, g => { const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.3, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 64); const q = g.createLinearGradient(0, 0, 128, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.25, '#000'); q.addColorStop(.75, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = q; g.fillRect(0, 0, 128, 64); })); zap.children[1].position.set(0, -4, -.4); { const up = new THREE.Mesh(new THREE.PlaneGeometry(T - 12, 7), zap.children[1].material); up.position.set(0, 1.9, .5); zap.add(up); } zap.visible = false; root.add(zap);
  // Große Pflanzen in weißen Kübeln in den Ecken
  const leafM = mat('#4d7a3f', { side: THREE.DoubleSide }), leafG = new THREE.PlaneGeometry(1.3, 10, 2, 8); { const p = leafG.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 5) / 10; p.setXYZ(i, p.getX(i) * Math.sin(Math.PI * (.08 + t * .9)), t * 7.5 - t * t * 3.6, t * t * 7); } leafG.computeVertexNormals(); }
  for (const [x, z] of [[-W + 8, -W + 8], [W - 8, -W + 8], [-W + 7, W - 26]]) { add(new THREE.CylinderGeometry(3.2, 2.4, 7, 32), white, x, F + 3.5, z); for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(.22, .3, 9, 6), mat('#7b6a4c'), x + Math.cos(i * 1.7) * .8, F + 11, z + Math.sin(i * 1.7) * .8); for (let i = 0; i < 22; i++) { const l = add(leafG, leafM, x, F + 12 + (i % 4) * 1.6, z); l.rotation.order = 'YXZ'; l.rotation.y = i * 2.4; } }

  // ---------- Ausblick ----------
  const G = -71, city = buildDiorama(); city.scale.setScalar(17); city.position.set(0, G + 1, -W - 92); root.add(city);
  const flat = (w, d, m, x, y, z) => add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, x, y, z);
  flat(1200, 1400, mat('#b9b6ab', { roughness: 1 }), 565, G, 0); flat(900, 1400, mat('#3a9db3', { roughness: .3 }), -483, G + .1, 0); flat(14, 1400, mat('#ead9b0', { roughness: 1 }), -36, G + .2, 0);
  // Himmel mit Sonnenschein und Schleierwolken
  const sky = new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, side: THREE.BackSide, depthWrite: false, map: texture(canvas(2048, 1024, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h * .5); s.addColorStop(0, '#3f86cc'); s.addColorStop(.6, '#6fb0e6'); s.addColorStop(.85, '#a8d2f0'); s.addColorStop(1, '#cfe0ec'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.filter = 'blur(14px)'; for (let i = 0; i < 90; i++) { const x = q() * w, y = h * (.24 + q() * .24), l = 40 + q() * 170; g.fillStyle = `rgba(255,255,255,${.2 + q() * .4})`; for (const o of [-w, 0, w]) { g.beginPath(); g.ellipse(x + o, y, l, 5 + q() * 13, 0, 0, 7); g.fill(); } } g.filter = 'none';
  })) }); const dome = add(new THREE.SphereGeometry(780, 48, 24), sky, 0, 0, 0); dome.renderOrder = -1;
  // Hochhäuser rundum: drei Fassaden, nach Westen bleibt das Meer frei
  const facade = (base, glassC, night) => { const cv = lights => canvas(128, 256, g => { g.fillStyle = lights ? '#000' : base; g.fillRect(0, 0, 128, 256); for (let y = 0; y < 24; y++) for (let x = 0; x < 8; x++) { const on = q() < night; if (lights && !on) continue; g.fillStyle = lights ? (q() < .5 ? '#ffd79a' : '#fff0cf') : glassC[Math.floor(q() * glassC.length)]; g.fillRect(x * 16 + 2, y * 10.66 + 2, 12, 7); } }); return mat('#fff', { map: texture(cv(false), 4), emissiveMap: texture(cv(true), 4), emissive: '#fff', emissiveIntensity: .35, roughness: .35, metalness: .2 }); };
  const faces = [facade('#dfe5ea', ['#7f9db6', '#93afc5', '#6c8ba6'], .1), facade('#6f8ba3', ['#a7c5da', '#8fb2cc', '#bcd6e6'], .1), facade('#e8e0d2', ['#8a99a4', '#a2b0b9'], .08)], roof = mat('#a9aeb1'), towers = [[], [], []];
  for (let i = 0; i < 1000; i++) {
    let x, z; do { x = -22 + q() * 520; z = -430 + q() * 860; } while ((Math.abs(x) < 80 && z < -W && z > -W - 176) || (Math.abs(x) < W + 26 && Math.abs(z) < W + 26));
    const d = Math.hypot(x, z), tall = q() ** 3.4, h = 10 + tall * (d > 130 ? 118 : 62), w = 9 + q() * 9; towers[Math.floor(q() * 3)].push([x, z, w, h, w * (.7 + q() * .5)]);
  }
  // Prachtstraße nach Osten: Auf ihrer Achse bleibt der Blick bis zum Horizont frei
  const houses = [], AVE = 47; towers.forEach((L, k) => { L.splice(0, L.length, ...L.filter(([x, z, w, , d]) => x < 70 || Math.abs(z - AVE) > 7 + d / 2)); const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [faces[k], faces[k], roof, roof, faces[k], faces[k]], L.length); L.forEach(([x, z, w, h, d], i) => { I.setMatrixAt(i, m4.makeScale(w, h, d).setPosition(x, G + h / 2, z)); houses.push({ x, z, w, h, d }); I.setColorAt(i, C.setHSL(.57, .1, .8 + q() * .2)); }); I.frustumCulled = false; root.add(I); });

  // k: 0 = Tageslicht, 1 = Abendstimmung am Schabbat
  flat(420, 11, mat('#54595e', { roughness: 1 }), 285, G + .3, AVE); flat(5, 1000, mat('#54595e', { roughness: 1 }), -50, G + .3, 0);
  for (const [x, z, w, h, d] of city.userData.boxes) houses.push({ x: x * 17, z: z * 17 - W - 92, w: w * 17, h: h * 17 + 1, d: d * 17 });
  const day = new THREE.Color('#fff'), eve = new THREE.Color('#c98468');
  let dusk = 0, power = 1; const clear = glass.color.clone(), shut = new THREE.Color('#020306');
  // power: 1 = normal, 0 = Stromausfall. Die Fenster sind schaltbares Glas und werden ohne Strom dunkel.
  const lamps = () => { lit.color.set('#fff8ea').multiplyScalar((1 - dusk * .25) * (.03 + .97 * power)); art.color.setScalar(.03 + .97 * power); glass.opacity = .985 - .915 * power; glass.color.lerpColors(shut, clear, power); led.color.setScalar(.3 + 1.2 * (1 - power)); spill.opacity = .8 * (1 - power); spillAt.visible = power < 1; };
  root.userData = { tick: city.userData.tick, city, sky, table: [top, slab], lift, props: wares, houses, avenues: [[285, AVE], [-50, 0]], ground: G, loose: [...loose, ...dice], flick(yaw, on) { zap.visible = on; if (on) { zap.position.set(Math.sin(yaw) * (T / 2 + .3), Y - 1.35, Math.cos(yaw) * (T / 2 + .3)); zap.rotation.y = yaw; } }, mood(k) { sky.color.lerpColors(day, eve, k); faces.forEach(f => { f.emissiveIntensity = .35 + k * 1.1; }); dusk = k; lamps(); }, power(k) { power = k; lamps(); lift.power(k); } }; lamps();
  return root;
}
