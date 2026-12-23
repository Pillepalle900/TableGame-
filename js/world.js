import * as THREE from 'three';
import * as CANNON from '../vendor/cannon-es.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { TILES, SLOT, SLOT_FACES, PLAYER_COLORS, CARDS, START_CASH, TOKENS } from './data.js';
import { tileCanvas, cornerCanvas, cardFront, cardBack, pageEdge, innerCanvas, deedCanvas, deedBack, noteCanvas, NOTES, texture } from './textures.js';
import { buildRoom, TABLE_Y } from './room.js';
import { ROOM } from './interior.js';
import { Mirror } from './reflect.js';
import { tokenMesh, portrait } from './figures.js';
import { Cast } from './cast.js';
import { play } from './audio.js';
import { Effects } from './effects.js';
import { Wall, Handset } from './gadgets.js';
import { Scenes } from './scenes.js';
import { Ambient } from './ambient.js';
import * as MK from './market.js';

const CAGE = new THREE.Box3(new THREE.Vector3(3.5 - ROOM.w, ROOM.floor + 3, ROOM.n + 3.5), new THREE.Vector3(ROOM.w - 3.5, ROOM.floor + ROOM.h - 2, ROOM.s - 3.5)); // Bewegungsraum der Kamera
const SIDE = Math.PI / 2; // Startmenü: Blick von der Seite, die ersten beiden Figuren sitzen links und rechts vom Menü
const TW = 1.75, TD = 3, HALF = TW * 4.5 + TD, MID = HALF - TD / 2, INNER = HALF - TD, TH = .14, RIM = .34, DIE = .82;
const pick = l => l[Math.floor(Math.random() * l.length)], BIG = 120, BRUTAL = 300; // ab diesen Beträgen gibt es große und ganz große Gefühle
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
  if (cash === START_CASH) return [5, 5, 5, 6, 2, 2, 2]; // Startgeld in den Scheinen wie im Original
  const n = []; for (let i = NOTES.length - 1; i >= 0; i--) { n[i] = Math.floor(cash / NOTES[i]); cash %= NOTES[i]; } return n;
}
const DECK_AT = { chest: [-INNER * .6, -INNER * .6, Math.PI / 4], chance: [INNER * .6, INNER * .6, Math.PI / 4], deeds: [INNER * .6, -INNER * .6, -Math.PI / 4] };
const GROUPS = ['brown', 'lightblue', 'pink', 'orange', 'red', 'yellow', 'green', 'darkblue', 'station', 'utility'];

export class World {
  constructor(el, { onTile, onPhone, onWall, tags, mine }) {
    this.el = el; this.still = still; Object.assign(this, { onTile, onPhone, onWall, mine }); this.phones = []; this.shift = [0, 0]; this.panel = false; this.tweens = []; this.active = 0; this.built = {}; this.tokens = []; this.piles = []; this.deeds = {}; this.time = 0; this.count = 2; this.home = null; this.mode = 'lobby'; this.goal = null; this.focus = null;
    this.icons = TOKENS.map((_, i) => portrait(i)); this.fulls = TOKENS.map((_, i) => portrait(i, true));
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = .86; el.appendChild(R.domElement);
    const scene = this.scene = new THREE.Scene(); scene.background = new THREE.Color('#cfe0ec'); scene.fog = new THREE.Fog('#cfe0ec', 4000, 9000);
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .38; pm.dispose();
    this.camera = new THREE.PerspectiveCamera(40, 1, .5, 9000); scene.add(this.camera);
    const sun = this.sun = new THREE.DirectionalLight('#fff4e4', 2.35); sun.position.set(-10, 34, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .05; sun.shadow.radius = 4;
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 2, far: 75 }); this.hemi = new THREE.HemisphereLight('#e6eefc', '#c9ced3', 1.05); scene.add(sun, this.hemi);

    const C = this.controls = new OrbitControls(this.camera, R.domElement);
    Object.assign(C, { enableDamping: true, dampingFactor: .08, minDistance: 6, maxDistance: 150, maxPolarAngle: 1.4, screenSpacePanning: false });
    C.addEventListener('start', () => { this.goal = null; });
    C.addEventListener('change', () => { const far = ['wall', 'lift', 'hall', 'sky', 'follow', 'dark'].includes(this.mode), m = far ? 70 : 28; C.target.x = THREE.MathUtils.clamp(C.target.x, -m, m); C.target.z = THREE.MathUtils.clamp(C.target.z, -m, m); C.target.y = THREE.MathUtils.clamp(C.target.y, far ? -8 : 0, 14); });

