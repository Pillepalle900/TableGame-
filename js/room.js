// Wohnzimmer hoch über Tel Aviv: Holztisch, Sofa, Fernseher, Regale, Pflanzen und Panoramafenster.
import * as THREE from 'three';
import { canvas, texture, woodCanvas, floorCanvas } from './textures.js';
import { buildDiorama } from './diorama.js';

export const TABLE_Y = -.12;
export function buildRoom(aniso) {
  const root = new THREE.Group(), mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
  const add = (geo, m, x, y, z, p = root) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; }, box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const rep = (c, a, b) => { const t = texture(c, aniso); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(a, b); return t; };
  const F = -15, W = 46, H = 32; // Bodenhöhe, halbe Raumbreite, Wandhöhe
  // Tisch
  const wood = mat('#fff', { map: rep(woodCanvas(), 1.6, 1.6), roughness: .38 }), leg = mat('#2c140c', { roughness: .5 });
  const top = box(43, 1.2, 43, wood, 0, TABLE_Y - .6, 0); top.receiveShadow = true;
  for (const x of [-19, 19]) for (const z of [-19, 19]) box(2.2, -F - 1.2, 2.2, leg, x, (F + TABLE_Y - 1.2) / 2, z);
  add(new THREE.PlaneGeometry(W * 2, W * 2).rotateX(-Math.PI / 2), mat('#fff', { map: rep(floorCanvas(), 2.6, 2.6), roughness: .55 }), 0, F, 0);
  // Wände: nur von innen sichtbar, damit die Kamera auch von außen freie Sicht hat
  const wall = mat('#6f7853'), plane = (w, h, x, y, z, ry, m = wall) => { const o = add(new THREE.PlaneGeometry(w, h), m, x, y, z); o.rotation.y = ry; return o; };
  plane(W * 2, H, -W, F + H / 2, 0, Math.PI / 2); plane(W * 2, H, W, F + H / 2, 0, -Math.PI / 2); plane(W * 2, H, 0, F + H / 2, W, Math.PI);
  // Panoramafenster
  const frame = mat('#17191b', { roughness: .4, metalness: .5 }); box(W * 2, .8, 1, frame, 0, F + .4, -W); box(W * 2, 1, 1, frame, 0, F + H, -W); for (let i = 0; i <= 6; i++) box(i % 6 ? .7 : 1.4, H, 1, frame, -W + i * W / 3, F + H / 2, -W);
  // Fernseher auf schwarzem Gestell
  const black = mat('#0b0c0d', { roughness: .45 }), silver = mat('#8d9396', { metalness: .5, roughness: .4 }), G = new THREE.Group(); G.position.set(0, F, -W + 8); root.add(G);
  box(19, .9, 6, black, 0, 9.5, 0, G); for (const x of [-9, 9]) box(1, 9.5, 5.6, black, x, 4.75, 0, G); box(19, .6, 6, black, 0, .5, 0, G); box(15, 8.4, 1, silver, 0, 14.4, 0, G); box(13.6, 6.9, .2, mat('#101518', { roughness: .15, metalness: .4 }), 0, 14.6, .5, G); box(6, .6, 3, silver, 0, 10.1, 0, G);
  // Bücherregale
  const q = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711), shelf = mat('#1d2023', { roughness: .5 }), books = [];
  for (const [sx, sz, ry] of [[-19, -W + 8, 0], [19, -W + 8, 0], [-W + 5, -18, Math.PI / 2], [-W + 5, 0, Math.PI / 2]]) {
    const S = new THREE.Group(); S.position.set(sx, F, sz); S.rotation.y = ry; root.add(S); S.updateMatrixWorld();
    for (let r = 0; r < 4; r++) { box(12, .5, 4.4, shelf, r % 2 ? .7 : -.7, .6 + r * 5, 0, S); if (r < 3) { let x = -5.4 + (r % 2 ? 1.5 : 0); while (x < 4.8) { const w = .35 + q() * .55, h = 2.6 + q() * 1.4; if (q() > .1) books.push([new THREE.Matrix4().makeScale(w * .94, h, 2.6).setPosition(x, .85 + r * 5 + h / 2, 0).premultiply(S.matrixWorld), ['#9e1f24', '#d8d2c2', '#c9962e', '#2c3f78', '#2f6b45', '#5a2b5e', '#e7e4da', '#7c1d1d'][Math.floor(q() * 8)]]); x += w; } } }
    for (const x of [-5.9, 5.9]) box(.4, 16, .5, shelf, x, 8, -1.9, S);
  }
  const bk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat('#fff'), books.length), C = new THREE.Color(); books.forEach(([m, c], i) => { bk.setMatrixAt(i, m); bk.setColorAt(i, C.set(c)); }); root.add(bk);
  // Palmen in Betontöpfen
  const leafM = mat('#38552a', { side: THREE.DoubleSide }), pot = mat('#777d82'), leafG = new THREE.PlaneGeometry(1.1, 10, 2, 8); { const p = leafG.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 5) / 10; p.setXYZ(i, p.getX(i) * Math.sin(Math.PI * (.08 + t * .9)), t * 7.5 - t * t * 3.6, t * t * 7); } leafG.computeVertexNormals(); }
  for (const [x, z] of [[-31, -W + 10], [31, -W + 10], [W - 8, W - 8], [W - 8, -8]]) { add(new THREE.CylinderGeometry(3, 2, 7, 4), pot, x, F + 3.5, z).rotation.y = Math.PI / 4; for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(.22, .3, 9, 6), mat('#6b5a3c'), x + Math.cos(i * 1.7) * .8, F + 11, z + Math.sin(i * 1.7) * .8); for (let i = 0; i < 22; i++) { const l = add(leafG, leafM, x, F + 12 + (i % 4) * 1.6, z); l.rotation.y = i * 2.4; l.rotation.order = 'YXZ'; } }
  // Ecksofa, Sessel und Beistelltisch
  const fab = mat('#8a6a48', { roughness: .95 }), fab2 = mat('#785a3c', { roughness: .95 }), sofa = (w, x, z, ry, n) => { const S = new THREE.Group(); S.position.set(x, F, z); S.rotation.y = ry; root.add(S); box(w, 3.4, 11, fab2, 0, 3.4, 0, S); box(w, 7.5, 2.6, fab2, 0, 7.6, 4.6, S); for (const s of [-1, 1]) box(1.8, 5.6, 11, fab2, s * (w / 2 + .9), 4.5, 0, S); for (let i = 0; i < n; i++) { const cw = w / n, cx = -w / 2 + cw * (i + .5); add(cushion(cw - .3, 2, 8.6), fab, cx, 6, -1.2, S); const b = add(cushion(cw - .3, 6.6, 2.2), fab, cx, 9.4, 2.7, S); b.rotation.x = .2; } for (const a of [-1, 1]) for (const b of [-4.5, 4.5]) add(new THREE.CylinderGeometry(.25, .18, 1.8, 8), silver, a * w / 2, .9, b, S); };
  function cushion(w, h, d) { const g = new THREE.BoxGeometry(w, h, d, 8, 4, 6), p = g.attributes.position, r = .7; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), c = new THREE.Vector3(THREE.MathUtils.clamp(v.x, -w / 2 + r, w / 2 - r), THREE.MathUtils.clamp(v.y, -h / 2 + r, h / 2 - r), THREE.MathUtils.clamp(v.z, -d / 2 + r, d / 2 - r)), n = v.clone().sub(c); if (n.length() > r) n.setLength(r); v.copy(c).add(n); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
  sofa(34, 13, W - 7, 0, 3); sofa(20, W - 7, W - 30, Math.PI / 2, 2); sofa(20, -W + 12, W - 7, 0, 2);
  const side = mat('#4a2015', { roughness: .4 }); box(9, .8, 9, side, -14.5, F + 9, W - 7); box(8, .5, 8, side, -14.5, F + 3, W - 7); for (const a of [-3.8, 3.8]) for (const b of [-3.8, 3.8]) box(.8, 9, .8, side, -14.5 + a, F + 4.5, W - 7 + b);
  // Bild der Tel Aviver Strandpromenade über dem Sofa
  const pic = texture(canvas(1024, 512, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#2b4a86'); s.addColorStop(.45, '#f0925a'); s.addColorStop(.62, '#ffd48a'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(300, 300, 44, 0, 7); g.fill(); g.fillStyle = '#2a7f97'; g.fillRect(0, 316, w, 90); for (let x = 420; x < w; x += 36) { const t = 60 + q() * 190; g.fillStyle = '#2a2f49'; g.fillRect(x, 330 - t, 33, t); g.fillStyle = '#ffd27a'; for (let i = 0; i < t / 18; i++) g.fillRect(x + 4 + q() * 20, 336 - t + i * 17, 5, 6); } g.fillStyle = '#e8c98e'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 440); g.quadraticCurveTo(400, 380, w, 326); g.lineTo(w, h); g.fill(); }), aniso);
  box(27, 14, .5, black, 13, F + 22, W - .4); plane(26, 13, 13, F + 22, W - .7, Math.PI, mat('#fff', { map: pic }));

  // Ausblick: Tel Aviv aus der Vogelperspektive
  const city = buildDiorama(); city.scale.setScalar(17); city.position.set(0, -70, -W - 92); root.add(city);
  const land = add(new THREE.PlaneGeometry(900, 500).rotateX(-Math.PI / 2), mat('#b3ab97', { roughness: 1 }), 480, -71, -W - 210); land.receiveShadow = false; add(new THREE.PlaneGeometry(700, 500).rotateX(-Math.PI / 2), mat('#2a94a6', { roughness: .4 }), -385, -70.9, -W - 210);
  const hx = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat('#fff'), 900), m4 = new THREE.Matrix4(); for (let i = 0; i < 900; i++) { let x, z; do { x = -30 + q() * 330; z = -W - 30 - q() * 330; } while (Math.abs(x) < 77 && z > -W - 176); const h = 5 + q() ** 4 * 60, w = 5 + q() * 7; hx.setMatrixAt(i, m4.makeScale(w, h, w).setPosition(x, -71 + h / 2, z)); hx.setColorAt(i, C.setHSL(.1, .16, .55 + q() * .3)); } root.add(hx);
  root.userData = { tick: city.userData.tick, city }; return root;
}
