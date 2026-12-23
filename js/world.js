import * as THREE from 'three';
import * as CANNON from '../vendor/cannon-es.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { TILES, SLOT, SLOT_FACES, PLAYER_COLORS, CARDS, DECKS } from './data.js';
import { tileCanvas, cornerCanvas, mortgageCanvas, cardFront, cardBack, stampCanvas, woodCanvas, innerCanvas, texture } from './textures.js';
import { buildDiorama, PLINTH } from './diorama.js';
import { play } from './audio.js';

const TW = 1.75, TD = 3, HALF = TW * 4.5 + TD, MID = HALF - TD / 2, INNER = HALF - TD, TH = .14, DIE = .95;
const ease = k => (k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), outCubic = k => 1 - (1 - k) ** 3;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Lage eines Felds: Mittelpunkt und Drehung (lokales +z zeigt zum Brettrand)
export function tilePose(i) {
  const side = Math.floor(i / 10), k = i % 10, along = k ? INNER - TW / 2 - (k - 1) * TW : MID;
  const [x, z] = [[along, MID], [-MID, along], [-along, -MID], [MID, -along]][side];
  return { x, z, rot: [0, -Math.PI / 2, Math.PI, Math.PI / 2][side], corner: !k };
}

function tokenMesh(i, color) {
  const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: '#d5d9dc', metalness: .95, roughness: .28 }), tint = new THREE.MeshStandardMaterial({ color, metalness: .35, roughness: .35 }), dark = new THREE.MeshStandardMaterial({ color: '#2b3036', metalness: .8, roughness: .4 });
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
  const cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), sph = (r, ...a) => new THREE.SphereGeometry(r, 24, 14, ...a);
  add(cyl(.36, .4, .13, 32), tint, 0, .065);
  if (i === 0) { // Fedora
    add(cyl(.42, .42, .035, 32), metal, 0, .3).scale.z = .85; add(cyl(.2, .27, .3), metal, 0, .46); add(cyl(.275, .285, .08), tint, 0, .36); add(cyl(.05, .05, .2), dark, 0, .2); add(box(.06, .06, .3), dark, 0, .61);
  } else if (i === 1) { // Jet
    add(cyl(.09, .09, .72), metal, 0, .5, 0, Math.PI / 2); add(sph(.09), metal, 0, .5, -.36).scale.z = 2; add(box(.95, .025, .2), metal, 0, .48, .02); add(box(.38, .02, .11), metal, 0, .53, .32); add(box(.02, .24, .15), tint, 0, .63, .31); for (const x of [-.22, .22]) add(cyl(.045, .045, .16), dark, x, .43, -.02, Math.PI / 2); add(cyl(.03, .03, .35), dark, 0, .27);
  } else if (i === 2) { // U-Boot
    add(new THREE.CapsuleGeometry(.17, .55, 8, 20), metal, 0, .36, 0, Math.PI / 2); add(box(.13, .2, .24), metal, 0, .58, -.03); add(cyl(.018, .018, .26, 8), dark, 0, .78, -.05); add(box(.03, .03, .1), dark, 0, .9, -.08); add(box(.36, .025, .1), tint, 0, .36, .4); add(box(.025, .3, .1), tint, 0, .36, .4);
  } else if (i === 3) { // Aktenkoffer
    add(box(.72, .46, .2), metal, 0, .4); add(box(.74, .05, .22), tint, 0, .45); add(new THREE.TorusGeometry(.1, .025, 8, 20, Math.PI), dark, 0, .63); for (const x of [-.2, .2]) add(box(.07, .09, .03), dark, x, .47, .11);
  } else if (i === 4) { // Golfball auf Tee, mit Fähnchen
    add(cyl(.1, .03, .22), tint, 0, .23); add(new THREE.IcosahedronGeometry(.25, 3), new THREE.MeshStandardMaterial({ color: '#fafaf5', roughness: .45, flatShading: true }), 0, .55); add(cyl(.012, .012, .95, 8), dark, .27, .55); add(box(.22, .14, .015), tint, .39, .95);
  } else { // Satellit
    add(box(.22, .28, .22), metal, 0, .55); for (const s of [-1, 1]) add(box(.34, .22, .02), tint, s * .31, .55); add(sph(.15, 0, 7, 0, 1.2), metal, 0, .87, 0, Math.PI); add(cyl(.012, .012, .15, 6), dark, 0, .8); add(cyl(.025, .025, .32), dark, 0, .27);
  }
  g.scale.setScalar(1.12); return g;
}
function bunkerMesh() {
  const g = new THREE.Group(), con = new THREE.MeshStandardMaterial({ color: '#7f8a6c', roughness: .85 }), dk = new THREE.MeshStandardMaterial({ color: '#23292a', roughness: .5, metalness: .5 });
  const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); };
  add(new THREE.CylinderGeometry(.16, .2, .16, 8), con, 0, .08, 0); add(new THREE.SphereGeometry(.12, 14, 8, 0, 7, 0, 1.57), con, 0, .16, 0); add(new THREE.CylinderGeometry(.022, .022, .24, 8), dk, 0, .22, .14, 1.4); add(new THREE.BoxGeometry(.18, .03, .05), dk, 0, .1, .165);
  return g;
}
function hqMesh() {
  const g = new THREE.Group(), con = new THREE.MeshStandardMaterial({ color: '#99a083', roughness: .8 }), dk = new THREE.MeshStandardMaterial({ color: '#23292a', metalness: .6, roughness: .4 }), glow = new THREE.MeshBasicMaterial({ color: '#ffcf6b', toneMapped: false }), red = new THREE.MeshBasicMaterial({ color: '#ff3b2a', toneMapped: false });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const b = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(b(1.35, .3, .56), con, 0, .15, 0); add(b(.62, .4, .46), con, -.2, .48, 0); add(b(.64, .07, .48), glow, -.2, .55, 0); add(b(.7, .05, .54), dk, -.2, .7, 0);
  const dish = add(new THREE.SphereGeometry(.17, 18, 10, 0, 7, 0, 1.1), dk, .42, .58, 0); dish.rotation.x = 2.3; add(new THREE.CylinderGeometry(.02, .03, .2, 8), dk, .42, .38, 0);
  add(new THREE.CylinderGeometry(.01, .015, .55, 6), dk, -.38, 1, 0); add(new THREE.SphereGeometry(.035, 8, 8), red, -.38, 1.28, 0);
  return g;
}

