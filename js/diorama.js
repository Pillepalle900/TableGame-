// Tel Aviv als Modell in der Brettmitte. Westen (Meer) liegt links aus Sicht der Startkamera.
import * as THREE from 'three';
import { canvas, texture } from './textures.js';

export const PLINTH = { base: 5.3, top: 4.4, h: 1.3 };
function rngOf(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const coast = z => -1.95 + Math.sin(z * .55 + .6) * .35 - (z > 2.6 ? (z - 2.6) * .55 : 0); // Küstenlinie
const river = x => -3.05 + Math.sin(x * 1.3) * .16; // Yarkon
const AYALON = z => 2.55 + Math.sin(z * .5) * .28;

function facade(base, glass, lit, cols, rows, r) {
  const mk = night => texture(canvas(128, 256, (g, W, H) => {
    g.fillStyle = night ? '#000' : base; g.fillRect(0, 0, W, H);
    const cw = W / cols, rh = H / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const on = lit[(y * cols + x) % lit.length];
      if (night) { if (!on) continue; g.fillStyle = on > .5 ? '#ffd38a' : '#ffb35c'; } else g.fillStyle = on ? '#ffe2ac' : glass;
      g.fillRect(x * cw + cw * .15, y * rh + rh * .22, cw * .7, rh * .58);
    }
  }), 2);
  return new THREE.MeshStandardMaterial({ map: mk(false), emissiveMap: mk(true), emissive: '#ffffff', emissiveIntensity: .75, roughness: .4, metalness: .15 });
}

