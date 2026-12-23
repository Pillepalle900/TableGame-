import * as THREE from 'three';
import * as CANNON from '../vendor/cannon-es.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { TILES, SLOT, SLOT_FACES, PLAYER_COLORS, CARDS, START_CASH } from './data.js';
import { tileCanvas, cornerCanvas, cardFront, cardBack, pageEdge, innerCanvas, deedCanvas, deedBack, noteCanvas, NOTES, texture } from './textures.js';
import { buildRoom, TABLE_Y } from './room.js';
import { Mirror } from './reflect.js';
import { tokenMesh, tokenImages } from './tokens.js';
import { play } from './audio.js';
import { Effects } from './effects.js';

const TW = 1.75, TD = 3, HALF = TW * 4.5 + TD, MID = HALF - TD / 2, INNER = HALF - TD, TH = .14, RIM = .34, DIE = .82;
const ease = k => (k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), lin = k => k;
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const bounce = k => 1 - (1 - k) ** 2 * Math.abs(Math.cos(k * 7)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const turnTo = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)); // kürzester Drehweg

// Lage eines Felds: Mittelpunkt und Drehung (lokales +z zeigt zum Brettrand)
export function tilePose(i) {
  const side = Math.floor(i / 10), k = i % 10, along = k ? INNER - TW / 2 - (k - 1) * TW : MID;
  const [x, z] = [[along, MID], [-MID, along], [-along, -MID], [MID, -along]][side];
  return { x, z, rot: [0, -Math.PI / 2, Math.PI, Math.PI / 2][side], corner: !k };
}
// Scheine, in denen ein Betrag auf dem Tisch liegt
export function bills(cash) {
  if (cash === START_CASH) return [0, 0, 1, 2, 2, 3, 3];
  const n = []; for (let i = NOTES.length - 1; i >= 0; i--) { n[i] = Math.floor(cash / NOTES[i]); cash %= NOTES[i]; } return n;
}
const DECK_AT = { chest: [-INNER * .6, -INNER * .6, Math.PI / 4], chance: [INNER * .6, INNER * .6, Math.PI / 4], deeds: [INNER * .6, -INNER * .6, -Math.PI / 4] };
const GROUPS = ['brown', 'lightblue', 'pink', 'orange', 'red', 'yellow', 'green', 'darkblue', 'station', 'utility'];

export class World {
  constructor(el, { onTile }) {
    this.el = el; this.onTile = onTile; this.tweens = []; this.active = 0; this.built = {}; this.tokens = []; this.piles = []; this.deeds = {}; this.time = 0; this.count = 2; this.home = null; this.mode = 'lobby'; this.goal = null;
    this.icons = tokenImages(new RoomEnvironment());
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = .86; el.appendChild(R.domElement);
    const scene = this.scene = new THREE.Scene(); scene.background = new THREE.Color('#cfe0ec'); scene.fog = new THREE.Fog('#cfe0ec', 190, 640);
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .38; pm.dispose();
    this.camera = new THREE.PerspectiveCamera(40, 1, .5, 1600); scene.add(this.camera);
    const sun = this.sun = new THREE.DirectionalLight('#fff4e4', 2.35); sun.position.set(-9, 30, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; sun.shadow.radius = 4;
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 2, far: 60 }); this.hemi = new THREE.HemisphereLight('#e6eefc', '#c9ced3', 1.05); scene.add(sun, this.hemi);

    const C = this.controls = new OrbitControls(this.camera, R.domElement);
    Object.assign(C, { enableDamping: true, dampingFactor: .08, minDistance: 6, maxDistance: 80, maxPolarAngle: 1.4, screenSpacePanning: false });
    C.addEventListener('start', () => { this.goal = null; });
    C.addEventListener('change', () => { C.target.x = THREE.MathUtils.clamp(C.target.x, -14, 14); C.target.z = THREE.MathUtils.clamp(C.target.z, -14, 14); C.target.y = THREE.MathUtils.clamp(C.target.y, 0, 3); });