export class World {
  constructor(el, { photo, onTile }) {
    this.el = el; this.onTile = onTile; this.tweens = []; this.view = 'overview'; this.active = 0; this.built = {}; this.tokens = []; this.time = 0;
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = .92; el.appendChild(R.domElement);
    const scene = this.scene = new THREE.Scene(); scene.background = new THREE.Color('#1b2536'); scene.fog = new THREE.Fog('#1b2536', 75, 150);
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42; pm.dispose();
    this.camera = new THREE.PerspectiveCamera(40, 1, .1, 250); scene.add(this.camera);
    const sun = new THREE.DirectionalLight('#ffdfb8', 2.7); sun.position.set(-15, 21, 13); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 2, far: 60 }); scene.add(sun, new THREE.HemisphereLight('#a9c4ee', '#5b3a26', .75));

    const C = this.controls = new OrbitControls(this.camera, R.domElement);
    Object.assign(C, { enableDamping: true, dampingFactor: .08, minDistance: 7, maxDistance: 75, maxPolarAngle: 1.45, enablePan: true, screenSpacePanning: false });
    C.addEventListener('start', () => { this.cam = null; if (this.view === 'follow') { this.view = 'free'; this.onView?.('free'); } });
    C.addEventListener('change', () => { C.target.x = THREE.MathUtils.clamp(C.target.x, -10, 10); C.target.z = THREE.MathUtils.clamp(C.target.z, -10, 10); C.target.y = THREE.MathUtils.clamp(C.target.y, 0, 3); });

    this.#board(photo); this.#dice(); this.#picking();
    new ResizeObserver(() => this.resize()).observe(el); this.resize(); this.setView('overview', true);
    let last = performance.now();
    R.setAnimationLoop(now => { const dt = Math.min(.05, (now - last) / 1000); last = now; this.#tick(dt); });
  }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (['overview', 'top'].includes(this.view)) this.setView(this.view, true);
  }
  #mesh(geo, mat, x, y, z, parent = this.scene) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }

  #board(photo) {
    const an = this.renderer.capabilities.getMaxAnisotropy(), wood = texture(woodCanvas(), an); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(4, 4);
    this.#mesh(new THREE.CylinderGeometry(30, 30, 1, 72), new THREE.MeshStandardMaterial({ map: wood, roughness: .5 }), 0, -1, 0);
    const edge = new THREE.MeshStandardMaterial({ color: '#12181a', roughness: .5 });
    this.#mesh(new THREE.BoxGeometry(HALF * 2 + .7, .5, HALF * 2 + .7), edge, 0, -.25, 0);
    this.#mesh(new THREE.PlaneGeometry(INNER * 2, INNER * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texture(innerCanvas(), an), roughness: .9 }), 0, .01, 0);
    this.tiles = TILES.map(t => {
      const p = tilePose(t.id), w = p.corner ? TD : TW, info = t.id === SLOT ? SLOT_FACES.doubt : t;
      const top = new THREE.MeshStandardMaterial({ map: texture(p.corner ? cornerCanvas(t) : tileCanvas(info), an), roughness: .62 });
      const m = this.#mesh(new THREE.BoxGeometry(w - .02, TH, TD - .02), [edge, edge, top, edge, edge, edge], p.x, TH / 2, p.z); m.rotation.y = p.rot; m.userData.tile = t.id; return m;
    });
    this.slotTex = { doubt: this.tiles[SLOT].material[2].map, war: texture(tileCanvas(SLOT_FACES.war), an) }; this.slot = 'doubt';
    this.mortMat = new THREE.MeshBasicMaterial({ map: texture(mortgageCanvas(), an), transparent: true, depthWrite: false });
    this.hover = this.#mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: .3, depthWrite: false }), 0, TH + .012, 0); this.hover.visible = this.hover.castShadow = false;

    this.city = buildDiorama(photo); this.scene.add(this.city);
    // Radar: umlaufender Suchstrahl zwischen Sockel und Feldern
    this.radar = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, p: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; uniform float a,p; void main(){ float r=length(v), d=mod(a-atan(v.y,v.x),6.28318)/6.28318; float beam=pow(1.-d,7.)*.55; float ring=smoothstep(.05,.0,abs(fract(r*1.1)-.5)-.0)*.22; float e=smoothstep(.06,0.,abs(r-7.6)); float ping=smoothstep(.35,0.,abs(r-mix(5.,10.,p)))*(1.-p)*.7; gl_FragColor=vec4(.35,1.,.62,(beam+ring*.5+e*.6+ping)); }` });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(INNER * 2, INNER * 2).rotateX(-Math.PI / 2), this.radar); ring.position.y = .02; this.scene.add(ring);

    // Kartenstapel in zwei Ecken des Innenfelds
    this.decks = {}; const D = INNER - 1.42;
    for (const [k, x, z, r] of [['chest', -D, -D, .78], ['chance', D, D, .78]]) {
      const side = new THREE.MeshStandardMaterial({ color: '#efe6cd', roughness: .8 }), back = texture(cardBack(k), an);
      const m = this.#mesh(new THREE.BoxGeometry(2, .34, 1.4), [side, side, new THREE.MeshStandardMaterial({ map: back, roughness: .6 }), side, side, side], x, .18, z); m.rotation.y = r; this.decks[k] = { m, back };
    }
  }
  #picking() {
    const ray = new THREE.Raycaster(), el = this.renderer.domElement, at = e => { const b = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.camera); return ray.intersectObjects(this.tiles)[0]?.object.userData.tile; };
    let down, touches = 0;
    el.addEventListener('pointerdown', e => { touches++; down = touches === 1 ? [e.clientX, e.clientY] : null; });
    const up = () => { touches = Math.max(0, touches - 1); };
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerup', e => {
      up(); if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;
      if (this.cardDone) return this.cardDone();
      const id = at(e); if (id !== undefined) this.onTile(id);
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || e.buttons) return; const id = this.cardDone ? undefined : at(e); el.style.cursor = id === undefined ? 'grab' : 'pointer'; this.hover.visible = id !== undefined;
      if (id !== undefined) { const p = tilePose(id); this.hover.position.set(p.x, TH + .012, p.z); this.hover.rotation.y = p.rot; this.hover.scale.set(p.corner ? TD : TW, 1, TD); }
    });
  }

  // ---------- Animation ----------
  tween(dur, fn, e = ease) { return new Promise(res => this.tweens.push({ t: 0, dur, fn, e, res })); }
  wait(s) { return this.tween(s, () => {}); }
  #tick(dt) {
    this.time += dt;
    for (const w of [...this.tweens]) { w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(w.e(k)); if (k === 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.res(); } }
    this.city.userData.tick(this.time); this.radar.uniforms.a.value = (this.time * .9) % (Math.PI * 2);
    if (this.view === 'follow') this.cam = this.#pose('follow');
    if (this.cam) {
      const k = 1 - Math.exp(-dt * 4.5); this.camera.position.lerp(this.cam.pos, k); this.controls.target.lerp(this.cam.at, k);
      if (this.view !== 'follow' && this.camera.position.distanceTo(this.cam.pos) < .02) this.cam = null;
    }
    this.controls.update(); this.renderer.render(this.scene, this.camera);
  }
  #pose(name) {
    const a = this.camera.aspect, tan = Math.tan(THREE.MathUtils.degToRad(20));
    if (name === 'top') { const d = Math.max(HALF + .6, (HALF + .6) / a) / tan + .6; return { pos: V(0, d, 1.6), at: V(0, 0, 0) }; }
    if (name === 'follow') {
      const tk = this.tokens[this.active], p = tk?.position ?? V(0, 0, 0), dir = V(p.x, 0, p.z); if (dir.lengthSq() < 1) dir.set(0, 0, 1);
      dir.normalize(); const f = a < 1 ? 1.25 : 1; return { pos: V(p.x + dir.x * 7.5 * f, 7.2 * f, p.z + dir.z * 7.5 * f), at: V(p.x * .86, .3, p.z * .86) };
    }
    const el = a < 1 ? .98 : .76, d = Math.max(31.5, HALF / (tan * a) + 9.5); return { pos: V(0, Math.sin(el) * d, Math.cos(el) * d), at: V(0, .3, a < 1 ? .4 : .9) };
  }
  setView(name, snap) {
    this.view = name === 'reset' ? 'overview' : name; const p = this.#pose(this.view); this.cam = p;
    if (snap || name === 'reset') { this.camera.position.copy(p.pos); this.controls.target.copy(p.at); this.cam = null; this.controls.update(); }
    this.onView?.(this.view);
  }

  // ---------- Würfel: echte Starrkörper-Physik ----------
  // Der Wurf wird vorab simuliert; danach wird der Würfel so beschriftet, dass oben die Zahl des Hosts liegt.
  // Dadurch rollt er physikalisch korrekt und alle Geräte sehen trotzdem dasselbe Ergebnis.
  #dice() {
    const pip = n => texture((() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 128, 128); g.fillStyle = n === 1 ? '#c2281d' : '#16211d'; const p = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]; p.forEach(i => { g.beginPath(); g.arc(30 + i % 3 * 34, 30 + Math.floor(i / 3) * 34, n === 1 ? 19 : 13, 0, 7); g.fill(); }); return c; })());
    const mats = [1, 6, 2, 5, 3, 4].map(n => new THREE.MeshStandardMaterial({ map: pip(n), roughness: .3 }));
    this.dice = [0, 1].map(i => this.#mesh(new THREE.BoxGeometry(DIE, DIE, DIE), mats, -1 + i * 2, DIE / 2, 6.55));
  }
  #simulate(seed) {
    const rnd = () => (seed = (seed * 16807 + 11) % 2147483647) / 2147483647;
    for (let tries = 0; tries < 25; tries++) {
      const w = new CANNON.World({ gravity: new CANNON.Vec3(0, -38, 0) }); w.allowSleep = true; w.defaultContactMaterial.friction = .25; w.defaultContactMaterial.restitution = .42;
      const wall = (x, y, z, rx, ry) => { const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() }); b.position.set(x, y, z); b.quaternion.setFromEuler(rx, ry, 0); w.addBody(b); };
      wall(0, 0, 0, -Math.PI / 2, 0); wall(0, 0, PLINTH.base + .1, 0, 0); wall(0, 0, INNER - .02, Math.PI, 0); wall(-4.9, 0, 0, 0, Math.PI / 2); wall(4.4, 0, 0, 0, -Math.PI / 2);
      const hits = []; let step = 0;
      const bodies = [0, 1].map(i => {
        const b = new CANNON.Body({ mass: 1, shape: new CANNON.Box(new CANNON.Vec3(DIE / 2, DIE / 2, DIE / 2)), sleepSpeedLimit: .25, sleepTimeLimit: .25, angularDamping: .12, linearDamping: .08 });
        b.position.set(-4 + i * 1.3, 2.6 + i * .5, 6.3 + rnd() * .5); b.velocity.set(6 + rnd() * 5, 1 + rnd() * 2, (rnd() - .5) * 4); b.angularVelocity.set((rnd() - .5) * 30, (rnd() - .5) * 30, -8 - rnd() * 18); b.quaternion.setFromEuler(rnd() * 6, rnd() * 6, rnd() * 6);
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
    const sim = this.#simulate(seed || 1), axis = n => [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), V(0, 0, -1), V(0, -1, 0), V(-1, 0, 0)][n - 1];
    if (!sim) { this.dice.forEach((m, i) => m.quaternion.setFromUnitVectors(axis(d[i]), V(0, 1, 0))); return; }
    const fix = d.map((n, i) => new THREE.Quaternion().setFromUnitVectors(axis(n), sim.up[i])), hits = [...sim.hits], N = sim.frames.length - 1;
    let last = -9;
    await this.tween(N / 60, k => {
      const f = k * N, a = Math.floor(f), b = Math.min(N, a + 1);
      this.dice.forEach((m, i) => { m.position.lerpVectors(sim.frames[a][i][0], sim.frames[b][i][0], f - a); m.quaternion.slerpQuaternions(sim.frames[a][i][1], sim.frames[b][i][1], f - a).multiply(fix[i]); });
      while (hits.length && hits[0][0] <= f * 2) { const h = hits.shift(); if (h[0] - last > 4) { play('dice', h[1]); last = h[0]; } }
    }, k => k);
    await this.wait(.25);
  }
  topFaces() { const vals = [[V(1, 0, 0), 1], [V(-1, 0, 0), 6], [V(0, 1, 0), 2], [V(0, -1, 0), 5], [V(0, 0, 1), 3], [V(0, 0, -1), 4]]; return this.dice.map(m => vals.reduce((b, [a, n]) => { const y = a.clone().applyQuaternion(m.quaternion).y; return y > b[0] ? [y, n] : b; }, [-2, 0])[1]); }

  // ---------- Figuren ----------
  #seat(i, pos, held) {
    const t = tilePose(pos), o = t.corner ? (held ? V(((i % 3) - 1) * .7 + .2, 0, -.9 + Math.floor(i / 3) * .75) : V(((i % 3) - 1) * .8, 0, .35 + Math.floor(i / 3) * .8)) : V(i % 2 ? .4 : -.4, 0, -.25 + Math.floor(i / 2) * .72);
    return o.applyAxisAngle(V(0, 1, 0), t.rot).add(V(t.x, TH, t.z));
  }
  async #hop(m, to, dur, h) { const a = m.position.clone(); await this.tween(dur, k => { m.position.lerpVectors(a, to, k); m.position.y = TH + Math.sin(k * Math.PI) * h; }, k => k); play('step'); }
  async moveToken(i, from, to, back) {
    const m = this.tokens[i], n = back ? (from - to + 40) % 40 : (to - from + 40) % 40, dur = n > 12 ? 1.9 / n : .17;
    for (let s = 1; s <= n; s++) { const p = (from + (back ? -s : s) + 40) % 40; m.rotation.y = tilePose(p).rot; await this.#hop(m, this.#seat(i, p), dur, .55); }
  }
  async jail(i) { play('jail'); const m = this.tokens[i]; await this.#hop(m, this.#seat(i, 10, true), .8, 4); }

  // ---------- Karten ----------
  async showCard(deck, i, auto) {
    const D = this.decks[deck], cam = this.camera, g = new THREE.Group(), basic = (map, side) => new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false, depthTest: false, transparent: true, side });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(1, .7), basic(texture(cardFront(deck, CARDS[deck][i]), 8), THREE.FrontSide)), back = new THREE.Mesh(new THREE.PlaneGeometry(1, .7).rotateY(Math.PI), basic(D.back, THREE.FrontSide));
    const stamp = new THREE.Mesh(new THREE.PlaneGeometry(.48, .138), basic(texture(stampCanvas(DECKS[deck].stamp), 8), THREE.FrontSide));
    front.renderOrder = back.renderOrder = 10; stamp.renderOrder = 11; stamp.position.set(.225, -.215, .001); stamp.rotation.z = .16; stamp.visible = false; g.add(front, back, stamp); cam.add(g);
    cam.updateMatrixWorld(); const start = cam.worldToLocal(D.m.position.clone().setY(.5)), z = -4, h = 2 * -z * Math.tan(THREE.MathUtils.degToRad(20)), size = Math.min(h * cam.aspect * .92, h * .8 / .7);
    play('card'); const free = this.controls.enabled; this.controls.enabled = false;
    await this.tween(.75, k => { g.position.lerpVectors(start, V(0, 0, z), k); g.scale.setScalar(THREE.MathUtils.lerp(.35, size, k)); g.rotation.set((1 - k) * -1, Math.PI * (1 - k), 0); });
    stamp.visible = true; await this.tween(.2, k => stamp.scale.setScalar(3.2 - 2.2 * k), k => k ** 3); play('stamp');
    await this.tween(.14, k => { g.position.x = Math.sin(k * Math.PI * 3) * .035 * (1 - k); });
    let timer; await new Promise(r => { this.cardDone = r; this.onCard?.(true, CARDS[deck][i].x); timer = setTimeout(r, auto); }); clearTimeout(timer); this.cardDone = null; this.onCard?.(false);
    await this.tween(.35, k => { g.position.y = -k * 3.4; g.rotation.z = -k * .5; }); cam.remove(g); this.controls.enabled = free;
    g.children.forEach(m => { m.geometry.dispose(); if (m !== back) m.material.map.dispose(); m.material.dispose(); });
  }
  ping() { play('radar'); this.tween(1.3, k => { this.radar.uniforms.p.value = k === 1 ? 0 : k; }, k => k).then(() => { this.radar.uniforms.p.value = 0; }); }
  async dome() { const d = this.city.userData.dome; d.visible = true; play('radar'); await this.tween(1.5, k => { d.material.opacity = Math.sin(k * Math.PI) * .55; d.rotation.y = k * .6; }, k => k); d.visible = false; }
  async flip(slot) {
    if (slot === this.slot) return; this.slot = slot; const m = this.tiles[SLOT];
    await this.tween(.35, k => { m.position.y = TH / 2 + k * 1.1; m.rotation.x = k * Math.PI / 2; }); m.material[2].map = this.slotTex[slot]; await this.tween(.35, k => { m.position.y = TH / 2 + (1 - k) * 1.1; m.rotation.x = -(1 - k) * Math.PI / 2; }); m.rotation.x = 0;
  }

  // ---------- Endzustand übernehmen (Quelle der Wahrheit) ----------
  sync(S) {
    this.active = S.cur;
    if (this.tokens.length !== S.players.length) { this.tokens.forEach(t => this.scene.remove(t)); this.tokens = S.players.map((_, i) => { const t = tokenMesh(i, PLAYER_COLORS[i]); this.scene.add(t); return t; }); }
    S.players.forEach((p, i) => { const t = this.tokens[i]; t.visible = !p.out; t.position.copy(this.#seat(i, p.pos, p.held)); t.rotation.y = tilePose(p.pos).rot; });
    if (S.slot !== this.slot) { this.slot = S.slot; this.tiles[SLOT].material[2].map = this.slotTex[S.slot]; }
    for (const t of TILES) {
      const o = S.own[t.id], key = o ? `${o.o}|${o.h}|${o.m}` : '', cur = this.built[t.id]; if ((cur?.key ?? '') === key) continue;
      if (cur) { this.scene.remove(cur.g); delete this.built[t.id]; } if (!o) continue;
      const g = new THREE.Group(), p = tilePose(t.id); g.position.set(p.x, TH, p.z); g.rotation.y = p.rot;
      const tint = new THREE.MeshStandardMaterial({ color: PLAYER_COLORS[o.o], roughness: .45, emissive: PLAYER_COLORS[o.o], emissiveIntensity: .25 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(TW - .12, .1, .16), tint); bar.position.set(0, .05, TD / 2 + .1); bar.castShadow = true; g.add(bar); // Besitzerleiste am Rand
      if (o.m) { const q = new THREE.Mesh(new THREE.PlaneGeometry(TW - .04, TD - .04).rotateX(-Math.PI / 2), this.mortMat); q.position.y = .008; g.add(q); }
      if (o.h === 5) { const h = hqMesh(); h.position.z = -1.14; g.add(h); } else for (let i = 0; i < o.h; i++) { const b = bunkerMesh(); b.position.set((i - (o.h - 1) / 2) * .42, 0, -1.14); g.add(b); }
      if (o.h && o.h !== (cur?.h ?? 0)) this.tween(.45, k => { g.children.forEach(c => { if (c.isGroup) c.scale.setScalar(Math.max(.01, k)); }); }, k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
      this.scene.add(g); this.built[t.id] = { g, key, h: o.h };
    }
  }
}