export function buildDiorama(photo) {
  const root = new THREE.Group(), r = rngOf(20481), anim = [];
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o });
  const add = (geo, m, x, y, z, parent = root) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p) => add(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z, p);
  const T = PLINTH.h, S = PLINTH.top;

  // Sockel: tel-aviv.jpg läuft als Panorama über alle vier geneigten Seiten
  const strip = texture(canvas(2048, 460, (g, W, H) => {
    if (photo) g.drawImage(photo, 0, photo.height * .025, photo.width, photo.height * .56, 0, 0, W, H);
    else {
      const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#7d97bd'); s.addColorStop(1, '#d9a889'); g.fillStyle = s; g.fillRect(0, 0, W, H);
      const q = rngOf(77); for (let x = 0; x < W; x += 34) { const h = 60 + q() * q() * 330; g.fillStyle = '#33445e'; g.fillRect(x, H - h, 30, h); g.fillStyle = '#ffcf7d'; for (let i = 0; i < h / 22; i++) g.fillRect(x + 4 + q() * 20, H - h + 8 + i * 20, 4, 6); }
    }
    const v = g.createLinearGradient(0, H * .6, 0, H); v.addColorStop(0, 'rgba(8,14,24,0)'); v.addColorStop(1, 'rgba(8,14,24,.75)'); g.fillStyle = v; g.fillRect(0, H * .6, W, H * .4);
    g.fillStyle = '#fff'; g.font = '700 84px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.letterSpacing = '26px'; g.fillText('TEL AVIV', W / 2, H - 78);
  }), 16);
  const b = PLINTH.base, skirt = new THREE.BufferGeometry(), pos = [], uv = [], idx = [];
  for (let k = 0; k < 4; k++) {
    const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2), i = k * 4;
    for (const [x, y, z, u, v] of [[-b, 0, b, 0, 0], [b, 0, b, 1, 0], [S, T, S, 1, 1], [-S, T, S, 0, 1]]) { pos.push(x * c + z * s, y, -x * s + z * c); uv.push(u, v); }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  skirt.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); skirt.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); skirt.setIndex(idx); skirt.computeVertexNormals();
  root.add(new THREE.Mesh(skirt, new THREE.MeshBasicMaterial({ map: strip, toneMapped: false })));
  const brass = mat('#c79a4a', { metalness: .9, roughness: .3 });
  for (const [w, d, x, z] of [[S * 2 + .12, .1, 0, S], [S * 2 + .12, .1, 0, -S], [.1, S * 2, S, 0], [.1, S * 2, -S, 0]]) box(w, .12, d, brass, x, T - .06, z);
  for (const [w, d, x, z] of [[b * 2 + .1, .1, 0, b], [b * 2 + .1, .1, 0, -b], [.1, b * 2, b, 0], [.1, b * 2, -b, 0]]) box(w, .1, d, brass, x, 0, z);

  // Bodenkarte: Meer, Strand, Stadt, Parks, Straßen, Autobahn
  const PX = 1536, toPx = v => (v + S) / (2 * S) * PX;
  const line = (g, f, w, color, vertical = true) => { g.strokeStyle = color; g.lineWidth = w / (2 * S) * PX; g.beginPath(); for (let t = -S - .2; t <= S + .2; t += .1) { const p = vertical ? [toPx(f(t)), toPx(t)] : [toPx(t), toPx(f(t))]; g.lineTo(...p); } g.stroke(); };
  const ground = texture(canvas(PX, PX, g => {
    g.fillStyle = '#b9b4a4'; g.fillRect(0, 0, PX, PX);
    const q = rngOf(5); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${q() < .5 ? '90,90,80' : '225,220,205'},.12)`; g.fillRect(q() * PX, q() * PX, 6 + q() * 20, 6 + q() * 20); }
    line(g, river, .75, '#7fa65a', false); g.fillStyle = '#7fa65a'; g.fillRect(toPx(-1.1), toPx(-3.75), toPx(2.1) - toPx(-1.1), toPx(-2.7) - toPx(-3.75));
    for (const z of [-2.2, -1.2, -.2, .8, 1.8, 2.9]) line(g, () => z, .1, '#5b5e60', false);
    for (const x of [-1.2, -.35, .5, 1.35, 3.5]) line(g, () => x, .1, '#5b5e60');
    line(g, AYALON, .72, '#44484c'); line(g, z => AYALON(z), .05, '#8c8a80');
    line(g, river, .3, '#3f93a5', false);
    g.fillStyle = '#e6cf9c'; g.beginPath(); g.moveTo(0, 0); for (let z = -S; z <= S + .1; z += .1) g.lineTo(toPx(coast(z) + .32), toPx(z)); g.lineTo(0, PX); g.fill();
    line(g, z => coast(z) + .36, .07, '#cfc6b4');
  }), 8);
  const top = add(new THREE.PlaneGeometry(S * 2, S * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ground, roughness: .95 }), 0, T, 0); top.castShadow = false;
  const sea = new THREE.Shape(); sea.moveTo(-S, S); for (let z = S; z >= -S - .01; z -= .1) sea.lineTo(coast(z), z); sea.lineTo(-S, -S);
  const seaTex = texture(canvas(512, 512, (g, W) => {
    g.fillStyle = '#1f97a6'; g.fillRect(0, 0, W, W); const q = rngOf(9);
    for (let i = 0; i < 420; i++) { const x = q() * W, y = q() * W, l = 20 + q() * 60; g.strokeStyle = q() < .5 ? `rgba(165,235,230,${.1 + q() * .3})` : 'rgba(8,75,105,.25)'; g.lineWidth = 1 + q() * 4; for (const o of [-W, 0, W]) { g.beginPath(); g.moveTo(x, y + o); g.quadraticCurveTo(x + 8, y + o + l / 2, x, y + o + l); g.stroke(); } }
  }), 4);
  seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping; seaTex.repeat.set(.35, .35);
  const seaGeo = new THREE.ShapeGeometry(sea); { const p = seaGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), 0, p.getY(i)); p.needsUpdate = true; const n = seaGeo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, -1, 0); }
  const seaMesh = new THREE.Mesh(seaGeo, new THREE.MeshStandardMaterial({ map: seaTex, roughness: .18, metalness: .1, side: THREE.DoubleSide })); seaMesh.position.y = T + .015; seaMesh.receiveShadow = true; root.add(seaMesh);
  anim.push(t => { seaTex.offset.x = Math.sin(t * .25) * .04; seaTex.offset.y = t * .008; });

  // Türme nach Vorbild des Fotos (Azrieli-Trio, Moshe-Aviv-Turm) plus Hochhausgürtel
  const lit = p => Array.from({ length: 211 }, () => (r() < p ? r() * .9 + .1 : 0));
  const F = {
    white: facade('#e9e6dc', '#64798c', lit(.22), 6, 20, r), glass: facade('#46617d', '#6f93b3', lit(.2), 8, 24, r),
    low: facade('#efeadd', '#7d8d97', lit(.12), 3, 3, r), dark: facade('#20262e', '#39485a', lit(.26), 7, 22, r), sand: facade('#d8c4a2', '#5e6a72', lit(.24), 6, 18, r),
  };
  const roof = mat('#8d9296'), taken = [];
  const free = (x, z, m) => !taken.some(([a, c, w]) => Math.abs(a - x) < w + m && Math.abs(c - z) < w + m);
  const UP = 1.3, tower = (geo, f, x, z, h, w) => { const o = add(geo, [F[f], roof, roof], x, T + h * UP / 2, z); o.scale.y = UP; taken.push([x, z, w]); return o; };
  const bx = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.clearGroups(); g.addGroup(0, 12, 0); g.addGroup(12, 12, 1); g.addGroup(24, 12, 0); return g; };
  tower(new THREE.CylinderGeometry(.27, .27, 3, 28), 'white', 1.62, .1, 3, .32);
  tower(new THREE.CylinderGeometry(.33, .33, 2.75, 3), 'white', 1.72, .92, 2.75, .34);
  tower(bx(.44, 2.45, .44), 'white', 1.0, .5, 2.45, .3);
  box(1.35, .18, 1.35, mat('#d9d4c6'), 1.42, T, .5); taken.push([1.42, .5, .72]);
  tower(bx(.36, 3.75, .46), 'glass', 3.35, -1.35, 3.75, .34); const av = tower(new THREE.CylinderGeometry(.24, .24, 4.1, 24), 'glass', 3.58, -1.35, 4.1, .3);
  const mast = add(new THREE.CylinderGeometry(.012, .02, .6, 6), mat('#ccc'), av.position.x, T + 4.1 * UP + .3, av.position.z); mast.castShadow = false;
  tower(bx(.6, 1.6, .5), 'dark', 3.5, 2.5, 1.6, .4); box(.95, .3, .75, mat('#c9beb0'), 3.5, T, 2.5);
  for (const [x, z, w, h, f] of [[.1, -.7, .36, 2.5, 'glass'], [.05, .3, .34, 2.15, 'dark'], [.9, -.7, .34, 1.9, 'sand'], [.1, 1.3, .36, 2.3, 'white'], [.92, 1.4, .34, 1.7, 'glass'], [1.85, -.72, .36, 2.35, 'dark'], [1.8, 2.3, .4, 1.9, 'glass'], [.95, 2.3, .36, 1.45, 'white'], [3.45, .3, .4, 1.9, 'white'], [3.95, .95, .36, 1.55, 'glass'], [3.95, -.4, .36, 2.1, 'sand'], [1.75, -1.7, .36, 1.55, 'white'], [3.9, -2.3, .36, 1.6, 'dark'], [.92, -1.7, .32, 1.35, 'glass']])
    tower(bx(w, h, w * (.8 + r() * .4)), f, x, z, h, w * .62);
  // Strandhotels
  for (const z of [-1.9, -1.1, -.3, .5, 1.3]) { const h = .7 + r() * .7; tower(bx(.22, h, .5), r() < .5 ? 'white' : 'sand', coast(z) + .62, z, h, .27); }
  // Weiße Stadt: niedrige Bauhaus-Blöcke
  const cells = [];
  for (let x = -1.7; x < 4.2; x += .27) for (let z = -2.5; z < 4.2; z += .27) {
    const X = x + (r() - .5) * .08, Z = z + (r() - .5) * .08, near = (v, a) => a.some(k => Math.abs(k - v) < .14);
    if (X < coast(Z) + .55 || (X < -.9 && Z > 2.7) || Math.abs(X - AYALON(Z)) < .52 || near(Z, [-2.2, -1.2, -.2, .8, 1.8, 2.9]) || near(X, [-1.2, -.35, .5, 1.35, 3.5]) || !free(X, Z, .13) || r() < .1) continue;
    cells.push([X, Z, .15 + r() * .08, .14 + r() * r() * .5]);
  }
  const blocks = new THREE.InstancedMesh(bx(1, 1, 1), [F.low, mat('#e8e3d6')], cells.length), M = new THREE.Matrix4(), C = new THREE.Color();
  cells.forEach(([x, z, w, h], i) => { blocks.setMatrixAt(i, M.makeScale(w, h, w).setPosition(x, T + h / 2, z)); blocks.setColorAt(i, C.setHSL(.1, .12, .8 + r() * .2)); });
  blocks.castShadow = blocks.receiveShadow = true; root.add(blocks);

  // Jaffa: Hügel, Steinhäuser, Uhrturm; Hafen mit Booten
  const stone = mat('#cfae7c'), hill = add(new THREE.SphereGeometry(.85, 24, 10, 0, 7, 0, 1.2), mat('#a8945f'), -1.75, T - .42, 3.5); hill.scale.set(1, .85, .9);
  for (let i = 0; i < 26; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * .62, h = .13 + r() * .16; box(.13, h, .13, stone, -1.75 + Math.cos(a) * d, T + .3 - d * d * .62 - .05, 3.5 + Math.sin(a) * d * .9); }
  box(.13, .75, .13, mat('#e2c793'), -1.55, T + .2, 3.35); add(new THREE.ConeGeometry(.12, .2, 4).rotateY(.785), mat('#8a4b32'), -1.55, T + 1.05, 3.35);
  const clock = add(new THREE.CircleGeometry(.045, 16), new THREE.MeshBasicMaterial({ color: '#fff6d8' }), -1.55, T + .82, 3.417); clock.castShadow = false;
  box(.9, .05, .07, stone, -2.95, T, 2.2); box(.07, .05, .6, stone, -3.4, T, 2.45);
  const hull = mat('#f7f7f2'), sail = mat('#ffffff', { side: THREE.DoubleSide });
  const boat = (x, z, s = 1) => { const g = new THREE.Group(); box(.07, .04, .2, hull, 0, 0, 0, g); const tri = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(.13, 0), new THREE.Vector2(0, .26)]); const m = new THREE.Mesh(new THREE.ShapeGeometry(tri), sail); m.rotation.y = Math.PI / 2; m.position.y = .05; m.castShadow = true; g.add(m); g.position.set(x, T + .01, z); g.scale.setScalar(s); root.add(g); const p = r() * 6; anim.push(t => { g.rotation.z = Math.sin(t * 1.4 + p) * .09; g.position.y = T + .01 + Math.sin(t * 1.1 + p) * .008; }); return g; };
  for (let i = 0; i < 5; i++) boat(-2.75 - (i % 3) * .2, 2.42 + (i > 2 ? .28 : 0), .8);
  const yacht = boat(-3.4, -1, 1.7), y2 = boat(-3.8, .6, 1.4); anim.push(t => { yacht.position.z = -1 + Math.sin(t * .07) * 1.6; y2.position.z = .7 + Math.cos(t * .06) * 1; });
  // Kraftwerk Reading an der Flussmündung
  box(.5, .24, .34, mat('#c8b89a'), -.75, T, -3.75); add(new THREE.CylinderGeometry(.05, .075, 1.5, 14), mat('#d9cdb8'), -.55, T + .75, -3.95);

  // Bäume im Yarkon-Park, Palmen am Strand
  const trees = []; while (trees.length < 110) { const x = -1 + r() * 5.2, z = -4.2 + r() * 1.55; if (Math.abs(z - river(x)) > .24 && Math.abs(x - AYALON(z)) > .5 && Math.hypot(x + .65, z + 3.85) > .5) trees.push([x, z]); }
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat('#fff'), trees.length);
  trees.forEach(([x, z], i) => { const s = .07 + r() * .07; crown.setMatrixAt(i, M.makeScale(s, s * 1.2, s).setPosition(x, T + s, z)); crown.setColorAt(i, C.set(['#4f8a3c', '#6d9f45', '#3d7340', '#8a9c3a'][i % 4])); }); crown.castShadow = true; root.add(crown);
  const leaf = mat('#4f9a4a', { side: THREE.DoubleSide }), trunk = mat('#8a6a45'), frond = new THREE.ConeGeometry(.12, .07, 6, 1, true), stem = new THREE.CylinderGeometry(.01, .016, .3, 5);
  for (let z = -2.4; z < 2.3; z += .42) { const x = coast(z) + .29; add(stem, trunk, x, T + .15, z); add(frond, leaf, x, T + .31, z); }

  // Verkehr auf dem Ayalon: weiße und rote Lichter in Gegenrichtung
  const N = 90, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, .022, .11), new THREE.MeshBasicMaterial({ toneMapped: false }), N), lane = [];
  for (let i = 0; i < N; i++) { const d = i % 2 ? 1 : -1; lane.push([d, .08 + (i % 3) * .1, r() * S * 2, .5 + r() * .5]); cars.setColorAt(i, C.set(d > 0 ? '#fff0c4' : '#ff4a2e')); }
  root.add(cars);
  anim.push(t => { lane.forEach(([d, o, s, v], i) => { const z = d * ((s + t * v) % (S * 2) - S); cars.setMatrixAt(i, M.identity().setPosition(AYALON(z) + d * o, T + .02, z)); }); cars.instanceMatrix.needsUpdate = true; });
  // Brücken über die Autobahn
  for (const z of [-1.2, .8, 1.8]) box(1.25, .035, .13, mat('#77797a'), AYALON(z), T + .07, z);

  // Schutzkuppel, leuchtet bei „War Damage“ auf
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5.9, 40, 20, 0, 7, 0, 1.35), new THREE.MeshBasicMaterial({ color: '#7fe0ff', wireframe: true, transparent: true, opacity: 0, depthWrite: false })); dome.position.y = T - 1.4; dome.visible = false; root.add(dome);
  root.userData = { tick: t => anim.forEach(f => f(t)), dome };
  return root;
}
