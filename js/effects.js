// Sichtbare Effekte: Banner, Konfetti, Funken, Lichtbögen, Schabbat-Stimmung, Schere, Haftkäfig, aufklappende Stadt.
import * as THREE from 'three';
import { canvas, texture, bannerCanvas, FONT } from './textures.js';
import { PLAYER_COLORS } from './data.js';
import { play } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
const PARTY = ['#ff4d5a', '#ffc93c', '#3fc1ff', '#7be06a', '#c86bff', '#ffffff'], GOLD = ['#ffd766', '#f2b632', '#fff0b8', '#d99a1f'];
const back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // federt am Ende leicht über
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

export class Effects {
  constructor(world, { top, city, poses }) {
    this.w = world; this.top = top; this.live = []; this.time = 0; this.dusk = 0; this.night = false; const S = this.scene = world.scene;
    this.dot = texture(canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
    this.gold = new THREE.MeshStandardMaterial({ color: '#f0b83a', metalness: 1, roughness: .22, envMap: S.environment, envMapIntensity: 1.2, emissive: '#6b4300', emissiveIntensity: .5 });
    this.#domes(poses); this.motes = this.#motes(240, 9.6, 8, .34); this.motes.position.y = top; S.add(this.motes);
    // Leuchtring unter der Figur, die am Zug ist
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.5, .66, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); this.ring.visible = false; S.add(this.ring);
    this.city = city.clone(); this.city.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); this.city.visible = false; S.add(this.city);
    this.candles = this.#candles(); S.add(this.candles); this.cage = this.#cage(); S.add(this.cage);
  }
  #domes(poses) {
    const n = poses.length, geo = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    const mat = new THREE.ShaderMaterial({ ...add, uniforms: { time: { value: 0 }, on: { value: 0 } },
      vertexShader: 'uniform float time; varying vec3 vN, vV; varying float vH, vF; void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-p.xyz); vH = position.y; float s = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3; vF = .84 + .1 * sin(time * 6.3 + s) + .06 * sin(time * 11.7 + s * 2.); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float on; varying vec3 vN, vV; varying float vH, vF; void main(){ float f = pow(1. - abs(dot(normalize(vN), vV)), 1.8); vec3 c = mix(vec3(1., .24, .02), vec3(1., .55, .14), f); gl_FragColor = vec4(c, on * vF * (.07 + .4 * f + .12 * (1. - vH))); #include <colorspace_fragment>\n}'.replace('#include', '\n#include') });
    this.domes = new THREE.InstancedMesh(geo, mat, n); this.domes.visible = false;
    poses.forEach((p, i) => this.domes.setMatrixAt(i, m4.compose(V(p.x, this.top + .01, p.z), q.setFromAxisAngle(V(0, 1, 0), p.rot), p.corner ? V(1.34, 1.25, 1.34) : V(.8, 1, 1.34)))); this.domes.frustumCulled = false; this.scene.add(this.domes);
  }
  // Aufsteigende Goldpartikel in einem Quader
  #motes(n, w, h, size) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([rnd(-w, w), 0, rnd(-w, w)], i * 3); s[i] = Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, uniforms: { time: { value: 0 }, on: { value: 0 }, map: { value: this.dot }, px: { value: 600 } },
      vertexShader: `uniform float time, px; attribute float seed; varying float a; void main(){ float k = fract(seed + time * (.06 + seed * .05) * ${(8 / h).toFixed(2)}); vec3 p = position; p.y = k * ${h.toFixed(1)}; p.x += sin(time * .8 + seed * 40.) * ${(w * .05).toFixed(2)}; a = sin(k * 3.14159) * (.6 + .4 * sin(time * 5. + seed * 90.)); vec4 v = modelViewMatrix * vec4(p, 1.); gl_PointSize = ${size.toFixed(2)} * (.5 + seed) * px / -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform sampler2D map; uniform float on; varying float a; void main(){ gl_FragColor = vec4(1., .72, .28, texture2D(map, gl_PointCoord).a * a * on);\n#include <colorspace_fragment>\n}' }));
    m.frustumCulled = false; m.visible = false; return m;
  }
  #candles() {
    const G = new THREE.Group(), wax = new THREE.MeshStandardMaterial({ color: '#fbf3df', roughness: .6 }), silver = new THREE.MeshStandardMaterial({ color: '#d5d8de', metalness: 1, roughness: .25, envMap: this.scene.environment });
    this.flames = [-1, 1].map(s => {
      const c = new THREE.Group(); c.position.x = s * .95; G.add(c); const part = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; c.add(o); };
      part(new THREE.LatheGeometry([[0, 0], [.55, 0], [.5, .1], [.14, .25], [.1, .6], [.22, .72], [.1, .84], [.1, 1.2], [.32, 1.34], [.3, 1.42], [0, 1.42]].map(a => new THREE.Vector2(...a)), 24), silver, 0); part(new THREE.CylinderGeometry(.15, .16, 1.1, 16), wax, 1.95);
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: '#ffb648', ...add })); f.position.y = 2.78; f.userData.k = 0; c.add(f); return f;
    });
    G.visible = false; return G;
  }
  #cage() {
    const G = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#3d4247', metalness: .9, roughness: .35, envMap: this.scene.environment }), bar = new THREE.CylinderGeometry(.035, .035, 1.7, 8), W = 1, D = .85;
    const at = (geo, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; G.add(o); };
    for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) { at(bar, -W + i * W * .4, .85, s * D); if (i % 5) at(bar, s * W, .85, -D + i * D * .4); }
    for (const y of [.05, 1.7]) for (const s of [-1, 1]) { at(new THREE.BoxGeometry(W * 2 + .1, .08, .1), 0, y, s * D); at(new THREE.BoxGeometry(.1, .08, D * 2 + .1), s * W, y, 0); }
    G.visible = false; return G;
  }

  tick(dt) {
    const T = this.time += dt; for (const e of [...this.live]) { e.t += dt; if (e.t >= e.life) { this.live.splice(this.live.indexOf(e), 1); e.end(); } else e.step(dt, e.t / e.life); }
    // Schabbat: Abendlicht, Kuppeln und Goldstaub blenden weich ein und aus
    const w = this.w, goal = this.night ? 1 : 0; if (this.dusk !== goal || !this.base) {
      this.dusk = Math.abs(goal - this.dusk) < .002 ? goal : this.dusk + (goal - this.dusk) * (1 - Math.exp(-dt * 1.6)); const k = this.dusk, L = THREE.MathUtils.lerp, S = this.scene;
      this.base ??= { sun: w.sun.color.clone(), sky: S.background.clone(), warm: new THREE.Color('#ff9d55'), eve: new THREE.Color('#c07a62') };
      w.sun.intensity = L(2.35, .62, k); w.sun.color.lerpColors(this.base.sun, this.base.warm, k); w.hemi.intensity = L(1.05, .4, k); S.environmentIntensity = L(.38, .2, k); S.background.lerpColors(this.base.sky, this.base.eve, k); S.fog.color.copy(S.background); w.room.userData.mood(k);
      this.domes.visible = this.motes.visible = k > .01; this.domes.material.uniforms.on.value = k; this.motes.material.uniforms.on.value = k;
    }
    this.domes.material.uniforms.time.value = T; const px = w.renderer.domElement.height / 2 / w.tan; for (const m of [this.motes, ...w.tokens.map(t => t.userData.aura).filter(Boolean)]) { m.material.uniforms.time.value = T; m.material.uniforms.px.value = px; }
    this.flames.forEach((f, i) => { const k = f.userData.k * (1 + .12 * Math.sin(T * 13 + i * 2) + .06 * Math.sin(T * 29 + i)); f.scale.set(.75 * k, 1.35 * k, 1); f.visible = k > .01; });
    const t = w.tokens[w.active]; this.ring.visible = !!t?.visible && w.mode !== 'lobby'; if (this.ring.visible) { this.ring.material.color.set(PLAYER_COLORS[w.active]); this.ring.position.set(t.position.x, this.top + .03, t.position.z); this.ring.scale.setScalar(1 + .1 * Math.sin(T * 3.4)); this.ring.material.opacity = .75 + .2 * Math.sin(T * 3.4); }
  }
  #run(life, step, end) { this.live.push({ t: 0, life, step, end }); }

  // Banner aus Stoff, das vor der Kamera aufspringt und weht
  async banner(text, secs = 2.6, sub = '') {
    const w = this.w, cam = w.camera, z = -5, H = -2 * z * w.tan, wide = Math.min(H * cam.aspect * .92, H * 1.15), geo = new THREE.PlaneGeometry(1, .3, 40, 4), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texture(bannerCanvas(text, sub)), transparent: true, toneMapped: false, fog: false, depthTest: false, side: THREE.DoubleSide })), p = geo.attributes.position;
    m.renderOrder = 12; m.position.set(0, H * -.27, z); cam.add(m);
    this.#run(secs + 1.2, () => { for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 9 - this.time * 4) * .022); } p.needsUpdate = true; }, () => {});
    await w.tween(.55, k => { m.scale.setScalar(Math.max(.01, wide * back(k))); m.rotation.z = (1 - k) * -.5; }, k => k); await w.wait(secs); await w.tween(.35, k => { m.scale.set(wide * (1 + k * .15), Math.max(.01, wide * (1 - k)), 1); m.material.opacity = 1 - k; });
    cam.remove(m); geo.dispose(); m.material.map.dispose(); m.material.dispose();
  }
  // Konfetti: regnet aus der Höhe oder platzt an einem Punkt auf
  confetti({ at = V(0, 9, 0), n = 340, gold = false, burst = false, area = 6 } = {}) {
    const cols = gold ? GOLD : PARTY, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.26, .15), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), n), C = new THREE.Color(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), s = V(1, 1, 1), floor = this.top + .03;
    const P = Array.from({ length: n }, (_, i) => { m.setColorAt(i, C.set(cols[i % cols.length])); const a = rnd(0, 6.283), v = rnd(1, burst ? 5.5 : 2); return { p: burst ? at.clone() : V(at.x + rnd(-area, area), at.y + rnd(0, 7), at.z + rnd(-area, area)), v: V(Math.cos(a) * v, burst ? rnd(5, 11) : rnd(-2, 0), Math.sin(a) * v), r: [rnd(0, 6), rnd(0, 6), rnd(0, 6)], w: [rnd(-9, 9), rnd(-9, 9), rnd(-5, 5)], o: rnd(0, 6) }; });
    m.frustumCulled = false; this.scene.add(m); play('confetti');
    this.#run(burst ? 3.6 : 6, (dt, k) => {
      P.forEach((c, i) => { if (c.p.y > floor) { c.v.y = Math.max(c.v.y - 12 * dt, -3.4); c.v.x *= 1 - dt; c.v.z *= 1 - dt; c.p.addScaledVector(c.v, dt); c.p.x += Math.sin(this.time * 4 + c.o) * dt * .9; for (let j = 0; j < 3; j++) c.r[j] += c.w[j] * dt; } else { c.p.y = floor + i * .00004; c.r[0] = Math.PI / 2; c.r[1] = 0; } m.setMatrixAt(i, M.compose(c.p, q.setFromEuler(E.set(...c.r)), s.setScalar(k > .82 ? Math.max(.001, (1 - k) / .18) : 1))); }); m.instanceMatrix.needsUpdate = true;
    }, () => { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.dispose(); });
  }
  // Funken oder Staub von einem Punkt
  burst(at, { color = '#ffd36b', n = 34, speed = 3.4, up = 3.4, size = .34, life = .9, dust = false } = {}) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), v = []; for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), s = rnd(.3, 1) * speed; v.push([Math.cos(a) * s, rnd(.2, 1) * up, Math.sin(a) * s]); p.set([at.x, at.y, at.z], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: this.dot, color, size, transparent: true, depthWrite: false, blending: dust ? THREE.NormalBlending : THREE.AdditiveBlending })); m.frustumCulled = false; this.scene.add(m);
    this.#run(life, (dt, k) => { v.forEach((u, i) => { u[1] -= (dust ? 4 : 7) * dt; p[i * 3] += u[0] * dt; p[i * 3 + 1] = Math.max(this.top + .02, p[i * 3 + 1] + u[1] * dt); p[i * 3 + 2] += u[2] * dt; u[0] *= 1 - 2 * dt; u[2] *= 1 - 2 * dt; }); g.attributes.position.needsUpdate = true; m.material.opacity = (1 - k) * (dust ? .55 : 1); }, () => { this.scene.remove(m); g.dispose(); m.material.dispose(); });
  }
  // Welle, die sich auf dem Brett ausbreitet
  pulse(at, color = '#ffffff', size = 2.2, life = .7) {
    const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.position.set(at.x, this.top + .04, at.z); this.scene.add(m);
    this.#run(life, (_, k) => { m.scale.setScalar(.2 + size * (1 - (1 - k) ** 2)); m.material.opacity = (1 - k) * .9; }, () => { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
  }
  // Kleine Geldszene auf dem Tisch vor einer Figur: Symbol springt auf, dazu ein kurzer Effekt. n > 0 = Einnahme. at: Mitte der Geldreihe, yaw: Blickrichtung des Platzes
  purse(kind, icon, n, at, yaw, note) {
    const S = this.scene, plus = n > 0, tone = plus ? '#35c96f' : '#ff5a4d', G = new THREE.Group(), big = Math.min(1, Math.log10(Math.abs(n) + 1) / 3), own = [], L = 1.9; G.position.copy(at); G.rotation.y = yaw; S.add(G);
    const hold = o => { own.push(o); return o; }, mesh = (g, m) => { const o = new THREE.Mesh(hold(g), hold(m)); G.add(o); return o; }, flat = o => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...o });
    const map = hold(texture(canvas(512, 224, (g, w, h) => { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 14; g.fillStyle = 'rgba(16,24,33,.94)'; g.beginPath(); g.roundRect(70, 44, w - 90, h - 88, 68); g.fill(); g.lineWidth = 7; g.strokeStyle = tone; g.stroke(); g.beginPath(); g.arc(112, h / 2, 88, 0, 7); g.fill(); g.stroke(); g.shadowBlur = 0; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `98px ${FONT}, sans-serif`; g.fillText(icon, 112, h / 2 + 8); const t = `${plus ? '+' : '−'}${Math.abs(n)}$`; let s = 92; do g.font = `600 ${s -= 4}px ${FONT}`; while (g.measureText(t).width > 250); g.fillStyle = tone; g.fillText(t, 344, h / 2 + 5); }), 2));
    const sign = new THREE.Sprite(hold(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }))); sign.renderOrder = 9; G.add(sign); const near = THREE.MathUtils.clamp(this.w.camera.position.distanceTo(at) / 30, .85, 1.7), way = V(Math.cos(yaw), 0, -Math.sin(yaw)).dot(V(1, 0, 0).applyQuaternion(this.w.camera.quaternion)) < 0 ? -1 : 1; // weit weg etwas größer; Kurven laufen immer von links nach rechts
    const bob = k => { const e = k < .16 ? Math.max(.01, back(k / .16)) : k > .84 ? Math.max(.01, 1 - (k - .84) / .16) : 1; sign.scale.set(6.4 * e * near, 2.8 * e * near, 1); sign.position.y = 4.2 + (plus ? 1.1 : -.5) * k + .08 * Math.sin(this.time * 5); }; bob(0); let step = () => {};
    if (this.w.still) { /* nur das Symbol */ }
    else if (kind === 'coins' || kind === 'spend') { // Münzen sprudeln auf den Stapel oder springen davon
      const c = Math.round(10 + 22 * big), I = new THREE.InstancedMesh(hold(new THREE.CylinderGeometry(.34, .34, .09, 20)), this.gold, c), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(), s = V(1, 1, 1); I.castShadow = true; I.frustumCulled = false; G.add(I);
      const P = Array.from({ length: c }, (_, i) => { const a = rnd(0, 6.283), r = rnd(.4, 1); return plus ? { d: i / c * .55, x: rnd(-5, 5), y: rnd(6, 8.5), z: rnd(-1, 1), vx: 0, vz: 0, vy: -2, w: rnd(6, 14), a } : { d: i / c * .3, x: rnd(-2, 2), y: .2, z: 0, vx: Math.cos(a) * 3.4 * r, vz: -2.4 - 3 * r, vy: rnd(6, 9), w: rnd(8, 16), a }; });
      step = (dt, k) => { const t = k * L; P.forEach((p, i) => { if (t > p.d) { p.vy -= 26 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; if (p.y < .06) { p.y = .06; p.vy = p.vy < -3 ? p.vy * -.38 : 0; p.vx *= .6; p.vz *= .6; p.w *= .5; } } const lie = p.y <= .07 && !p.vy; E.set(lie ? 0 : t * p.w + p.a, p.a, 0); I.setMatrixAt(i, M.compose(V(p.x, p.y + i * .0004, p.z), q.setFromEuler(E), s.setScalar(t < p.d ? .001 : k > .8 ? Math.max(.001, (1 - k) / .2) : 1))); }); I.instanceMatrix.needsUpdate = true; }; own.push(I);
    } else if (kind === 'rain' || kind === 'fly' || kind === 'burn') { // Scheine: segeln herab, flattern davon oder verbrennen
      const c = Math.round(5 + 9 * big), B = Array.from({ length: c }, (_, i) => { const m = new THREE.Mesh(this.w.noteGeo, hold(note.clone())); m.material.transparent = true; m.scale.setScalar(.72); m.castShadow = kind !== 'burn'; G.add(m); return { m, d: i / c * .5, x: rnd(-4.6, 4.6), z: rnd(-1.4, .6), p: rnd(0, 6), s: rnd(.8, 1.25), r: rnd(-.6, .6) }; });
      if (kind === 'burn') B.forEach(b => { b.f = new THREE.Sprite(hold(new THREE.SpriteMaterial({ map: this.dot, color: '#ff8a2a', ...add }))); G.add(b.f); });
      step = (_, k) => { const t = k * L; for (const b of B) { const u = THREE.MathUtils.clamp((t - b.d) / 1.15, 0, 1), sw = Math.sin(t * 5 * b.s + b.p); b.m.visible = u > 0 && u < 1 || kind === 'rain' && u === 1; let o = 1;
        if (kind === 'rain') { b.m.position.set(b.x + sw * .8 * (1 - u), .1 + 7 * (1 - u) ** 1.3, b.z); b.m.rotation.set(sw * .7 * (1 - u), b.r, Math.cos(t * 4 + b.p) * .5 * (1 - u)); o = Math.min(1, u * 5, (1 - k) * 6); }
        else if (kind === 'fly') { b.m.position.set(b.x * (1 + u * .6) + sw * .7 * u, .15 + 7.5 * u ** 1.4, b.z - 5 * u * u); b.m.rotation.set(sw * 1.1 * u, b.r + u * 2.4 * Math.sign(b.x), Math.cos(t * 6 + b.p) * u); o = Math.min(1, (1 - u) * 2.5); }
        else { b.m.position.set(b.x, .15 + .9 * u, b.z); b.m.rotation.set(sw * .15, b.r, sw * .2 * u); b.m.scale.set(.72 * (1 - u * .75), .72, .72 * (1 - u * .6)); b.m.material.color.setScalar(Math.max(.05, 1 - u * 1.3)); o = Math.min(1, (1 - u) * 3); b.f.visible = b.m.visible; b.f.position.set(b.x + sw * .15, .5 + 1.7 * u, b.z); b.f.scale.set(1.5 * Math.sin(u * 3.14), 2.4 * Math.sin(u * 3.14), 1); }
        b.m.material.opacity = o; } };
    } else if (kind === 'chart') { // Kursbalken wachsen oder fallen, darüber ein Pfeil
      const bars = [0, 1, 2, 3, 4].map(i => { const m = mesh(new THREE.BoxGeometry(.8, 1, .8).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: tone, roughness: .35, transparent: true })); m.position.x = way * (-2.4 + i * 1.2); m.castShadow = true; m.userData.h = (plus ? .5 + i * .55 : 2.7 - i * .55) + rnd(-.1, .1); return m; });
      step = (_, k) => { const t = k * L; bars.forEach((m, i) => { const u = THREE.MathUtils.clamp((t - i * .1) / .4, .001, 1); m.scale.y = Math.max(.01, m.userData.h * (plus ? back(u) : 1.15 - .15 * back(u))); m.material.opacity = Math.min(1, u * 4, (1 - k) * 5); }); };
    } else { // Stempel kracht auf den Tisch
      const st = new THREE.Group(), wood = hold(new THREE.MeshStandardMaterial({ color: '#7a3f22', roughness: .4 })), iron = hold(new THREE.MeshStandardMaterial({ color: '#2b2f35', roughness: .4, metalness: .5 })), part = (g, m, y) => { const o = new THREE.Mesh(hold(g), m); o.position.y = y; o.castShadow = true; st.add(o); }; part(new THREE.BoxGeometry(3.4, .5, 1.7), iron, .25); part(new THREE.CylinderGeometry(.32, .5, 1.4, 20), wood, 1.2); part(new THREE.SphereGeometry(.62, 20, 14), wood, 2.1); G.add(st);
      const ink = mesh(new THREE.PlaneGeometry(4.4, 2.2).rotateX(-Math.PI / 2), flat({ map: hold(texture(canvas(256, 128, (g, w, h) => { g.strokeStyle = g.fillStyle = '#d3221c'; g.lineWidth = 9; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 14); g.stroke(); g.font = `700 50px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BEZAHLT', w / 2, h / 2 + 4); }), 2)), opacity: 0 })); ink.position.set(0, .12, 0); ink.rotation.y = .09; let hit = false;
      step = (_, k) => { const t = k * L, y = t < .28 ? 6 * (1 - (t / .28) ** 2) : t < .5 ? 0 : 7 * ((t - .5) / .5) ** 1.6; st.position.y = .12 + y; st.visible = t < 1; st.rotation.y = .09; ink.material.opacity = t < .28 ? 0 : Math.min(.92, (1 - k) * 4); if (t >= .28 && !hit) { hit = true; play('tableslam', .6); this.burst(G.position.clone().setY(this.top + .1), { color: '#8d867b', dust: true, n: 22, size: .5, speed: 4, up: 1.4, life: .6 }); } };
    }
    if (plus && !this.w.still) this.pulse(at, tone, 5, .8); step(0, 0); this.#run(L, (dt, k) => { bob(k); step(dt, k); }, () => { S.remove(G); own.forEach(o => o.dispose?.()); });
  }
  // Leuchtende Bögen verbinden die Figuren reihum
  arcs(points, secs = 3) {
    const n = points.length === 2 ? 1 : points.length; play('arc');
    for (let i = 0; i < n; i++) {
      const a = points[i].clone().setY(this.top + .9), b = points[(i + 1) % points.length].clone().setY(this.top + .9), d = a.distanceTo(b), mid = a.clone().lerp(b, .5); if (d < .1) { a.x -= .4; b.x += .4; } mid.y += 2 + d * .32; const curve = new THREE.QuadraticBezierCurve3(a, mid, b), color = PARTY[i % 5];
      for (const [r, o, c] of [[.05, 1, '#fff6d6'], [.19, .62, color]]) {
        const geo = new THREE.TubeGeometry(curve, 48, r, 8), m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, opacity: o, ...add, blending: o < 1 ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false })), N = geo.index.count, step = N / 48; geo.setDrawRange(0, 0); this.scene.add(m);
        this.#run(secs, (_, k) => { const e = Math.min(1, k / .25), s = Math.max(0, (k - .75) / .25), A = Math.floor(s * 48) * step; geo.setDrawRange(A, Math.max(0, Math.ceil(e * 48) * step - A)); m.material.opacity = o * (.75 + .25 * Math.sin(this.time * 14 + i)); }, () => { this.scene.remove(m); geo.dispose(); m.material.dispose(); });
      }
    }
  }
  // Kleine goldene Schere über der Figur: schwebt ein, schnippt, verschwindet
  async scissors(token, yaw) {
    const w = this.w, G = new THREE.Group(), half = [-1, 1].map(s => {
      const h = new THREE.Group(), blade = new THREE.Shape([[0, -.12], [.13 * s, 0], [.1 * s, .5], [-.02 * s, 1.15], [-.04 * s, .4]].map(a => new THREE.Vector2(...a))), b = new THREE.Mesh(new THREE.ExtrudeGeometry(blade, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }), this.gold); b.position.z = s * .035 - .025; h.add(b);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .5, 10), this.gold); arm.position.set(-.1 * s, -.32, 0); arm.rotation.z = -.38 * s; h.add(arm); const r = new THREE.Mesh(new THREE.TorusGeometry(.2, .05, 10, 28), this.gold); r.position.set(-.26 * s, -.74, 0); h.add(r); G.add(h); return h;
    });
    const pin = new THREE.Mesh(new THREE.SphereGeometry(.075, 14, 10), this.gold); G.add(pin); G.traverse(o => { o.castShadow = true; }); this.scene.add(G);
    const open = a => { half[0].rotation.z = -a; half[1].rotation.z = a; }, base = token.position.clone().add(V(0, 2.75, 0)); let hover = 0; open(.42); G.rotation.set(0, yaw, .5);
    const pos = y => { G.position.copy(base); G.position.y += y + Math.sin(this.time * 3) * .06; }; play('zoom');
    await w.tween(.7, k => { pos((1 - k) * 2.5); G.scale.setScalar(Math.max(.01, k * 1.05)); G.rotation.y = yaw + (1 - k) * 7; });
    for (let i = 0; i < 3; i++) { await w.tween(.13, k => { open(.42 * (1 - k)); pos(hover); }); play('snip'); this.burst(G.position.clone().add(V(-.4, .6, 0)), { n: 14, speed: 1.6, up: 1.6, size: .24, life: .5 }); await w.tween(.2, k => { open(.42 * k); pos(hover); }); }
    return async () => { await w.tween(.5, k => { pos(k * 2.5); G.scale.setScalar(Math.max(.01, 1.05 * (1 - k))); G.rotation.y = yaw + k * 7; }); this.scene.remove(G); G.traverse(o => o.geometry?.dispose()); };
  }
  aura(token, on) {
    const a = token.userData.aura; if (!!a === !!on) return;
    if (on) { const m = token.userData.aura = this.#motes(30, .75, 2.3, .3); m.material.blending = THREE.NormalBlending; m.material.uniforms.on.value = 1; m.visible = true; token.add(m); } else { token.remove(a); a.geometry.dispose(); a.material.dispose(); token.userData.aura = null; }
  }
  // Die Stadt klappt wie in einem Aufstellbuch aus der Brettmitte
  async cityUp(yaw) { const c = this.city; c.visible = true; c.position.set(0, this.top + .01, 0); play('city'); await this.w.tween(1.1, k => c.scale.set(.88 * Math.min(1, .3 + k), Math.max(.001, .88 * back(k)), .88 * Math.min(1, .3 + k)), k => k); this.candles.rotation.y = yaw; }
  async cityDown() { const c = this.city; await this.w.tween(.6, k => { c.scale.y = Math.max(.001, .88 * (1 - k)); if (this.candles.visible) this.candles.scale.setScalar(Math.max(.001, 1 - k)); }); c.visible = this.candles.visible = false; this.flames.forEach(f => { f.userData.k = 0; }); }
  async light(yaw) {
    const c = this.candles; c.position.set(Math.sin(yaw) * 5.6, this.top, Math.cos(yaw) * 5.6); c.rotation.y = yaw; c.visible = true; await this.w.tween(.5, k => c.scale.setScalar(Math.max(.01, back(k))), k => k);
    for (const f of this.flames) { play('match'); await this.w.tween(.35, k => { f.userData.k = k; }); }
  }
}