    this.#board(); this.#dice(); this.#picking();
    this.fx = new Effects(this, { top: TH, city: this.room.userData.city, poses: TILES.map(t => tilePose(t.id)) });
    { const p = tilePose(10), o = V(.45, 0, -.42).applyAxisAngle(UP, p.rot); this.fx.cage.position.set(p.x + o.x, TH, p.z + o.z); this.fx.cage.rotation.y = p.rot; }
    new ResizeObserver(() => this.resize()).observe(el); this.resize(); this.look('lobby', 1, true);
    let last = performance.now(); R.setAnimationLoop(now => { const dt = Math.min(.05, (now - last) / 1000); last = now; this.#tick(dt); });
  }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h); this.mirror.resize(w, h); this.camera.aspect = w / h; this.camera.fov = w < h ? 54 : 40; this.camera.updateProjectionMatrix(); this.tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    if (this.mode !== 'free') this.look(this.mode, 1, true);
  }
  #mesh(geo, mat, x, y, z, parent = this.scene) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }

  #board() {
    const an = this.an = this.renderer.capabilities.getMaxAnisotropy(), std = (o, r = .55) => new THREE.MeshStandardMaterial({ roughness: r, ...o });
    this.mirror = new Mirror(TABLE_Y, matchMedia('(pointer: coarse)').matches ? 640 : 1280); this.room = buildRoom(an, this.mirror); this.scene.add(this.room);
    const blue = std({ color: '#1d6fd0' }), S = (HALF + RIM) * 2; this.#mesh(new THREE.BoxGeometry(S, .22, S), blue, 0, TABLE_Y + .11, 0);
    this.#mesh(new THREE.PlaneGeometry(INNER * 2, INNER * 2).rotateX(-Math.PI / 2), std({ map: texture(innerCanvas(), an) }), 0, TH, 0).castShadow = false;
    const glowTex = texture((() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, 64, 128); g.filter = 'blur(7px)'; g.fillStyle = '#fff'; g.fillRect(9, 12, 46, 104); return c; })());
    this.tiles = TILES.map(t => {
      const p = tilePose(t.id), w = p.corner ? TD : TW, info = t.id === SLOT ? SLOT_FACES.doubt : t;
      const m = this.#mesh(new THREE.PlaneGeometry(w, TD).rotateX(-Math.PI / 2), std({ map: texture(p.corner ? cornerCanvas(t) : tileCanvas(info), an), side: THREE.DoubleSide }), p.x, TH, p.z); m.rotation.y = p.rot; m.castShadow = false;
      const glow = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false })); glow.position.y = .012; glow.visible = false; m.add(glow); m.userData = { tile: t.id, glow }; return m;
    });
    this.slotTex = { doubt: this.tiles[SLOT].material.map, war: texture(tileCanvas(SLOT_FACES.war), an) }; this.slot = 'doubt';
    // Drei Stapel: Ereigniskarten und Besitzkarten
    this.decks = {}; const page = std({ map: texture(pageEdge()) }, .9);
    for (const [k, [x, z, r]] of Object.entries(DECK_AT)) { const deed = k === 'deeds', face = texture(deed ? deedCanvas(1) : cardBack(k), an), m = this.#mesh(new THREE.BoxGeometry(deed ? 1.9 : 3.2, .62, deed ? 3.1 : 2.2), [page, page, std({ map: face }), page, page, page], x, TH + .31, z); m.rotation.y = r; this.decks[k] = { m, back: face }; }
    this.noteMat = NOTES.map((_, i) => std({ map: texture(noteCanvas(i), an) }, .8)); this.noteGeo = new THREE.BoxGeometry(1.42, .025, 3);
    this.deedGeo = new THREE.BoxGeometry(1.5, .03, 2.5); this.deedMat = {}; this.paper = std({ color: '#e4e1ea' });
    this.green = std({ color: '#2f9d3a' }, .4); this.red = std({ color: '#d21f2c' }, .4); this.tab = PLAYER_COLORS.map(c => std({ color: c, emissive: c, emissiveIntensity: .22 }));
    const roofed = (w, h, d, r) => { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [w / 2 + .03, h], [0, h + r], [-w / 2 - .03, h], [-w / 2, h]].map(a => new THREE.Vector2(...a))); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
    this.houseGeo = roofed(.32, .2, .42, .17); this.hotelGeo = roofed(.5, .36, .95, .22).rotateY(Math.PI / 2);
  }
  #picking() {
    const ray = new THREE.Raycaster(), el = this.renderer.domElement, at = e => { const b = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.camera); const o = ray.intersectObjects([...this.tiles, ...Object.values(this.deeds).map(d => d.m)], false)[0]?.object; return o?.userData.tile; };
    let down, touches = 0; const up = () => { touches = Math.max(0, touches - 1); };
    el.addEventListener('pointerdown', e => { touches++; down = touches === 1 ? [e.clientX, e.clientY] : null; }); el.addEventListener('pointercancel', up);
    el.addEventListener('pointerup', e => { up(); if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; if (this.cardDone) return this.cardDone(); const id = at(e); if (id !== undefined) this.onTile(id); });
    el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) el.style.cursor = !this.cardDone && at(e) !== undefined ? 'pointer' : 'grab'; });
  }

  // ---------- Animation und Kamera ----------
  tween(dur, fn, e = ease) { return new Promise(res => this.tweens.push({ t: 0, dur, fn, e, res })); }
  wait(s) { return this.tween(s, () => {}); }
  #tick(dt) {
    this.time += dt;
    for (const w of [...this.tweens]) { w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(w.e(k)); if (k === 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.res(); } }
    this.room.userData.tick(this.time); this.fx.tick(dt);
    if (this.goal) {
      const G = this.goal, c = this.#rig(), k = 1 - Math.exp(-dt * G.speed); if (this.mode === 'lobby') G.yaw = Math.sin(this.time * .08) * .5; else if (this.mode === 'orbit' && !still) G.yaw += dt * .42;
      const yaw = turnTo(c.yaw, G.yaw), L = THREE.MathUtils.lerp; this.#place({ at: c.at.lerp(G.at, k), yaw: L(c.yaw, yaw, k), pitch: L(c.pitch, G.pitch, k), dist: L(c.dist, G.dist, k) });
    }
    if (this.controls.enabled) this.controls.update(); this.mirror.watch(dt); this.mirror.render(this.renderer, this.scene, this.camera, this.room.userData.table); this.renderer.render(this.scene, this.camera);
  }
  #rig() { const at = this.controls.target.clone(), d = this.camera.position.clone().sub(at), dist = d.length(); return { at, dist, yaw: Math.atan2(d.x, d.z), pitch: Math.asin(THREE.MathUtils.clamp(d.y / dist, -1, 1)) }; }
  #place({ at, yaw, pitch, dist }) { this.controls.target.copy(at); this.camera.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * dist, at.y + Math.sin(pitch) * dist, at.z + Math.cos(yaw) * Math.cos(pitch) * dist); this.camera.lookAt(at); }
  // Sitzplatz am Tisch: Seite und seitlicher Versatz (ab 5 Spielern teilen sich zwei eine Seite)
  seat(i) { const side = this.count === 3 ? [0, 2, 1][i] : [0, 2, 1, 3, 0, 2][i], share = this.count > 4 && (side === 0 || side === 2) && (side === 0 ? true : this.count > 5); return { yaw: [0, -Math.PI / 2, Math.PI, Math.PI / 2][side], off: share ? (i < 4 ? -5.2 : 5.2) : 0, scale: share ? .62 : 1 }; }
  // mode: lobby | home (Übersicht vom Sitzplatz) | dice | top | tile | orbit (kreist um die Brettmitte)
  look(mode, speed = 3.2, snap, tile) {
    this.mode = mode; const a = this.camera.aspect, tall = a < 1, yaw = this.seat(this.home ?? this.active).yaw, at = (out, y = 0) => V(Math.sin(yaw) * out, y, Math.cos(yaw) * out), wide = Math.max(1, (HALF + 1.6) / (this.tan * a) / 30);
    let g;
    if (mode === 'lobby') g = { at: V(0, 1, -2), yaw: 0, pitch: .27, dist: tall ? 42 : 34 };
    else if (mode === 'top') g = { at: V(0, 0, 0), yaw, pitch: 1.53, dist: Math.max(HALF + 1, (HALF + 1) / a) / this.tan };
    else if (mode === 'tile') { const p = tilePose(tile), inn = p.corner ? 1 : 1.7; g = { at: V(p.x - Math.sin(p.rot) * inn, 0, p.z - Math.cos(p.rot) * inn), yaw: p.rot, pitch: .98, dist: tall ? 15 : 12.5 }; }
    else if (mode === 'orbit') g = { at: V(0, tall ? 1 : 1.6, 0), yaw: this.#rig().yaw, pitch: .5, dist: 27 * wide };
    else if (mode === 'dice') g = { at: at(1.5, 1), yaw: yaw + .1, pitch: .43, dist: 33 * wide };
    else g = { at: at(tall ? 2.4 : 3.4), yaw, pitch: tall ? .98 : .66, dist: 32.5 * wide };
    this.goal = { ...g, speed }; if (snap) this.#place(g);
  }

  // ---------- Würfel: echte Starrkörper-Physik ----------
  // Der Wurf wird vorab simuliert; danach wird der Würfel so gedreht, dass oben die Zahl des Hosts liegt.
  // Dadurch rollt er physikalisch korrekt und alle Geräte sehen trotzdem dasselbe Ergebnis.
  #dice() {
    const pip = n => texture((() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f3f3f7'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#17181c'; const p = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]; p.forEach(i => { g.beginPath(); g.arc(72 + i % 3 * 56, 72 + Math.floor(i / 3) * 56, 19, 0, 7); g.fill(); }); return c; })());
    const mats = [1, 6, 2, 5, 3, 4].map(n => new THREE.MeshStandardMaterial({ map: pip(n), roughness: .35 })), geo = new THREE.BoxGeometry(DIE, DIE, DIE, 12, 12, 12), p = geo.attributes.position, nn = geo.attributes.normal, r = DIE * .19, q = DIE / 2 - r;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), c = v.clone().clamp(V(-q, -q, -q), V(q, q, q)), n = v.sub(c).normalize(); p.setXYZ(i, c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); nn.setXYZ(i, n.x, n.y, n.z); }
    this.dice = [0, 1].map(() => { const m = this.#mesh(geo, mats, 0, 0, 0); m.visible = false; return m; });
  }
  #simulate(seed) {
    const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
    for (let tries = 0; tries < 25; tries++) {
      const w = new CANNON.World({ gravity: new CANNON.Vec3(0, -38, 0) }); w.allowSleep = true; w.defaultContactMaterial.friction = .25; w.defaultContactMaterial.restitution = .42;
      const wall = (x, z, rx, ry) => { const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() }); b.position.set(x, 0, z); b.quaternion.setFromEuler(rx, ry, 0); w.addBody(b); }, L = 6.6;
      wall(0, 0, -Math.PI / 2, 0); wall(0, -L, 0, 0); wall(0, L, Math.PI, 0); wall(-L, 0, 0, Math.PI / 2); wall(L, 0, 0, -Math.PI / 2);
      for (const [x, z, r] of Object.values(DECK_AT)) { const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(1.6, .32, 1.1)) }); b.position.set(x, .31, z); b.quaternion.setFromEuler(0, r, 0); w.addBody(b); }
      const hits = []; let step = 0;
      const bodies = [0, 1].map(i => {
        const b = new CANNON.Body({ mass: 1, shape: new CANNON.Box(new CANNON.Vec3(DIE / 2, DIE / 2, DIE / 2)), sleepSpeedLimit: .25, sleepTimeLimit: .25, angularDamping: .12, linearDamping: .1 });
        b.position.set(-1 + i * 1.6 + rnd(), 4 + i * .6, 5); b.velocity.set((rnd() - .5) * 7, 1, -6 - rnd() * 5); b.angularVelocity.set((rnd() - .5) * 30, (rnd() - .5) * 30, (rnd() - .5) * 30); b.quaternion.setFromEuler(rnd() * 6, rnd() * 6, rnd() * 6);
        b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 1.2) hits.push([step, Math.min(1, v / 12)]); }); w.addBody(b); return b;
      });
      const frames = [];
      for (; step < 420; step++) { w.step(1 / 120); if (step % 2 === 0) frames.push(bodies.map(b => [V(b.position.x, b.position.y, b.position.z), new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)])); if (bodies.every(b => b.sleepState === CANNON.Body.SLEEPING)) break; }
      const axes = [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)];
      const up = frames.at(-1).map(([p, q]) => { const s = axes.map(a => a.clone().applyQuaternion(q).y), m = Math.max(...s); return m > .995 && p.y < DIE * .6 ? axes[s.indexOf(m)] : null; });
      if (up.every(Boolean)) return { frames, hits, up };
    }
    return null;
  }
  async rollDice(d, seed) {
    this.look('dice', 2.6); play('shake'); const sim = this.#simulate(seed || 1), axis = n => [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), V(0, 0, -1), V(0, -1, 0), V(-1, 0, 0)][n - 1];
    this.dice.forEach(m => { m.visible = m.castShadow = true; m.scale.setScalar(1); });
    if (sim) {
      const fix = d.map((n, i) => new THREE.Quaternion().setFromUnitVectors(axis(n), sim.up[i])), hits = [...sim.hits], N = sim.frames.length - 1, view = new THREE.Quaternion().setFromAxisAngle(UP, this.seat(this.active).yaw); let last = -9;
      await this.tween(.4, k => this.dice.forEach((m, i) => { m.position.copy(sim.frames[0][i][0]).applyQuaternion(view); m.position.x += Math.sin(k * 40 + i * 2) * .22; m.position.y += TH + Math.abs(Math.sin(k * 24 + i)) * .5; m.quaternion.copy(sim.frames[0][i][1]).multiply(fix[i]).premultiply(view); m.scale.setScalar(Math.min(1, k * 4)); m.rotateX(Math.sin(k * 30 + i) * .5 * (1 - k)); }), lin); this.dice.forEach(m => m.scale.setScalar(1));
      await this.tween(N / 60, k => {
        const f = k * N, a = Math.floor(f), b = Math.min(N, a + 1);
        this.dice.forEach((m, i) => { m.position.lerpVectors(sim.frames[a][i][0], sim.frames[b][i][0], f - a).applyQuaternion(view); m.position.y += TH; m.quaternion.slerpQuaternions(sim.frames[a][i][1], sim.frames[b][i][1], f - a).multiply(fix[i]).premultiply(view); });
        while (hits.length && hits[0][0] <= f * 2) { const h = hits.shift(); if (h[0] - last > 4) { play('dice', h[1]); last = h[0]; } }
      }, lin);
      await this.wait(.2);
    }
    // Würfel fliegen groß vor die Kamera, Augenzahl nach vorn
    const cam = this.camera, from = this.dice.map(m => [m.position.clone(), m.quaternion.clone()]), z = -6, h = -z * this.tan, s = Math.min(h * .56, h * cam.aspect * .62) / DIE, upright = d.map((n, i) => { const q = new THREE.Quaternion().setFromUnitVectors(axis(n), V(0, 0, 1)); return new THREE.Quaternion().setFromEuler(new THREE.Euler(.12, i ? .2 : -.2, 0)).multiply(q); });
    const pose = k => { cam.updateMatrixWorld(); this.dice.forEach((m, i) => { m.position.lerpVectors(from[i][0], cam.localToWorld(V((i ? 1 : -1) * s * DIE * .8, h * .06, z)), k); m.quaternion.slerpQuaternions(from[i][1], cam.quaternion.clone().multiply(upright[i]), k); m.scale.setScalar(1 + (s - 1) * k); }); };
    this.dice.forEach(m => { m.castShadow = false; }); play('zoom'); await this.tween(.55, pose); const twin = d[0] === d[1]; play(twin ? 'double' : 'result', d[0] + d[1]); if (twin) this.dice.forEach(m => this.fx.burst(m.position.clone(), { n: 22, speed: 1.6, up: 1.6, size: .1, life: .8 })); await this.tween(1, () => pose(1)); await this.tween(.22, k => { pose(1); this.dice.forEach(m => m.scale.setScalar(Math.max(.01, s * (1 - k)))); }); this.dice.forEach(m => { m.visible = false; });
  }

  // ---------- Figuren ----------
  #spot(i, pos, held) {
    const t = tilePose(pos), n = this.tokens.filter((k, j) => j !== i && k.visible && k.userData.pos === pos).length, a = this.tokens.length > 2 ? .5 : .42;
    const o = t.corner ? (pos === 10 && !held ? V(-1.1 + i * .5, 0, 1.1) : pos === 10 ? V(.45 + (i % 3 - 1) * .55, 0, -.75 + Math.floor(i / 3) * .7) : V((i % 3 - 1) * .85, 0, -.35 + Math.floor(i / 3) * .95)) : n || this.tokens.some((k, j) => j !== i && k.userData.pos === pos) ? V((i % 2 ? 1 : -1) * a, 0, -.45 + Math.floor(i / 2) * .8) : V(0, 0, -.35);
    return o.applyAxisAngle(UP, t.rot).add(V(t.x, TH, t.z));
  }
  #glow(id, on) { const g = this.tiles[id].userData.glow, a = g.material.opacity, b = on ? .6 : 0; g.visible = true; this.tween(.25, k => { g.material.opacity = a + (b - a) * k; if (k === 1 && !on) g.visible = false; }); }
  async #hop(m, to, dur, h, n = 0) { const a = m.position.clone(); await this.tween(dur, k => { m.position.lerpVectors(a, to, k); m.position.y = TH + Math.sin(k * Math.PI) * h; }, lin); play('step', n); }
  async moveToken(i, from, to, back) {
    const m = this.tokens[i], n = back ? (from - to + 40) % 40 : (to - from + 40) % 40, dur = Math.max(.12, Math.min(.36, 4 / n)), path = Array.from({ length: n }, (_, s) => (from + (back ? -s - 1 : s + 1) + 40) % 40);
    path.forEach(p => this.#glow(p, true)); this.look('tile', 4, false, from); await this.wait(.75);
    let hop = 0; for (const p of path) { this.look('tile', 5, false, p); m.userData.pos = p; const r0 = m.rotation.y, r1 = turnTo(r0, tilePose(p).rot); if (r0 !== r1) this.tween(dur, k => { m.rotation.y = r0 + (r1 - r0) * k; }); await this.#hop(m, this.#spot(i, p), dur, .5, hop++); if (p !== to) this.#glow(p, false); }
    await this.wait(.6); this.#glow(to, false);
  }
  // Ankunft: Welle auf dem Feld und ein zum Feld passender Klang
  async land(id, sound, color) { const p = tilePose(id); this.fx.pulse(p, color); if (sound) play(sound); await this.wait(sound === 'station' || sound === 'gotojail' ? .95 : .45); }
  async go() { const p = tilePose(0); play('go'); this.fx.pulse(p, '#ffd766', 3, .9); this.fx.burst(V(p.x, TH + .4, p.z), { n: 60, up: 7 }); await this.wait(.4); }
  turn(i) { const m = this.tokens[i]; play('turn'); this.fx.pulse(m.position, PLAYER_COLORS[i], 2.4, .9); const y = m.position.y; this.tween(.55, k => { m.position.y = y + Math.abs(Math.sin(k * Math.PI * 2)) * .7 * (1 - k * .5); if (k === 1) m.position.y = y; }, lin); }
  async free(i) { // Käfig hebt sich, Figur springt heraus
    const c = this.fx.cage, m = this.tokens[i]; this.look('tile', 3.4, false, 10); await this.wait(.5); play('free'); c.visible = true; await this.tween(.5, k => { c.position.y = TH + k * 5; }); await this.#hop(m, this.#spot(i, 10), .5, 1.2); this.fx.burst(m.position.clone().setY(TH + .3)); c.visible = false; c.position.y = TH; await this.wait(.25);
  }
  async jail(i) { play('jail'); const m = this.tokens[i]; m.userData.pos = 10; this.look('tile', 2.6, false, 10); m.rotation.y = 0; await this.#hop(m, this.#spot(i, 10, true), 1, 4); const c = this.fx.cage; if (!c.visible) { c.visible = true; await this.tween(.45, k => { c.position.y = TH + (1 - k) * 7; }, k => k * k); } play('bars'); this.fx.burst(c.position.clone(), { color: '#b9b2a6', dust: true, n: 40, speed: 4, up: 1.4, size: .7 }); await this.wait(.7); }

  // ---------- Geld und Besitzkarten auf dem Tisch ----------
  #desk(i, x, z, y = 0) { const s = this.seat(i); return V(s.off + x * s.scale, TABLE_Y + y, HALF + RIM + z * s.scale + (s.scale < 1 ? .35 : 0)).applyAxisAngle(UP, s.yaw); }
  money(i, cash) {
    const P = this.piles[i]; if (!P || P.cash === cash) return; P.cash = cash; P.g.clear(); const s = this.seat(i);
    bills(cash).forEach((n, k) => { for (let j = 0; j < Math.min(n, 6); j++) { const m = new THREE.Mesh(this.noteGeo, this.noteMat[k]); m.scale.setScalar(s.scale); m.position.copy(this.#desk(i, (k - 3) * 2.1 + Math.sin(j * 5 + k) * .05 * j, 2.75 + Math.cos(j * 3 + k) * .05 * j, .015 + j * .027)); m.rotation.y = s.yaw + Math.sin(j * 7 + k * 3) * .035 * j; m.castShadow = m.receiveShadow = true; P.g.add(m); } });
    this.tween(.35, k => { P.g.position.y = Math.sin(k * Math.PI) * .35; });
  }
  // Schein fliegt vom Zahler zum Empfänger; null ist die Bank, 'pot' der Jackpot auf Free Parking
  #at(who, k) { const p = tilePose(20); return who === null ? V(0, .5, 0) : who === 'pot' ? V(p.x, TH + .4, p.z) : this.#desk(who, (k - 3) * 2.1, 2.75, .3); }
  async #fly(from, to, n, late = 0) {
    const k = Math.max(0, bills(n).findLastIndex(x => x)), yaw = w => (typeof w === 'number' ? this.seat(w).yaw : 0), a = this.#at(from, k), b = this.#at(to, k), m = this.#mesh(this.noteGeo, this.noteMat[k], a.x, a.y, a.z), r0 = yaw(from), r1 = turnTo(r0, yaw(to)); m.visible = false;
    if (late) await this.wait(late); m.visible = true; await this.tween(.8, t => { m.position.lerpVectors(a, b, t); m.position.y += Math.sin(t * Math.PI) * 3; m.rotation.set(Math.sin(t * Math.PI * 2) * .5, r0 + (r1 - r0) * t, 0); }); this.scene.remove(m);
  }
  async pay(from, to, n) { this.look('home', 3.6); await this.wait(.35); play('bill'); await this.#fly(from, to, n); }
  async gather(list, to) { this.look(to === 'pot' ? 'top' : 'home', 3.6); await this.wait(.4); play('gather'); await Promise.all(list.map(([i, n], j) => this.#fly(i, to, n, j * .09))); this.fx.burst(this.#at(to, 2), { n: 30 }); }
  async jackpot(i, n) { const p = tilePose(20), at = V(p.x, TH + .4, p.z); this.look('tile', 3.6, false, 20); await this.wait(.5); play('jackpot'); this.fx.confetti({ at, n: 160, gold: true, burst: true }); this.fx.burst(at, { n: 60, up: 7 }); await this.wait(1.1); this.look('home', 3.6); const parts = Math.min(5, 1 + Math.floor(n / 60)); this.pot(0); await Promise.all(Array.from({ length: parts }, (_, j) => this.#fly('pot', i, Math.ceil(n / parts), j * .12))); }
  pot(n) { // sichtbarer Geldstapel auf Free Parking
    if (this.potN === n) return; this.potN = n; this.potG ??= (() => { const g = new THREE.Group(), p = tilePose(20); g.position.set(p.x, TH, p.z); g.rotation.y = p.rot; this.scene.add(g); return g; })(); this.potG.clear(); let c = 0;
    bills(n).forEach((q, k) => { for (let j = 0; j < Math.min(q, 4); j++, c++) { const m = new THREE.Mesh(this.noteGeo, this.noteMat[k]); m.scale.setScalar(.42); m.position.set(.35 + Math.sin(c * 2.4) * .3, .012 + c * .013, .55 + Math.cos(c * 1.7) * .22); m.rotation.y = c * 1.1; m.castShadow = m.receiveShadow = true; this.potG.add(m); } });
  }
  #deedMats(id, m) { const k = `${id}${m ? 'm' : ''}`; return this.deedMat[k] ??= [this.paper, this.paper, new THREE.MeshStandardMaterial({ map: texture(m ? deedBack(id) : deedCanvas(id), this.an), roughness: .6 }), this.paper, this.paper, this.paper]; }
  #deedAt(S, id) { const o = S.own[id].o, g = t => GROUPS.indexOf(t.color ?? t.type), t = TILES[id], mine = TILES.filter(x => S.own[x.id]?.o === o), cols = [...new Set(mine.map(g))].sort((a, b) => a - b), c = cols.indexOf(g(t)), n = mine.filter(x => g(x) === g(t)).findIndex(x => x.id === id); return this.#desk(o, (c - (cols.length - 1) / 2) * 1.72, 6 + n * .62, .03 + n * .032); }
  async buy(i, id, S, start) { // Besitzkarte wandert vom Stapel zum Käufer
    const [x, z, r] = DECK_AT.deeds, a = start ?? V(x, 1, z), T = { ...S, own: { ...S.own, [id]: { o: i, h: 0, m: false } } }, b = this.#deedAt(T, id), s = this.seat(i), m = this.#mesh(this.deedGeo, this.#deedMats(id), a.x, a.y, a.z), r1 = turnTo(r, s.yaw);
    this.look('home', 3.6); play('card'); this.#relay(T, .9); await this.tween(.9, k => { m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * 4; m.rotation.set(Math.sin(k * Math.PI) * .5, r + (r1 - r) * k, 0); m.scale.setScalar(1 + (s.scale - 1) * k); }); m.userData.tile = id; this.deeds[id] = { m }; play('buy'); this.fx.burst(b.clone().setY(.3), { n: 26, speed: 2.4 }); this.fx.pulse(tilePose(id), PLAYER_COLORS[i]); await this.wait(.35);
  }
  // Versteigerung: Die Besitzkarte schwebt über dem Brett, bis der Hammer fällt
  async auction(id) {
    const [x, z] = DECK_AT.deeds, a = V(x, 1, z), b = V(0, 4.2, 0), m = this.lot = this.#mesh(this.deedGeo, this.#deedMats(id), a.x, a.y, a.z); m.userData.lot = id; const yaw = this.seat(this.home ?? this.active).yaw;
    this.look('home', 3.6); play('gavel'); this.fx.pulse(tilePose(id), '#ffd766', 2.6, 1); m.rotation.order = 'YXZ'; await this.tween(.9, k => { m.position.lerpVectors(a, b, k); m.rotation.set(k * .9, yaw, 0); m.scale.setScalar(1 + k * 1.6); });
  }
  async bid(i) { const m = this.lot; play('bid'); this.fx.pulse(this.tokens[i].position, PLAYER_COLORS[i], 2.4, .8); if (m) { const y = m.position.y; await this.tween(.4, k => { m.position.y = y + Math.sin(k * Math.PI) * .8; m.scale.setScalar(2.6 + Math.sin(k * Math.PI) * .4); if (k === 1) m.position.y = y; }); } }
  async sold(i, id, S) { play('gavel'); await this.wait(.7); const from = this.lot?.position.clone(); this.#dropLot(); await this.buy(i, id, S, from); }
  async unsold() { const m = this.lot; play('reject'); if (!m) return; const a = m.position.clone(), [x, z] = DECK_AT.deeds; await this.tween(.7, k => { m.position.lerpVectors(a, V(x, .8, z), k); m.scale.setScalar(2.6 - 1.6 * k); m.rotation.x = .9 * (1 - k); }); this.#dropLot(); }
  #dropLot() { if (this.lot) this.scene.remove(this.lot); this.lot = null; }
  // Alle liegenden Besitzkarten gleiten an ihren neuen Platz; ids fliegen in hohem Bogen
  async #relay(S, dur, ids = []) {
    const L = Object.entries(this.deeds).filter(([id]) => S.own[id]).map(([id, { m }]) => { const s = this.seat(S.own[id].o); return { m, a: m.position.clone(), b: this.#deedAt(S, +id), r: m.rotation.y, q: turnTo(m.rotation.y, s.yaw), s0: m.scale.x, s1: s.scale, h: ids.includes(+id) ? 4 : 0 }; });
    await this.tween(dur, k => L.forEach(d => { d.m.position.lerpVectors(d.a, d.b, k); d.m.position.y += Math.sin(k * Math.PI) * d.h; d.m.rotation.y = d.r + (d.q - d.r) * k; d.m.scale.setScalar(d.s0 + (d.s1 - d.s0) * k); }));
  }
  async offer(ids) { play('offer'); this.look('home', 3.6); await Promise.all(ids.map(id => this.deeds[id]?.m).filter(Boolean).map(m => { const y = m.position.y; return this.tween(1, k => { m.position.y = y + Math.sin(k * Math.PI) * 1.4; }); })); }
  async deal(from, to, ids, S) { this.look('home', 3.6); await this.wait(.3); play('deal'); for (const id of ids) { S.own[id].o = S.own[id].o === from ? to : from; } await this.#relay(S, 1.1, ids); for (const id of ids) { this.#property(TILES[id], S.own[id]); this.fx.pulse(tilePose(id), PLAYER_COLORS[S.own[id].o]); } await this.wait(.3); }
  async mortgage(id, m, S) { // Besitzkarte wendet sich
    const D = this.deeds[id]?.m; S.own[id].m = m; if (!D) return; this.look('home', 3.6); play(m ? 'mortgage' : 'redeem'); const y = D.position.y; let done = false; D.rotation.order = 'YXZ';
    await this.tween(.75, k => { D.position.y = y + Math.sin(k * Math.PI) * 2.2; D.rotation.z = k < .5 ? k * Math.PI : (k - 1) * Math.PI; if (k >= .5 && !done) { done = true; D.material = this.#deedMats(id, m); } }); D.rotation.z = 0;
  }
  async build(id, h, S) {
    const p = tilePose(id); this.look('tile', 5, false, id); play('build'); await this.wait(.45); S.own[id].h = h; this.#property(TILES[id], S.own[id]); const last = this.built[id].H.at(-1), hq = h === 5;
    await this.tween(.4, k => { last.position.y = (1 - k) * 5; last.rotation.y = (1 - k) * 3; }, k => k * k); const at = last.getWorldPosition(V()); play(hq ? 'hotel' : 'thud'); this.fx.burst(at, { color: '#cfc4ae', dust: true, n: hq ? 60 : 34, speed: 2.6, up: 1.2, size: .55 }); this.fx.pulse(p, hq ? '#ff5b5b' : '#7be06a', hq ? 3 : 2); if (hq) this.fx.confetti({ at, n: 90, burst: true });
    await this.tween(.3, k => { last.scale.y = 1 - Math.sin(k * Math.PI) * .35; }); await this.wait(.25);
  }
  async sell(id, h, S) { const last = this.built[id]?.H.at(-1); this.look('tile', 5, false, id); await this.wait(.35); play('sell'); if (last) { this.fx.burst(last.getWorldPosition(V()), { color: '#b9ab92', dust: true, n: 40, speed: 2.4, up: 1.6, size: .6 }); await this.tween(.5, k => { last.position.x += Math.sin(k * 50) * .02; last.scale.y = Math.max(.01, 1 - k); }); } S.own[id].h = h; this.#property(TILES[id], S.own[id]); await this.wait(.25); }
  async bankrupt(i, S) { const m = this.tokens[i]; this.look('tile', 3.4, false, m.userData.pos); await this.wait(.5); play('bankrupt'); const D = Object.entries(this.deeds).filter(([id]) => S.own[id]?.o === i).map(([, d]) => d.m); await this.tween(1.1, k => { m.rotation.z = k * 1.5; m.position.y = TH + .15 * k; D.forEach(d => d.scale.setScalar(Math.max(.01, this.seat(i).scale * (1 - k)))); }, bounce); this.fx.burst(m.position.clone(), { color: '#77726a', dust: true, n: 50, size: .8 }); await this.tween(.5, k => m.scale.setScalar(Math.max(.01, 1.05 * (1 - k)))); m.visible = false; m.rotation.z = 0; m.scale.setScalar(1.05); }
  async win(i, name) { const m = this.tokens[i], y = TH; this.look('orbit', 2.4); play('win'); this.fx.confetti({ n: 420, area: 8 }); this.tween(3.6, k => { m.position.y = y + Math.abs(Math.sin(k * Math.PI * 6)) * 1.6; m.rotation.y += .06; if (k === 1) m.position.y = y; }, lin); await this.fx.banner('Mazel Tov!', 2.6, `${name} gewinnt`); this.fx.confetti({ gold: true, n: 260, area: 8 }); }

  // ---------- Globale Ereignisse ----------
  async shabbat() { this.look('orbit', 1.8); const yaw = this.seat(this.home ?? this.active).yaw; await this.fx.cityUp(yaw); await this.fx.light(yaw); this.fx.night = true; play('shabbat'); await this.fx.banner('Shabbat Rest', 4.2, 'Shabbat Shalom'); await this.fx.cityDown(); }
  async shabbatEnd() { play('shabbatend'); this.fx.night = false; await this.wait(1.1); }
  async shalom(i, o, id) { play('shalom'); const at = this.tokens[i].position; this.fx.pulse(tilePose(id), '#ffc368', 2.8, 1.3); this.fx.burst(at.clone().setY(TH + 1), { n: 44, speed: 1.4, up: 3.4, life: 1.5 }); await this.wait(.3); }
  async mitzvah() {
    this.look('orbit', 1.8); await this.fx.cityUp(0); play('mazel'); this.fx.confetti({ n: 420 }); const show = this.fx.banner('Mazel Tov!', 3.2, 'Bar Mitzvah Season'); await this.wait(.8); this.fx.arcs(this.tokens.filter(t => t.visible).map(t => t.position), 3); await this.wait(1.2); this.fx.confetti({ n: 200 }); await show; await this.fx.cityDown();
  }
  async luck(who) { this.look('home', 3.6); play('luck'); for (const i of who) { const m = this.tokens[i]; this.fx.burst(m.position.clone().setY(TH + .8), { color: PLAYER_COLORS[i], n: 30 }); this.tween(.6, k => { m.position.y = TH + Math.sin(k * Math.PI) * .9; }); } await this.wait(.8); }
  async brit(i) {
    const m = this.tokens[i]; this.look('tile', 3.4, false, m.userData.pos); await this.wait(.7); const away = await this.fx.scissors(m, tilePose(m.userData.pos).rot); play('mazel'); this.fx.confetti({ at: m.position.clone().setY(TH + 1.6), n: 190, gold: true, burst: true }); this.fx.aura(m, true); away(); await this.fx.banner('Mazel Tov!', 2.2, 'Surprise Brit Mila');
  }

  // ---------- Ereigniskarten ----------
  async showCard(deck, i, auto) {
    const D = this.decks[deck], cam = this.camera, g = new THREE.Group(), basic = map => new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false, depthTest: false, transparent: true });
    this.look('home', 4); await this.wait(.8);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1, .692), basic(texture(cardFront(deck, CARDS[deck][i]), 8))), back = new THREE.Mesh(new THREE.PlaneGeometry(1, .692).rotateY(Math.PI), basic(D.back)); front.renderOrder = back.renderOrder = 10; g.add(front, back); cam.add(g);
    cam.updateMatrixWorld(); const start = cam.worldToLocal(D.m.position.clone().setY(1)), z = -4, h = -2 * z * this.tan, size = Math.min(h * cam.aspect * .94, h * .62 / .692);
    play('card'); const free = this.controls.enabled; this.controls.enabled = false;
    play('reveal'); await this.tween(.8, k => { g.position.lerpVectors(start, V(0, h * .04, z), k); g.scale.setScalar(THREE.MathUtils.lerp(.4, size, k)); g.rotation.set((1 - k) * -1, Math.PI * (1 - k), 0); });
    { const [k, v] = CARDS[deck][i].fx; play((k === 'cash' ? v > 0 : ['imm', 'fromEach', 'brit', 'goto', 'near'].includes(k)) ? 'good' : 'bad'); }
    let timer; await new Promise(r => { this.cardDone = r; this.onCard?.(true); timer = setTimeout(r, auto); }); clearTimeout(timer); this.cardDone = null; this.onCard?.(false); play('card');
    await this.tween(.45, k => { g.position.lerpVectors(V(0, h * .04, z), start, k); g.scale.setScalar(THREE.MathUtils.lerp(size, .4, k)); g.rotation.set(-k, Math.PI * k, 0); }); cam.remove(g); this.controls.enabled = free;
    g.children.forEach(m => { m.geometry.dispose(); if (m !== back) m.material.map.dispose(); m.material.dispose(); });
  }
  async flip(slot) {
    if (slot === this.slot) return; this.slot = slot; const m = this.tiles[SLOT]; play('flip');
    await this.tween(.3, k => { m.position.y = TH + k * 1.1; m.rotation.order = 'YXZ'; m.rotation.x = k * Math.PI / 2; }); m.material.map = this.slotTex[slot]; await this.tween(.3, k => { m.position.y = TH + (1 - k) * 1.1; m.rotation.x = -(1 - k) * Math.PI / 2; }); m.rotation.x = 0;
  }

  // ---------- Endzustand übernehmen (Quelle der Wahrheit) ----------
  sync(S) {
    this.active = S.cur; this.fx.night = !!S.shabbat; this.fx.cage.visible = S.players.some(p => p.held && !p.out); this.pot(S.jackpot || 0); const sig = S.players.map(p => p.tok).join();
    if (this.sig !== sig) {
      this.sig = sig; this.count = S.players.length; this.tokens.forEach(t => this.scene.remove(t)); this.piles.forEach(p => this.scene.remove(p.g));
      this.tokens = S.players.map(p => { const t = tokenMesh(p.tok); t.traverse(o => { if (o.isMesh) o.material.envMap = this.scene.environment; }); this.scene.add(t); return t; }); this.piles = S.players.map(() => { const g = new THREE.Group(); this.scene.add(g); return { g }; });
    }
    S.players.forEach((p, i) => { this.tokens[i].visible = !p.out; this.tokens[i].userData.pos = p.out ? -1 : p.pos; }); S.players.forEach((p, i) => { const t = this.tokens[i]; t.position.copy(this.#spot(i, p.pos, p.held)); t.rotation.set(0, tilePose(p.pos).rot, 0); t.scale.setScalar(1.05); this.fx.aura(t, p.aura); this.money(i, p.out ? 0 : p.cash); });
    if (S.slot !== this.slot) { this.slot = S.slot; this.tiles[SLOT].material.map = this.slotTex[S.slot]; }
    if (this.lot && this.lot.userData.lot !== S.auction?.id) this.#dropLot(); if (S.auction && !this.lot) this.auction(S.auction.id);
    for (const t of TILES) {
      const o = S.own[t.id], D = this.deeds[t.id];
      if (!o) { if (D) { this.scene.remove(D.m); delete this.deeds[t.id]; } } else { const m = D?.m ?? this.#mesh(this.deedGeo, this.#deedMats(t.id, o.m), 0, 0, 0), s = this.seat(o.o); m.userData.tile = t.id; m.material = this.#deedMats(t.id, o.m); m.position.copy(this.#deedAt(S, t.id)); m.rotation.set(0, s.yaw, 0); m.scale.setScalar(s.scale); this.deeds[t.id] = { m }; }
      this.#property(t, o);
    }
  }
  // Besitzermarke und Gebäude eines Felds
  #property(t, o) {
    const key = o ? `${o.o}|${o.h}` : '', cur = this.built[t.id]; if ((cur?.key ?? '') === key) return;
    if (cur) { this.scene.remove(cur.g); delete this.built[t.id]; } if (!o) return;
    const g = new THREE.Group(), p = tilePose(t.id); g.position.set(p.x, TH, p.z); g.rotation.y = p.rot;
    const tab = new THREE.Mesh(new THREE.BoxGeometry(TW - .06, .03, .72), this.tab[o.o]); tab.position.set(0, TABLE_Y - TH + .02, TD / 2 + RIM + .4); tab.receiveShadow = true; g.add(tab); // Besitzermarke am Brettrand
    const H = []; const put = (geo, mat, x) => { const h = new THREE.Mesh(geo, mat); h.position.set(x, 0, -1.18); h.castShadow = true; g.add(h); H.push(h); }; if (o.h === 5) put(this.hotelGeo, this.red, 0); else for (let i = 0; i < o.h; i++) put(this.houseGeo, this.green, (i - (o.h - 1) / 2) * .41);
    this.scene.add(g); this.built[t.id] = { g, key, H };
  }
}