    this.#board(); this.#dice(); this.#picking();
    this.fx = new Effects(this, { top: TH, city: this.room.userData.city, poses: TILES.map(t => tilePose(t.id)) });
    { const p = tilePose(10), o = V(.45, 0, -.42).applyAxisAngle(UP, p.rot); this.fx.cage.position.set(p.x + o.x, TH, p.z + o.z); this.fx.cage.rotation.y = p.rot; }
    this.cast = new Cast(scene, { still, tags, seat: i => { const s = this.seat(i); return { yaw: s.yaw, off: Math.sign(s.off) * 7.4 }; }, info: () => ({ active: this.mode === 'lobby' ? -1 : this.active, focus: typeof this.focus === 'function' ? this.focus() : this.focus }) });
    this.cast.sound = (n, v) => { if (this.mode !== 'lobby') play(n, v); }; this.scenes = new Scenes(this); this.ambient = new Ambient(this, still);
    new ResizeObserver(() => this.resize()).observe(el); this.resize(); this.look('lobby', 1, true);
    let last = performance.now(); R.setAnimationLoop(now => { const dt = Math.min(.05, (now - last) / 1000); last = now; this.#tick(dt); });
  }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h); this.mirror.resize(w, h); this.camera.aspect = w / h; this.camera.fov = w < h ? 54 : 40; this.camera.updateProjectionMatrix(); this.tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    if (this.mode !== 'free') this.look(this.mode, 1, true, this.arg);
  }
  #mesh(geo, mat, x, y, z, parent = this.scene) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }

  #board() {
    const an = this.an = this.renderer.capabilities.getMaxAnisotropy(), print = new THREE.Color(.875, .925, .95), std = (o, r = .55) => new THREE.MeshStandardMaterial({ roughness: r, ...o });
    this.mirror = new Mirror(TABLE_Y, matchMedia('(pointer: coarse)').matches ? 640 : 1280); this.room = buildRoom(an, this.mirror); this.scene.add(this.room);
    this.wall = new Wall(an); this.wall.root.position.set(-19, 9.6, ROOM.s - 2.4); this.wall.root.scale.setScalar(1.25); this.wall.root.rotation.y = Math.PI; this.scene.add(this.wall.root); this.wallAt = this.wall.root.position.clone();
    const blue = std({ color: '#1d6fd0' }), S = (HALF + RIM) * 2; this.#mesh(new THREE.BoxGeometry(S, .22, S), blue, 0, TABLE_Y + .11, 0);
    this.#mesh(new THREE.PlaneGeometry(INNER * 2, INNER * 2).rotateX(-Math.PI / 2), std({ map: texture(innerCanvas(), an), color: print /* gleicht das helle Raumlicht aus, damit die Brettfarbe stimmt */ }), 0, TH, 0).castShadow = false;
    const glowTex = texture((() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, 64, 128); g.filter = 'blur(7px)'; g.fillStyle = '#fff'; g.fillRect(9, 12, 46, 104); return c; })());
    this.tiles = TILES.map(t => {
      const p = tilePose(t.id), w = p.corner ? TD : TW, info = t.id === SLOT ? SLOT_FACES.doubt : t;
      const m = this.#mesh(new THREE.PlaneGeometry(w, TD).rotateX(-Math.PI / 2), std({ map: texture(p.corner ? cornerCanvas(t) : tileCanvas(info), an), color: print, side: THREE.DoubleSide }), p.x, TH, p.z); m.rotation.y = p.rot; m.castShadow = false;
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
    const ray = new THREE.Raycaster(), el = this.renderer.domElement, at = e => { const b = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.camera); const o = ray.intersectObjects([...this.tiles, ...Object.values(this.deeds).map(d => d.m), ...this.phones.filter((p, i) => p.root.visible && this.mine(i)).flatMap(p => p.body.children), this.wall.panel], false)[0]?.object; return o === this.wall.panel ? { wall: true } : o?.userData ?? {}; };
    let down, touches = 0; const up = () => { touches = Math.max(0, touches - 1); };
    el.addEventListener('pointerdown', e => { touches++; down = touches === 1 ? [e.clientX, e.clientY] : null; }); el.addEventListener('pointercancel', up);
    el.addEventListener('pointerup', e => { up(); if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; if (this.cardDone) return this.cardDone(); const { tile, phone, wall } = at(e); if (phone !== undefined) this.onPhone(phone); else if (tile !== undefined) this.onTile(tile); else if (wall) this.onWall(); });
    el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) { const o = at(e); el.style.cursor = !this.cardDone && (o.tile !== undefined || o.phone !== undefined || o.wall) ? 'pointer' : 'grab'; } });
  }

  // ---------- Animation und Kamera ----------
  tween(dur, fn, e = ease) { return new Promise(res => this.tweens.push({ t: 0, dur, fn, e, res })); }
  wait(s) { return this.tween(s, () => {}); }
  #tick(dt) {
    this.time += dt;
    for (const w of [...this.tweens]) { w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(w.e(k)); if (k === 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.res(); } }
    if (this.goal) {
      const G = this.goal, c = this.#rig(), k = 1 - Math.exp(-dt * G.speed); if (this.mode === 'lobby') G.yaw = SIDE + Math.sin(this.time * .12) * .22; else if (this.mode === 'orbit' && !still) G.yaw += dt * .42; else if (this.mode === 'follow') Object.assign(G, this.#follow(this.arg));
      const yaw = turnTo(c.yaw, G.yaw), L = THREE.MathUtils.lerp; this.#place({ at: c.at.lerp(G.at, k), yaw: L(c.yaw, yaw, k), pitch: L(c.pitch, G.pitch, k), dist: L(c.dist, G.dist, k) });
    }
    { // Liegt das Handyfenster über dem Bild, rückt die Szene in den freien Teil
      const w = this.el.clientWidth, h = this.el.clientHeight, S = this.shift, to = !this.panel ? [0, 0] : w > 760 && w > h ? [Math.min(200, w * .17), 0] : [0, h * .29], k = 1 - Math.exp(-dt * 6); S[0] += (to[0] - S[0]) * k; S[1] += (to[1] - S[1]) * k;
      if (Math.abs(S[0]) + Math.abs(S[1]) > .5) this.camera.setViewOffset(w, h, S[0], S[1], w, h); else if (this.camera.view?.enabled) this.camera.clearViewOffset();
    }
    this.wall.tick(dt, this.time); this.phones.forEach(p => p.tick(dt, this.time));
    if (this.slack && !this.goal) this.camera.position.copy(this.slack); if (this.controls.enabled) this.controls.update(); this.#cage(); this.room.userData.follow(this.camera); const jolt = this.scenes.jolt(dt); if (jolt && !still) this.camera.position.add(jolt); this.camera.updateMatrixWorld(); this.cast.tick(dt, this.camera, this.el.clientWidth, this.el.clientHeight, this.mode !== 'lobby'); this.ambient.tick(dt); this.fx.tick(dt); this.mirror.watch(dt); this.mirror.render(this.renderer, this.scene, this.camera, this.room.userData.table); this.renderer.render(this.scene, this.camera); if (jolt && !still) this.camera.position.sub(jolt);
  }
  // Die Kamera bleibt im Zimmer: Stößt sie an Wand, Fenster, Decke oder Boden, rückt sie entlang der Blickrichtung heran und danach wieder zurück
  #cage() {
    const c = this.camera, t = this.controls.target, L = CAGE, d = c.position.clone().sub(t), dist = d.length(); let k = 1; for (const a of ['x', 'y', 'z']) { t[a] = THREE.MathUtils.clamp(t[a], L.min[a], L.max[a]); if (d[a] > 0) k = Math.min(k, (L.max[a] - t[a]) / d[a]); else if (d[a] < 0) k = Math.min(k, (L.min[a] - t[a]) / d[a]); }
    if (k >= 1 || this.goal) this.slack = null; else { const far = Math.min(dist, this.slack ? this.reach : dist); this.reach = far; this.slack = t.clone().addScaledVector(d, far / dist); }
    if (k < 1) c.position.copy(t).addScaledVector(d, Math.max(k, .02)); c.lookAt(t);
  }
  // Kamera bleibt auf der anderen Tischseite und schwenkt mit der gehenden Figur mit
  #follow(i) { const p = this.cast.list[i]?.at ?? { x: 0, z: 30 }, tall = this.camera.aspect < 1; return { at: V(p.x * .86, 2, p.z * .86), yaw: Math.atan2(-p.x, -p.z), pitch: .2, dist: tall ? 62 : 50 }; }
  #rig() { const at = this.controls.target.clone(), d = this.camera.position.clone().sub(at), dist = d.length(); return { at, dist, yaw: Math.atan2(d.x, d.z), pitch: Math.asin(THREE.MathUtils.clamp(d.y / dist, -1, 1)) }; }
  #place({ at, yaw, pitch, dist }) { this.controls.target.copy(at); this.camera.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * dist, at.y + Math.sin(pitch) * dist, at.z + Math.cos(yaw) * Math.cos(pitch) * dist); this.camera.lookAt(at); }
  // Sitzplatz am Tisch: Seite und seitlicher Versatz (ab 5 Spielern teilen sich zwei eine Seite)
  seat(i) { const side = this.count === 3 ? [0, 2, 1][i] : [0, 2, 1, 3, 0, 2][i], share = this.count > 4 && (side === 0 || side === 2) && (side === 0 ? true : this.count > 5); return { yaw: [0, -Math.PI / 2, Math.PI, Math.PI / 2][side], off: share ? (i < 4 ? -5.2 : 5.2) : 0, scale: share ? .62 : 1 }; }
  // Figuren im Startmenü: Wer gewählt ist, nimmt schon Platz.
  lobby(toks) { if (this.mode !== 'lobby') return; this.count = toks.length; this.cast.set(toks); }
  // mode: lobby | home (Übersicht vom Sitzplatz) | top | tile (Feld arg) | orbit (kreist um die Brettmitte) | player, seat, roll (Spieler arg von vorn: nah, mit Tischplatz, beim Wurf)
  look(mode, speed = 3.2, snap, arg) {
    this.mode = mode; this.arg = arg; this.controls.maxPolarAngle = mode === 'sky' ? 1.75 : 1.4; this.cast.bare = mode === 'wall'; // freie Sicht auf den Monitor
    const a = this.camera.aspect, tall = a < 1, yaw = this.seat(this.home ?? this.active).yaw, at = (out, y = 0) => V(Math.sin(yaw) * out, y, Math.cos(yaw) * out), wide = Math.max(1, (HALF + 1.6) / (this.tan * a) / 30);
    let g;
    if (mode === 'lobby') g = { at: V(0, 3, 0), yaw: SIDE, pitch: .22, dist: tall ? 60 : 52 };
    else if (mode === 'top') g = { at: V(0, 0, 0), yaw, pitch: 1.53, dist: Math.max(HALF + 1, (HALF + 1) / a) / this.tan };
    else if (mode === 'tile') { const p = tilePose(arg), inn = p.corner ? 1 : 1.7; g = { at: V(p.x - Math.sin(p.rot) * inn, 0, p.z - Math.cos(p.rot) * inn), yaw: p.rot, pitch: .98, dist: tall ? 15 : 12.5 }; }
    else if (mode === 'wall') g = { at: V(-19, tall ? 9.6 : 11.5, ROOM.s - 3.5), yaw: Math.PI, pitch: .12, dist: Math.min(148, Math.max(15.5, 24.4 / a) / this.tan) };
    else if (mode === 'lift') g = { at: V(40, 4, ROOM.s - 3.5), yaw: Math.PI + .2, pitch: .05, dist: tall ? 60 : 62 };
    else if (mode === 'hall') g = { at: V(tall ? 12 : 7, tall ? 0 : 1, tall ? 12 : 7), yaw: Math.PI * 1.25, pitch: .34, dist: tall ? 66 : 60 };
    else if (mode === 'follow') g = this.#follow(arg);
    else if (mode === 'sky') g = { at: V(0, tall ? 18 : 17.5, -30), yaw: 0, pitch: -.05, dist: 50 }; // von unten nach oben durch die Fensterfront
    else if (mode === 'dark') g = { at: V(-7, tall ? 0 : -1, 14), yaw: Math.PI - .32, pitch: .26, dist: tall ? 66 : 54 }; // Tischkante, Handys und Wandmonitor
    else if (mode === 'orbit') g = { at: V(0, tall ? 9 : 5, 0), yaw: this.#rig().yaw, pitch: .34, dist: tall ? 60 : 42 };
    else if (['player', 'seat', 'roll', 'phone'].includes(mode)) {
      const s = this.seat(arg), off = Math.sign(s.off) * 7.4, on = (x, y, z) => V(x, y, z).applyAxisAngle(UP, s.yaw), q = s.yaw + Math.PI;
      if (mode === 'player') g = { at: on(off, 9.6, 25), yaw: q + (off > 0 ? -.3 : .3), pitch: .1, dist: tall ? 48 : 33 };
      else if (mode === 'phone') g = { at: on(off + 1.5, 7.6, 23), yaw: q - .42, pitch: .3, dist: tall ? 56 : 36 };
      else if (mode === 'seat') g = { at: on(off * .85, 6.8, 21), yaw: q + (off > 0 ? -.24 : .24), pitch: .3, dist: tall ? 50 : 36 };
      else g = { at: on(off * .4, 6.8, 14), yaw: q + .12, pitch: .3, dist: tall ? 54 : 40 };
    }
    else g = { at: at(tall ? 1.6 : 1.2, tall ? 5 : 2.6), yaw, pitch: tall ? .8 : .36, dist: (tall ? 33 : 39) * wide };
    // Liegt die neue Ansicht fast gegenüber, wird geschnitten statt quer durch den Raum geflogen
    if (!snap && this.goal && Math.abs(turnTo(this.#rig().yaw, g.yaw) - this.#rig().yaw) > 1.75) this.#place({ ...g, dist: g.dist * 1.1 });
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
    const who = this.active, C = this.cast; this.focus = () => C.head(who); C.stand(who); this.look('player', 3.4, false, who); await this.wait(.35); C.do(who, 'rub', .95); await this.wait(.85); C.do(who, 'shake', 1.25); play('shake'); const sim = this.#simulate(seed || 1), axis = n => [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), V(0, 0, -1), V(0, -1, 0), V(-1, 0, 0)][n - 1];
    this.dice.forEach(m => { m.visible = m.castShadow = true; m.scale.setScalar(1); });
    if (sim) {
      const fix = d.map((n, i) => new THREE.Quaternion().setFromUnitVectors(axis(n), sim.up[i])), hits = [...sim.hits], N = sim.frames.length - 1, view = new THREE.Quaternion().setFromAxisAngle(UP, this.seat(this.active).yaw); let last = -9;
const turn = i => sim.frames[0][i][1].clone().multiply(fix[i]).premultiply(view), spin = new THREE.Quaternion(), hold = (k, wild) => { const g = C.grip(who, true); this.dice.forEach((m, i) => { m.position.set(g.x + Math.sin(k * 31 + i * 3) * .16 * wild, g.y + .25 + i * .3 + Math.abs(Math.sin(k * 26 + i * 2)) * .4 * wild, g.z + Math.cos(k * 29 + i * 3) * .16 * wild); m.quaternion.copy(turn(i)).multiply(spin.setFromEuler(new THREE.Euler(k * 13 * (i ? 1 : -1), k * 9, 0))); }); };
      await this.tween(1.15, k => { hold(k, 1); this.dice.forEach(m => m.scale.setScalar(Math.min(1, k * 5))); }, lin); this.focus = () => this.dice[0].position; C.do(who, 'toss', .95); await this.tween(.24, k => hold(1 + k * .1, .3), lin); this.look('roll', 3.4, false, who);
      const from = this.dice.map(m => [m.position.clone(), m.quaternion.clone()]); await this.tween(.42, k => this.dice.forEach((m, i) => { m.position.lerpVectors(from[i][0], sim.frames[0][i][0].clone().applyQuaternion(view).setY(sim.frames[0][i][0].y + TH), k); m.position.y += Math.sin(k * Math.PI) * 1.1; m.quaternion.slerpQuaternions(from[i][1], turn(i), k); }), k => 1 - (1 - k) ** 1.6); C.stand(who, false);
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
    this.dice.forEach(m => { m.castShadow = false; }); play('zoom'); await this.tween(.55, pose); const twin = d[0] === d[1]; play(twin ? 'double' : 'result', d[0] + d[1]); this.focus = null; if (twin) C.do(who, pick(['cheer', 'pump']), 1.7); if (twin) this.dice.forEach(m => this.fx.burst(m.position.clone(), { n: 22, speed: 1.6, up: 1.6, size: .1, life: .8 })); await this.tween(1, () => pose(1)); await this.tween(.22, k => { pose(1); this.dice.forEach(m => m.scale.setScalar(Math.max(.01, s * (1 - k)))); }); this.dice.forEach(m => { m.visible = false; });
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
    path.forEach(p => this.#glow(p, true)); this.focus = () => m.position; this.cast.do(i, 'point', .8 + n * dur * .5, { to: () => m.position }); this.look('tile', 4, false, from); await this.wait(.75);
    let hop = 0; for (const p of path) { this.look('tile', 5, false, p); m.userData.pos = p; const r0 = m.rotation.y, r1 = turnTo(r0, tilePose(p).rot); if (r0 !== r1) this.tween(dur, k => { m.rotation.y = r0 + (r1 - r0) * k; }); if (hop % 2 && hop * 2 > n) this.cast.do(i, 'nod', .9); await this.#hop(m, this.#spot(i, p), dur, .5, hop++); if (p !== to) this.#glow(p, false); }
    await this.wait(.6); this.#glow(to, false); this.focus = null;
  }
  // Ankunft: Welle auf dem Feld und ein zum Feld passender Klang
  async land(id, sound, color) { const p = tilePose(id); this.fx.pulse(p, color); if (sound) play(sound); await this.wait(sound === 'station' || sound === 'gotojail' ? .95 : .45); }
  async go() { const p = tilePose(0); this.cast.do(this.active, 'thumb', 1.4); play('go'); this.fx.pulse(p, '#ffd766', 3, .9); this.fx.burst(V(p.x, TH + .4, p.z), { n: 60, up: 7 }); await this.wait(.4); }
  turn(i) { const m = this.tokens[i]; play('turn'); this.cast.stand(i, !this.cast.list[i].held); this.look('player', 3.4, false, i); if (Math.random() < .5) this.cast.do(i, 'tidyUp', 1.3); this.fx.pulse(m.position, PLAYER_COLORS[i], 2.4, .9); const y = m.position.y; this.tween(.55, k => { m.position.y = y + Math.abs(Math.sin(k * Math.PI * 2)) * .7 * (1 - k * .5); if (k === 1) m.position.y = y; }, lin); }
  async free(i, close) { // Käfig hebt sich, Figur springt heraus; close: Pasch im letzten Versuch
    this.cast.state(i, { held: false }); if (close) { this.look('player', 3.8, false, i); this.cast.rise(i, 'relief', 2.6, {}, ['pump', 2.2]); await this.wait(1.7); } else this.cast.do(i, 'pump', 2.2);
    const c = this.fx.cage, m = this.tokens[i]; this.look('tile', 3.4, false, 10); await this.wait(.5); play('free'); c.visible = true; await this.tween(.5, k => { c.position.y = TH + k * 5; }); await this.#hop(m, this.#spot(i, 10), .5, 1.2); this.fx.burst(m.position.clone().setY(TH + .3)); c.visible = false; c.position.y = TH; await this.wait(.25);
  }
  async saved(i) { this.look('player', 3.6, false, i); this.cast.rise(i, 'relief', 2.3, {}, ['pump', 1.8]); play('good'); await this.wait(1.7); } // Schulden gerade noch bezahlt
  async jail(i, streak) { this.look('player', 3.6, false, i); this.cast.stand(i, false); if (streak) { this.cast.rise(i, 'plead', 2.6, {}, ['slam', 1.9]); await this.wait(.9); } else this.cast.do(i, pick(['facepalm', 'slam']), 1.9); this.cast.all(['point', 'laugh', 'laugh'], 2, [i], { late: .5, to: () => this.cast.head(i) }); play('jail'); await this.wait(1.5); this.cast.state(i, { held: true }); const m = this.tokens[i]; m.userData.pos = 10; this.look('tile', 2.6, false, 10); m.rotation.y = 0; await this.#hop(m, this.#spot(i, 10, true), 1, 4); const c = this.fx.cage; if (!c.visible) { c.visible = true; await this.tween(.45, k => { c.position.y = TH + (1 - k) * 7; }, k => k * k); } play('bars'); this.fx.burst(c.position.clone(), { color: '#b9b2a6', dust: true, n: 40, speed: 4, up: 1.4, size: .7 }); await this.wait(.7); }

  // ---------- Geld und Besitzkarten auf dem Tisch ----------
  #desk(i, x, z, y = 0) { const s = this.seat(i); return V(s.off + x * s.scale, TABLE_Y + y, HALF + RIM + z * s.scale + (s.scale < 1 ? .35 : 0)).applyAxisAngle(UP, s.yaw); }
  money(i, cash) {
    const P = this.piles[i]; if (!P || P.cash === cash) return; P.cash = cash; P.g.clear(); const s = this.seat(i);
    bills(cash).forEach((n, k) => { for (let j = 0; j < Math.min(n, 6); j++) { const m = new THREE.Mesh(this.noteGeo, this.noteMat[k]); m.scale.setScalar(s.scale); m.position.copy(this.#desk(i, (k - 3) * 2.1 + Math.sin(j * 5 + k) * .05 * j, 2.75 + Math.cos(j * 3 + k) * .05 * j, .015 + j * .027)); m.rotation.y = s.yaw + Math.sin(j * 7 + k * 3) * .035 * j; m.castShadow = m.receiveShadow = true; P.g.add(m); } });
    this.tween(.35, k => { P.g.position.y = Math.sin(k * Math.PI) * .35; });
  }
  // ---------- Börse ----------
  market(S) { const M = S.market, k = `${M.turn}|${M.seq}`; this.phones.forEach((p, i) => { p.mood = Math.sign(MK.gain(M, S.players[i])); }); if (this.drawn === k) return; this.drawn = k; this.wall.draw(M); }
  // Neue Meldung: Die Handys leuchten und brummen, bei Eilmeldungen schauen alle zur Wand
  news(n) {
    const big = n.lvl === 'major'; play(big ? 'flash' : 'ping'); if (big) { const good = n.tone === 'up', n0 = 2 + Math.floor(Math.random() * 3), who = this.cast.list.filter(a => !a.act && !a.up).sort(() => Math.random() - .5).slice(0, n0); who.forEach((a, k) => this.cast.rise(a.i, 'gape', 3 + Math.random() * .8, { at: this.wallAt, good, odd: k, crowd: true, late: .25 + k * .22 })); }
    this.phones.forEach((p, i) => { p.ring(big ? 'big' : 'news'); if (big) this.cast.peek(i, 'wall', this.wallAt, 3.4); else if (i !== this.active && Math.random() < .6) this.cast.peek(i, 'buzz', p.pos, 1.5); }); if (big) this.wall.alert();
  }
  // Jemand schreibt heimlich: Handy hoch, tippen, dann leuchtet das des Empfängers. Den Inhalt kennt diese Klasse nicht.
  async scheme(from, to) {
    const p = this.phones[from], q = this.phones[to], C = this.cast; if (!p || !q) return; if (!p.open) { p.typing = 3.6; await this.wait(1.1); play('keys'); await this.wait(1.7); } if (this.phones[to] !== q) return; q.ring('dm'); play('dm'); if (!q.open) C.peek(to, 'buzz', q.pos, 1.7);
    const spy = pick(C.list.filter(a => a.i !== from && a.i !== to && !a.gone && a.i !== this.active)); if (spy && Math.random() < .5) C.peek(spy.i, 'spy', pick([p, q]).pos, 1.8);
  }
  lift(i, on) { this.phones.forEach((p, j) => { p.open = on && i === j; }); this.panel = on; }
  // Schein fliegt vom Zahler zum Empfänger; null ist die Bank, 'pot' der Jackpot auf Free Parking
  #at(who, k) { const p = tilePose(20); return who === null ? V(0, .5, 0) : who === 'pot' ? V(p.x, TH + .4, p.z) : this.#desk(who, (k - 3) * 2.1, 2.75, .3); }
  async #fly(from, to, n, late = 0) {
    const k = Math.max(0, bills(n).findLastIndex(x => x)), yaw = w => (typeof w === 'number' ? this.seat(w).yaw : 0), a = this.#at(from, k), b = this.#at(to, k), m = this.#mesh(this.noteGeo, this.noteMat[k], a.x, a.y, a.z), r0 = yaw(from), r1 = turnTo(r0, yaw(to)); m.visible = false;
    if (late) await this.wait(late); m.visible = true; await this.tween(.8, t => { m.position.lerpVectors(a, b, t); m.position.y += Math.sin(t * Math.PI) * 3; m.rotation.set(Math.sin(t * Math.PI * 2) * .5, r0 + (r1 - r0) * t, 0); }); this.scene.remove(m);
  }
  async pay(from, to, n) {
    const C = this.cast, A = typeof from === 'number', B = typeof to === 'number', big = n >= BIG, brutal = A && B && (n >= BRUTAL || big && n >= .4 * (this.piles[from]?.cash ?? 0)), up = brutal && C.mayRise(from); this.focus = null;
    if (A) {
      this.look('seat', 3.8, false, from); if (B) C.do(to, 'point', 1.5, { to: () => C.head(from) });
      C.seq(from, [...(B ? [['guard', .65]] : []), ...(big ? [up ? ['rage', 2.2] : [pick(['wince', 'slam']), .85], ['shove', 2], [pick(['facepalm', 'rubhead', 'slump']), 2.4]] : [['slide', 1.2]])]); if (up) { setTimeout(() => play('tableslam'), 1000); setTimeout(() => play('tableslam'), 1720); } await this.wait((B ? .6 : 0) + (up ? 3 : big ? 1.7 : .55));
    } else { this.look('seat', 3.8, false, to); await this.wait(.35); }
    play('bill'); if (B) { C.do(to, 'rake', 1.1); if (A) setTimeout(() => this.look('seat', 3.8, false, to), 380); } await this.#fly(from, to, n);
    if (B && big && A) { this.look('player', 3.8, false, to); if (brutal && C.mayRise(to)) C.do(to, 'triumph', 2.2); else C.seq(to, pick([[['cheer', 1.7]], [['pump', 1.5]], [['laugh', 1.8]], [['spin', 1.7]], [['clap', 1.5]]])); await this.wait(1.25); } else if (B) C.do(to, 'thumb', 1.2);
  }
  // Kurze Geldszene vor jeder beteiligten Figur; der Ablauf wartet nur, bis man sie erkannt hat
  async purse(list, kinds, icon) { list.forEach(([i, n]) => { if (!this.piles[i]) return; const k = Math.max(0, bills(Math.abs(n)).findLastIndex(x => x)); this.fx.purse(kinds[n > 0 ? 0 : 1], icon, n, this.#desk(i, 0, 2.75, .3).setY(TABLE_Y + .1), this.seat(i).yaw, this.noteMat[k]); }); await this.wait(.9); }
  async gather(list, to) { const T = typeof to === 'number'; this.look(to === 'pot' ? 'orbit' : T ? 'seat' : 'home', 3.6, false, T ? to : undefined); list.forEach(([i]) => this.cast.do(i, 'slide', 1.3)); if (T) this.cast.seq(to, [['rake', 1.4], [pick(['cheer', 'pump', 'clap']), 1.6]]); await this.wait(.5); play('gather'); await Promise.all(list.map(([i, n], j) => this.#fly(i, to, n, j * .09))); this.fx.burst(this.#at(to, 2), { n: 30 }); }
  async jackpot(i, n) { const p = tilePose(20), at = V(p.x, TH + .4, p.z); this.look('tile', 3.6, false, 20); await this.wait(.5); play('jackpot'); this.fx.confetti({ at, n: 160, gold: true, burst: true }); this.fx.burst(at, { n: 60, up: 7 }); await this.wait(1.1); this.look('home', 3.6); const parts = Math.min(5, 1 + Math.floor(n / 60)); this.pot(0); this.look('player', 3.6, false, i); this.cast.seq(i, [['cheer', 2], ['spin', 1.8]]); this.cast.all(['clap', 'awe', 'shrug'], 1.8, [i]); await Promise.all(Array.from({ length: parts }, (_, j) => this.#fly('pot', i, Math.ceil(n / parts), j * .12))); await this.wait(.9); }
  pot(n) { // sichtbarer Geldstapel auf Free Parking
    if (this.potN === n) return; this.potN = n; this.potG ??= (() => { const g = new THREE.Group(), p = tilePose(20); g.position.set(p.x, TH, p.z); g.rotation.y = p.rot; this.scene.add(g); return g; })(); this.potG.clear(); let c = 0;
    bills(n).forEach((q, k) => { for (let j = 0; j < Math.min(q, 4); j++, c++) { const m = new THREE.Mesh(this.noteGeo, this.noteMat[k]); m.scale.setScalar(.42); m.position.set(.35 + Math.sin(c * 2.4) * .3, .012 + c * .013, .55 + Math.cos(c * 1.7) * .22); m.rotation.y = c * 1.1; m.castShadow = m.receiveShadow = true; this.potG.add(m); } });
  }
  #deedMats(id, m) { const k = `${id}${m ? 'm' : ''}`; return this.deedMat[k] ??= [this.paper, this.paper, new THREE.MeshStandardMaterial({ map: texture(m ? deedBack(id) : deedCanvas(id), this.an), roughness: .6 }), this.paper, this.paper, this.paper]; }
  #deedAt(S, id) { const o = S.own[id].o, g = t => GROUPS.indexOf(t.color ?? t.type), t = TILES[id], mine = TILES.filter(x => S.own[x.id]?.o === o), cols = [...new Set(mine.map(g))].sort((a, b) => a - b), c = cols.indexOf(g(t)), n = mine.filter(x => g(x) === g(t)).findIndex(x => x.id === id); return this.#desk(o, (c - (cols.length - 1) / 2) * 1.72, 6 + n * .62, .03 + n * .032); }
  async buy(i, id, S, start) { // Besitzkarte wandert vom Stapel zum Käufer
    const [x, z, r] = DECK_AT.deeds, a = start ?? V(x, 1, z), T = { ...S, own: { ...S.own, [id]: { o: i, h: 0, m: false } } }, b = this.#deedAt(T, id), s = this.seat(i), m = this.#mesh(this.deedGeo, this.#deedMats(id), a.x, a.y, a.z), r1 = turnTo(r, s.yaw);
    this.focus = () => m.position; this.look('seat', 3.6, false, i); this.cast.seq(i, [['slide', .95], ['claim', 1.4]]); if (Math.random() < .5) this.cast.all(['nod', 'shrug', 'clap'], 1.2, [i], { late: .9 }); await this.wait(.4); play('card'); this.#relay(T, .9); await this.tween(.9, k => { m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * 4; m.rotation.set(Math.sin(k * Math.PI) * .5, r + (r1 - r) * k, 0); m.scale.setScalar(1 + (s.scale - 1) * k); }); m.userData.tile = id; this.deeds[id] = { m }; play('buy'); this.fx.burst(b.clone().setY(.3), { n: 26, speed: 2.4 }); this.fx.pulse(tilePose(id), PLAYER_COLORS[i]); this.focus = null; await this.wait(.75);
  }
  // Versteigerung: Die Besitzkarte schwebt über dem Brett, bis der Hammer fällt
  async auction(id) {
    const [x, z] = DECK_AT.deeds, a = V(x, 1, z), b = V(0, 4.2, 0), m = this.lot = this.#mesh(this.deedGeo, this.#deedMats(id), a.x, a.y, a.z); m.userData.lot = id; const yaw = this.seat(this.home ?? this.active).yaw;
    this.focus = () => m.position; this.cast.stand(-1); this.cast.all(['nod', 'claim', 'rub', 'awe'], 1.3); this.look('home', 3.6); play('gavel'); this.fx.pulse(tilePose(id), '#ffd766', 2.6, 1); m.rotation.order = 'YXZ'; await this.tween(.9, k => { m.position.lerpVectors(a, b, k); m.rotation.set(k * .9, yaw, 0); m.scale.setScalar(1 + k * 1.6); });
  }
  async bid(i) { const m = this.lot; this.cast.do(i, 'bid', 1.2, { to: () => this.lot?.position }); play('bid'); this.fx.pulse(this.tokens[i].position, PLAYER_COLORS[i], 2.4, .8); if (m) { const y = m.position.y; await this.tween(.4, k => { m.position.y = y + Math.sin(k * Math.PI) * .8; m.scale.setScalar(2.6 + Math.sin(k * Math.PI) * .4); if (k === 1) m.position.y = y; }); } }
  async pass(i) { play('cancel'); this.cast.do(i, pick(['wave', 'shrug']), 1.4); await this.wait(.35); }
  async sold(i, id, S) { this.cast.do(i, 'pump', 1.1); this.cast.all(['clap', 'shrug', 'nod', 'wave'], 1.5, [i], { late: .3 }); play('gavel'); await this.wait(.7); const from = this.lot?.position.clone(); this.#dropLot(); await this.buy(i, id, S, from); }
  async unsold() { const m = this.lot; this.cast.all('shrug', 1.6); this.focus = null; play('reject'); if (!m) return; const a = m.position.clone(), [x, z] = DECK_AT.deeds; await this.tween(.7, k => { m.position.lerpVectors(a, V(x, .8, z), k); m.scale.setScalar(2.6 - 1.6 * k); m.rotation.x = .9 * (1 - k); }); this.#dropLot(); }
  #dropLot() { if (this.lot) this.scene.remove(this.lot); this.lot = null; }
  // Alle liegenden Besitzkarten gleiten an ihren neuen Platz; ids fliegen in hohem Bogen
  async #relay(S, dur, ids = []) {
    const L = Object.entries(this.deeds).filter(([id]) => S.own[id]).map(([id, { m }]) => { const s = this.seat(S.own[id].o); return { m, a: m.position.clone(), b: this.#deedAt(S, +id), r: m.rotation.y, q: turnTo(m.rotation.y, s.yaw), s0: m.scale.x, s1: s.scale, h: ids.includes(+id) ? 4 : 0 }; });
    await this.tween(dur, k => L.forEach(d => { d.m.position.lerpVectors(d.a, d.b, k); d.m.position.y += Math.sin(k * Math.PI) * d.h; d.m.rotation.y = d.r + (d.q - d.r) * k; d.m.scale.setScalar(d.s0 + (d.s1 - d.s0) * k); }));
  }
  async offer(ids, from, to) { play('offer'); this.look('seat', 3.6, false, from); this.cast.do(from, 'point', 1.8, { to: () => this.cast.head(to) }); this.cast.do(to, 'nod', 1.6, { late: .5 }); await Promise.all(ids.map(id => this.deeds[id]?.m).filter(Boolean).map(m => { const y = m.position.y; return this.tween(1, k => { m.position.y = y + Math.sin(k * Math.PI) * 1.4; }); })); }
  async reject(i, from) { play('reject'); this.look('player', 3.8, false, i); this.cast.do(i, 'wave', 1.7); if (from !== undefined) this.cast.do(from, 'shrug', 1.6, { late: .7 }); }
  async deal(from, to, ids, S) { this.look('home', 3.6); this.cast.seq(from, [['thumb', 1.2], ['slide', 1.1]]); this.cast.seq(to, [['nod', .8], ['slide', 1.2], ['thumb', 1.2]]); await this.wait(.3); play('deal'); for (const id of ids) { S.own[id].o = S.own[id].o === from ? to : from; } await this.#relay(S, 1.1, ids); for (const id of ids) { this.#property(TILES[id], S.own[id]); this.fx.pulse(tilePose(id), PLAYER_COLORS[S.own[id].o]); } await this.wait(.3); }
  async mortgage(id, m, S) { // Besitzkarte wendet sich
    const D = this.deeds[id]?.m; S.own[id].m = m; if (!D) return; const o = S.own[id].o; this.look('seat', 3.6, false, o); this.cast.do(o, m ? pick(['rubhead', 'shrug']) : 'claim', 1.6); play(m ? 'mortgage' : 'redeem'); const y = D.position.y; let done = false; D.rotation.order = 'YXZ';
    await this.tween(.75, k => { D.position.y = y + Math.sin(k * Math.PI) * 2.2; D.rotation.z = k < .5 ? k * Math.PI : (k - 1) * Math.PI; if (k >= .5 && !done) { done = true; D.material = this.#deedMats(id, m); } }); D.rotation.z = 0;
  }
  async build(id, h, S) {
    const p = tilePose(id), o = S.own[id].o; this.focus = V(p.x, 0, p.z); this.look('seat', 5, false, o); this.cast.do(o, 'place', 1.7); play('build'); await this.wait(.5); S.own[id].h = h; this.#property(TILES[id], S.own[id]); const { g, H } = this.built[id], last = H.at(-1), hq = h === 5, end = last.position.clone();
    const hold = () => g.worldToLocal(this.cast.grip(o).add(V(0, -.25, 0))); await this.tween(.3, k => { last.position.copy(hold()); last.scale.setScalar(Math.min(1, .2 + k * 2) * 1.6); }, lin); this.look('tile', 5.5, false, id); const from = hold();
    await this.tween(.7, k => { last.position.lerpVectors(from, end, k); last.position.y += Math.sin(k * Math.PI) * 3.2; last.rotation.y = (1 - k) * 5; last.scale.setScalar(1.6 - .6 * k); }, k => k ** 1.7); last.position.copy(end); this.focus = null; const at = last.getWorldPosition(V()); play(hq ? 'hotel' : 'thud'); this.fx.burst(at, { color: '#cfc4ae', dust: true, n: hq ? 60 : 34, speed: 2.6, up: 1.2, size: .55 }); this.fx.pulse(p, hq ? '#ff5b5b' : '#7be06a', hq ? 3 : 2); if (hq) this.fx.confetti({ at, n: 90, burst: true });
    await this.tween(.3, k => { last.scale.y = 1 - Math.sin(k * Math.PI) * .35; }); await this.wait(.25);
  }
  async sell(id, h, S) { const last = this.built[id]?.H.at(-1); this.look('tile', 5, false, id); this.cast.do(S.own[id].o, 'rubhead', 2); await this.wait(.35); play('sell'); if (last) { this.fx.burst(last.getWorldPosition(V()), { color: '#b9ab92', dust: true, n: 40, speed: 2.4, up: 1.6, size: .6 }); await this.tween(.5, k => { last.position.x += Math.sin(k * 50) * .02; last.scale.y = Math.max(.01, 1 - k); }); } S.own[id].h = h; this.#property(TILES[id], S.own[id]); await this.wait(.25); }
  async bankrupt(i, S) { // erst der Abgang im Fahrstuhl, dann verschwindet der Besitz vom Tisch
    play('bankrupt'); await this.scenes.exit(i); const m = this.tokens[i], P = this.piles[i].g; this.look('tile', 3.4, false, m.userData.pos); await this.wait(.4); const D = Object.entries(this.deeds).filter(([id]) => S.own[id]?.o === i).map(([, d]) => d.m);
    await this.tween(.9, k => { m.rotation.z = k * 1.5; m.position.y = TH + .15 * k; D.forEach(d => d.scale.setScalar(Math.max(.01, this.seat(i).scale * (1 - k)))); P.children.forEach(n => n.scale.setScalar(Math.max(.01, this.seat(i).scale * (1 - k)))); }, bounce); this.fx.burst(m.position.clone(), { color: '#77726a', dust: true, n: 50, size: .8 }); await this.tween(.4, k => m.scale.setScalar(Math.max(.01, 1.05 * (1 - k)))); m.visible = false; m.rotation.z = 0; m.scale.setScalar(1.05); this.money(i, 0);
  }
  async win(i, name) { const m = this.tokens[i], y = TH; this.look('player', 2.8, false, i); this.focus = () => this.cast.head(i); this.cast.stand(i); this.cast.seq(i, [['cheer', 2.6], ['pump', 1.4], ['raise', 1.8], ['cheer', 3], ['laugh', 2]]); this.cast.all('clap', 7, [i], { late: .4 }); setTimeout(() => this.look('orbit', 1.6), 3000); play('win'); this.fx.confetti({ n: 420, area: 8 }); this.tween(3.6, k => { m.position.y = y + Math.abs(Math.sin(k * Math.PI * 6)) * 1.6; m.rotation.y += .06; if (k === 1) m.position.y = y; }, lin); await this.fx.banner('Mazel Tov!', 2.6, `${name} gewinnt`); this.fx.confetti({ gold: true, n: 260, area: 8 }); }

  // ---------- Globale Ereignisse ----------
  moment(k) { this.focus = null; return k === 'blackout' ? this.scenes.blackout(still) : this.scenes[k]?.(); } // seltene Kulisse ohne Wirkung aufs Spiel
  async shabbat() { this.look('orbit', 1.8); this.focus = () => this.fx.candles.position; this.cast.stand(-1); this.cast.all('awe', 1.8); this.cast.all('peace', 11, [], { late: 1.4 }); const yaw = this.seat(this.home ?? this.active).yaw; await this.fx.cityUp(yaw); await this.fx.light(yaw); this.fx.night = true; play('shabbat'); await this.fx.banner('Shabbat Rest', 4.2, 'Shabbat Shalom'); await this.fx.cityDown(); this.focus = null; }
  async shabbatEnd() { play('shabbatend'); this.cast.all(['thumb', 'nod', 'bless'], 1.5); this.fx.night = false; await this.wait(1.1); }
  async shalom(i, o, id) { this.look('player', 3.4, false, o); this.cast.do(o, 'bless', 3.2); this.cast.do(i, 'bless', 3.2); play('shalom'); const at = this.tokens[i].position; this.fx.pulse(tilePose(id), '#ffc368', 2.8, 1.3); this.fx.burst(at.clone().setY(TH + 1), { n: 44, speed: 1.4, up: 3.4, life: 1.5 }); await this.wait(.6); }
  async mitzvah() {
    this.look('orbit', 1.8); this.cast.stand(-1); this.cast.list.forEach((a, i) => this.cast.seq(i, [['awe', 1.1], ['raise', 1.7], ['clap', 1.7], ['raise', 1.7], ['clap', 2]])); await this.fx.cityUp(0); play('mazel'); this.fx.confetti({ n: 420 }); const show = this.fx.banner('Mazel Tov!', 3.2, 'Bar Mitzvah Season'); await this.wait(.8); this.fx.arcs(this.tokens.filter(t => t.visible).map(t => t.position), 3); await this.wait(1.2); this.fx.confetti({ n: 200 }); await show; await this.fx.cityDown();
  }
  async luck(who) { this.look('orbit', 3); who.forEach(i => this.cast.do(i, 'thumb', 1.6)); play('luck'); for (const i of who) { const m = this.tokens[i]; this.fx.burst(m.position.clone().setY(TH + .8), { color: PLAYER_COLORS[i], n: 30 }); this.tween(.6, k => { m.position.y = TH + Math.sin(k * Math.PI) * .9; }); } await this.wait(.8); }
  async brit(i) {
    const m = this.tokens[i]; this.focus = () => m.position; this.cast.stand(-1); this.look('player', 3.4, false, i); this.cast.do(i, 'cover', 7); this.cast.all('awe', 3.4, [i]); await this.wait(1.3); this.look('tile', 3.4, false, m.userData.pos); await this.wait(.6); const away = await this.fx.scissors(m, tilePose(m.userData.pos).rot); play('mazel'); this.fx.confetti({ at: m.position.clone().setY(TH + 1.6), n: 190, gold: true, burst: true }); this.fx.aura(m, true); away(); this.cast.all(['clap', 'laugh', 'raise'], 3.6, [i]); setTimeout(() => this.look('player', 3, false, i), 700); await this.fx.banner('Mazel Tov!', 2.2, 'Surprise Brit Mila'); this.focus = null;
  }

  // ---------- Ereigniskarten ----------
  async showCard(deck, i, auto, who = this.active) {
    const D = this.decks[deck], cam = this.camera, g = new THREE.Group(), basic = map => new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false, depthTest: false, transparent: true });
    const held = new THREE.Group(), face = map => new THREE.MeshStandardMaterial({ map, roughness: .6 }), print = texture(cardFront(deck, CARDS[deck][i]), 8), s = this.seat(who), from = D.m.position.clone().setY(TH + .7), r0 = D.m.rotation.y, C = this.cast, hand = () => C.grip(who).add(V(0, .75, 0));
    for (const [map, ry] of [[print, 0], [D.back, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2).rotateY(ry), face(map)); m.castShadow = true; held.add(m); } held.rotation.order = 'YXZ'; held.visible = false; this.scene.add(held); this.focus = () => held.position;
    this.look('seat', 4, false, who); C.do(who, 'read', 9); await this.wait(.3); held.visible = true; play('card'); await this.tween(.75, k => { held.position.lerpVectors(from, hand(), k); held.position.y += Math.sin(k * Math.PI) * 2.6; held.rotation.set(Math.PI / 2 * (1 - k) - .3 * k, turnTo(r0, s.yaw) * k + r0 * (1 - k), 0); });
    this.look('player', 3.2, false, who); await this.tween(1.05, () => held.position.copy(hand()), lin);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1, .692), basic(print)), back = new THREE.Mesh(new THREE.PlaneGeometry(1, .692).rotateY(Math.PI), basic(D.back)); front.renderOrder = back.renderOrder = 10; g.add(front, back); cam.add(g);
    cam.updateMatrixWorld(); const start = cam.worldToLocal(held.position.clone()), z = -4, small = 3.2 * -z / -start.z; start.multiplyScalar(z / start.z); this.scene.remove(held); held.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); const h = -2 * z * this.tan, size = Math.min(h * cam.aspect * .94, h * .62 / .692);
    const free = this.controls.enabled; this.controls.enabled = false;
    play('reveal'); await this.tween(.8, k => { g.position.lerpVectors(start, V(0, h * .04, z), k); g.scale.setScalar(THREE.MathUtils.lerp(small, size, k)); g.rotation.set((1 - k) * .1, Math.PI * (1 - k), 0); });
    { const [k, v] = CARDS[deck][i].fx; const good = k === 'cash' ? v > 0 : ['imm', 'fromEach', 'brit', 'goto', 'near'].includes(k); play(good ? 'good' : 'bad'); C.do(who, good ? pick(['pump', 'thumb', 'laugh']) : pick(['shrug', 'facepalm', 'wince']), 30); }
    let timer; await new Promise(r => { this.cardDone = r; this.onCard?.(true); timer = setTimeout(r, auto); }); clearTimeout(timer); this.cardDone = null; this.onCard?.(false); this.focus = null; C.do(who, 'nod', .5); play('card');
    await this.tween(.45, k => { g.position.lerpVectors(V(0, h * .04, z), start, k); g.scale.setScalar(THREE.MathUtils.lerp(size, .4, k)); g.rotation.set(-k, Math.PI * k, 0); }); cam.remove(g); this.controls.enabled = free;
    g.children.forEach(m => { m.geometry.dispose(); if (m !== back) m.material.map.dispose(); m.material.dispose(); });
  }
  async flip(slot) {
    if (slot === this.slot) return; this.slot = slot; const m = this.tiles[SLOT]; play('flip');
    await this.tween(.3, k => { m.position.y = TH + k * 1.1; m.rotation.order = 'YXZ'; m.rotation.x = k * Math.PI / 2; }); m.material.map = this.slotTex[slot]; await this.tween(.3, k => { m.position.y = TH + (1 - k) * 1.1; m.rotation.x = -(1 - k) * Math.PI / 2; }); m.rotation.x = 0;
  }

  // ---------- Endzustand übernehmen (Quelle der Wahrheit) ----------
  sync(S, intro) {
    this.active = S.cur; this.fx.night = !!S.shabbat; this.fx.cage.visible = S.players.some(p => p.held && !p.out); this.pot(S.jackpot || 0); const sig = S.players.map(p => p.tok).join();
    if (this.sig !== sig) {
      this.sig = sig; this.count = S.players.length; this.cast.set(S.players.map(p => p.tok), false); if (!intro) this.cast.enter(); this.tokens.forEach(t => this.scene.remove(t)); this.piles.forEach(p => this.scene.remove(p.g));
      this.tokens = S.players.map(p => { const t = tokenMesh(p.tok); t.traverse(o => { if (o.isMesh) o.material.envMap = this.scene.environment; }); this.scene.add(t); return t; }); this.piles = S.players.map(() => { const g = new THREE.Group(); this.scene.add(g); return { g }; });
      this.phones.forEach(p => this.scene.remove(p.root, p.halo)); this.phones = S.players.map((_, i) => { const p = new Handset(i, PLAYER_COLORS[i], this.scene.environment), s = this.seat(i), off = Math.sign(s.off) * 7.4; p.rest(V(off + (off ? 5.1 : 7.9), TABLE_Y + .1, 16.8).applyAxisAngle(UP, s.yaw), s.yaw); this.scene.add(p.root, p.halo); this.cast.list[i].ph = p; return p; }); this.drawn = null; this.ambient.prepare(new Set(S.players.map((_, i) => this.seat(i).yaw)));
    }
    this.market(S);
    S.players.forEach((p, i) => { this.tokens[i].visible = !p.out; this.tokens[i].userData.pos = p.out ? -1 : p.pos; }); S.players.forEach((p, i) => { const t = this.tokens[i]; t.position.copy(this.#spot(i, p.pos, p.held)); t.rotation.set(0, tilePose(p.pos).rot, 0); t.scale.setScalar(1.05); this.fx.aura(t, p.aura); this.money(i, p.out ? 0 : p.cash); });
    { // Krone für das größte Vermögen, dazu Haltung und Verbleib am Tisch
      const worth = S.players.map((p, i) => (p.out ? -1 : TILES.reduce((n, t) => { const o = S.own[t.id]; return o?.o === i ? n + (o.m ? t.mort : t.price + (o.h || 0) * (t.cost || 0)) : n; }, p.cash + MK.worth(S.market, p)))), top = Math.max(...worth), low = Math.min(...worth.filter(w => w >= 0)), one = v => { const i = worth.indexOf(v); return worth.lastIndexOf(v) === i ? i : null; }; const was = this.cast.lead, now = one(top); this.cast.lead = now; this.cast.poor = one(low);
      if (was !== null && now !== null && was !== now && !S.players[was]?.out && S.phase !== 'over' && this.time > (this.crowT ?? 0) && this.cast.rise(now, 'crow', 2.6, { to: () => this.cast.head(was), late: .9 })) { this.crowT = this.time + 90; this.cast.do(was, 'shrug', 1.6, { late: 2 }); } // Überholt: kurz aufstehen und auf den alten Spitzenreiter zeigen
      S.players.forEach((p, i) => { const a = this.cast.list[i]; a.held = p.held; a.up = i === S.cur && !p.held && !p.out && (S.phase === 'roll' || !!S.again) && !S.auction && !S.trade || S.phase === 'over' && i === S.winner; if (p.out && !a.hidden) this.cast.out(i); });
    }
    if (S.slot !== this.slot) { this.slot = S.slot; this.tiles[SLOT].material.map = this.slotTex[S.slot]; }
    if (intro) this.scenes.prepare();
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
