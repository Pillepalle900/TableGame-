// Penthouse hoch über Tel Aviv: weißer Hochglanztisch, bodentiefe Panoramafenster auf drei Seiten, ringsum die Skyline.
import * as THREE from 'three';
import { canvas, texture, stoneCanvas } from './textures.js';
import { buildDiorama } from './diorama.js';

export const TABLE_Y = -.12;
export function buildRoom(aniso, mirror) {
  const root = new THREE.Group(), mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
  const add = (geo, m, x, y, z, p = root) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; }, box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const q = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711), C = new THREE.Color(), m4 = new THREE.Matrix4();
  const F = -15, W = 52, H = 38; // Bodenhöhe, halbe Raumbreite, Raumhöhe
  const rounded = (w, d, r) => { const s = new THREE.Shape(), a = w / 2, b = d / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };

  // ---------- Konferenztisch: weißer Klavierlack auf zwei Chromfüßen ----------
  const lacquer = mat('#f4f6f8', { roughness: .16 }), T = 45, chrome = mat('#cfd5da', { metalness: 1, roughness: .16 }), white = mat('#f6f7f8', { roughness: .32 });
  const top = add(new THREE.ShapeGeometry(rounded(T, T, 5), 24).rotateX(-Math.PI / 2), mirror.apply(mat('#eef1f4', { roughness: .22 })), 0, TABLE_Y, 0); top.receiveShadow = true;
  const slab = add(new THREE.ExtrudeGeometry(rounded(T, T, 5), { depth: .9, bevelEnabled: true, bevelSize: .16, bevelThickness: .16, bevelSegments: 4, curveSegments: 24 }).rotateX(Math.PI / 2), lacquer, 0, TABLE_Y - .17, 0);
  for (const x of [-11, 11]) { box(1.1, -F - 1.4, 17, white, x, (F + TABLE_Y - 1.4) / 2, 0); box(8, .5, 22, chrome, x, F + .25, 0); }

  // ---------- Raum ----------
  const floor = texture(stoneCanvas(), aniso); floor.wrapS = floor.wrapT = THREE.RepeatWrapping; floor.repeat.set(4, 4);
  add(new THREE.PlaneGeometry(W * 2, W * 2).rotateX(-Math.PI / 2), mat('#fff', { map: floor, roughness: .2, metalness: .05 }), 0, F, 0);
  const blob = texture(canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(20,28,38,.6)'); r.addColorStop(.55, 'rgba(20,28,38,.4)'); r.addColorStop(1, 'rgba(20,28,38,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })), shade = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false });
  add(new THREE.PlaneGeometry(74, 74).rotateX(-Math.PI / 2), shade, 0, F + .06, 0);
  // Decke und Rückwand sind nur von innen sichtbar, damit die Kamera auch von außen freie Sicht hat
  const plane = (w, h, x, y, z, ry, m) => { const o = add(new THREE.PlaneGeometry(w, h), m, x, y, z); o.rotation.y = ry; return o; };
  const lit = new THREE.MeshBasicMaterial({ color: '#fff8ea' });
  add(new THREE.PlaneGeometry(W * 2, W * 2).rotateX(Math.PI / 2), mat('#f3f4f5', { emissive: '#dfe6ee', emissiveIntensity: .35 }), 0, F + H, 0);
  for (const s of [-1, 1]) { add(new THREE.PlaneGeometry(62, .9).rotateX(Math.PI / 2), lit, 0, F + H - .1, s * 30); add(new THREE.PlaneGeometry(.9, 62).rotateX(Math.PI / 2), lit, s * 30, F + H - .1, 0); }
  const panel = mat('#e9ebec', { roughness: .5, emissive: '#e9ebec', emissiveIntensity: .42 }), oak = mat('#c9b090', { roughness: .6, emissive: '#c9b090', emissiveIntensity: .3 }); plane(W * 2, H, 0, F + H / 2, W, Math.PI, panel);
  for (let i = 0; i < 26; i++) plane(.9, H, -W + 3 + i * 1.5, F + H / 2, W - .3, Math.PI, oak);
  // Großes Bild der Strandpromenade an der Rückwand
  const pic = texture(canvas(1024, 512, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#7fb6de'); s.addColorStop(.6, '#e6f1f6'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#2f9db2'; g.fillRect(0, 316, w, 90); for (let x = 420; x < w; x += 36) { const t = 60 + q() * 190; g.fillStyle = ['#8fa3b4', '#b4c2cc', '#74899b'][Math.floor(q() * 3)]; g.fillRect(x, 330 - t, 33, t); g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < t / 18; i++) g.fillRect(x + 4 + q() * 20, 336 - t + i * 17, 5, 6); } g.fillStyle = '#efdcb2'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 440); g.quadraticCurveTo(400, 380, w, 326); g.lineTo(w, h); g.fill(); }), aniso);
  plane(33, 17, 20, F + 21, W - .3, Math.PI, white); plane(32, 16, 20, F + 21, W - .4, Math.PI, new THREE.MeshBasicMaterial({ map: pic }));
  box(40, 5, 7, white, 20, F + 4.5, W - 5); box(40, .4, 7.4, oak, 20, F + 7.2, W - 5);

  // ---------- Bodentiefe Fenster: schmale Profile, kaum sichtbares Glas ----------
  const frame = mat('#dde2e6', { metalness: .25, roughness: .35, emissive: '#aab4bc', emissiveIntensity: .25 }), glass = new THREE.MeshStandardMaterial({ color: '#dff0fa', transparent: true, opacity: .07, roughness: .04, metalness: .3, depthWrite: false });
  for (const [x, z, r] of [[0, -W, 0], [-W, 0, Math.PI / 2], [W, 0, -Math.PI / 2]]) {
    const S = new THREE.Group(); S.position.set(x, F, z); S.rotation.y = r; root.add(S);
    box(W * 2, .35, .8, frame, 0, .17, 0, S); box(W * 2, .6, .8, frame, 0, H - .3, 0, S); for (let i = 0; i <= 6; i++) box(i % 6 ? .32 : .9, H, .7, frame, -W + i * W / 3, H / 2, 0, S);
    add(new THREE.PlaneGeometry(W * 2, H), glass, 0, H / 2, 0, S).renderOrder = 2;
  }

  // ---------- Weiße Schalenstühle rund um den Tisch ----------
  const pad = mat('#aeb7bf', { roughness: .9 }), shell = (() => { const g = new THREE.CylinderGeometry(4.3, 3.7, 9, 28, 6, true, Math.PI * .62, Math.PI * .76), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = (p.getY(i) + 4.5) / 9; p.setZ(i, p.getZ(i) * (1 + y * y * .22)); } g.computeVertexNormals(); return g; })(), shellM = mat('#f7f8f9', { roughness: .28, side: THREE.DoubleSide });
  for (let k = 0; k < 4; k++) for (const o of [-10.5, 10.5]) {
    const S = new THREE.Group(), a = k * Math.PI / 2; S.position.set(Math.sin(a) * 28.5 + Math.cos(a) * o, F, Math.cos(a) * 28.5 - Math.sin(a) * o); S.rotation.y = a + Math.PI; root.add(S);
    add(shell, shellM, 0, 13, 0, S); add(new THREE.CylinderGeometry(3.7, 3.3, 1.3, 28), pad, 0, 8.7, 0, S); add(new THREE.CylinderGeometry(.35, .35, 8, 12), chrome, 0, 4, 0, S);
    for (let i = 0; i < 5; i++) { const l = box(.5, .35, 4, chrome, Math.sin(i * 1.2566) * 2, .5, Math.cos(i * 1.2566) * 2, S); l.rotation.y = i * 1.2566; } add(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), shade, 0, .1, 0, S);
  }
  // Große Pflanzen in weißen Kübeln in den Ecken
  const leafM = mat('#4d7a3f', { side: THREE.DoubleSide }), leafG = new THREE.PlaneGeometry(1.3, 10, 2, 8); { const p = leafG.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 5) / 10; p.setXYZ(i, p.getX(i) * Math.sin(Math.PI * (.08 + t * .9)), t * 7.5 - t * t * 3.6, t * t * 7); } leafG.computeVertexNormals(); }
  for (const [x, z] of [[-W + 8, -W + 8], [W - 8, -W + 8], [-W + 8, W - 8]]) { add(new THREE.CylinderGeometry(3.2, 2.4, 7, 32), white, x, F + 3.5, z); for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(.22, .3, 9, 6), mat('#7b6a4c'), x + Math.cos(i * 1.7) * .8, F + 11, z + Math.sin(i * 1.7) * .8); for (let i = 0; i < 22; i++) { const l = add(leafG, leafM, x, F + 12 + (i % 4) * 1.6, z); l.rotation.order = 'YXZ'; l.rotation.y = i * 2.4; } }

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
  towers.forEach((L, k) => { const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [faces[k], faces[k], roof, roof, faces[k], faces[k]], L.length); L.forEach(([x, z, w, h, d], i) => { I.setMatrixAt(i, m4.makeScale(w, h, d).setPosition(x, G + h / 2, z)); I.setColorAt(i, C.setHSL(.57, .1, .8 + q() * .2)); }); I.frustumCulled = false; root.add(I); });

  // k: 0 = Tageslicht, 1 = Abendstimmung am Schabbat
  const day = new THREE.Color('#fff'), eve = new THREE.Color('#c98468');
  root.userData = { tick: city.userData.tick, city, table: [top, slab], mood(k) { sky.color.lerpColors(day, eve, k); faces.forEach(f => { f.emissiveIntensity = .35 + k * 1.1; }); lit.color.set('#fff8ea').multiplyScalar(1 - k * .25); } };
  return root;
}
