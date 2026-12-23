// Große Auftritte rund um den Tisch: Ankunft und Abgang im Fahrstuhl, Stromausfall, Erdstoß, Düsenjäger und Abfangraketen am Himmel.
import * as THREE from 'three';
import { LIFT, FLOOR } from './room.js';
import { SEAT, K } from './cast.js';
import { canvas, texture } from './textures.js';
import { play } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), pick = l => l[Math.floor(Math.random() * l.length)], rnd = (a, b) => a + Math.random() * (b - a), lin = k => k, { PI, sin, cos, max, min, abs, hypot } = Math;
const RING = 37.5, STAND = SEAT + .9 * K, soft = x => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); };

export class Scenes {
  constructor(world) { this.w = world; this.lift = world.room.userData.lift; this.loose = world.room.userData.loose; this.shake = null; this.dark = null; }
  // Weg vom Fahrstuhl zum Platz: um den Tisch herum, dann seitlich zwischen Tisch und Stuhl
  #route(i) {
    const s = this.w.cast.list[i].seat, side = ((Math.round(s.yaw / (PI / 2)) % 4) + 4) % 4, e = side === 0 || side === 3 ? 1 : -1, at = (x, r) => V(x, 0, r).applyAxisAngle(UP, s.yaw); // 0 = Fahrstuhlseite, 1 = rechts, 2 = gegenüber, 3 = links
    const ring = [[V(37, 0, RING)], [V(RING + .5, 0, 36)], [V(RING + .5, 0, 36), V(RING, 0, -RING)], [V(37, 0, RING), V(-RING, 0, RING)]][side];
    return { door: V(LIFT.x, 0, LIFT.z - 6), ring, turn: at(s.off + e * 8.4, RING), beside: at(s.off + e * 7, 32), seat: at(s.off, STAND), yaw: s.yaw + PI, back: at(s.off, 36), len: 14 + abs(s.off) + [48, 50, 122, 122][side] };
  }
  async #doors(open) { const w = this.w, a = open ? 0 : 1; play('doors'); await w.tween(1.15, k => this.lift.set(a + (1 - 2 * a) * k)); }

  // ---------- Ankunft ----------
  prepare() { const w = this.w; w.cast.offstage(); w.piles.forEach(p => { p.g.visible = false; }); w.tokens.forEach(t => { t.visible = false; }); this.lift.set(0); this.lift.text('▲'); w.look('lift', 1, true); }
  async intro() {
    const w = this.w, C = w.cast, R = C.list.map((_, i) => this.#route(i)), order = R.map((_, i) => i).sort((a, b) => R[b].len - R[a].len), n = order.length;
    order.forEach((i, k) => C.free(i, { x: LIFT.x + (n === 1 ? 0 : k % 2 ? 4.3 : -4.3), z: LIFT.z + 8.6 + Math.floor(k / 2) * 5.8, yaw: PI }));
    w.focus = null; await w.wait(.7); this.lift.text('PH'); play('lift'); await w.wait(.45); C.list.forEach(a => { a.hidden = false; }); const open = this.#doors(true); await w.wait(.75);
    let out = 0; const jobs = order.map(async (i, k) => { await w.wait(k * 1.15); await this.#arrive(i, R[i], () => { if (++out === n) this.#doors(false); }); });
    await open; await w.wait(.35 + min(2, n * .5)); w.look('hall', 1.5); await Promise.all(jobs); C.list.forEach(a => { a.glance = 'board'; a.glanceEnd = C.time + 2; }); w.look('home', 1.8); await w.wait(.9);
  }
  async #arrive(i, r, gone) {
    const w = this.w, C = w.cast, a = C.list[i], walk = C.walk(i, [r.door, ...r.ring, r.turn, r.beside, r.seat], 25, { near: 34, onNear: () => { a.tuck = 'out'; play('chair', .8); } }); await w.wait(.8); gone(); await walk;
    C.face(i, r.yaw); await w.wait(.42); C.sit(i); await w.wait(.8); a.away = false; a.ph.k = .97; w.piles[i].g.visible = true; play('bill'); const p = w.piles[i].g; w.tween(.35, k => { p.position.y = (1 - k) * 1.6; }); await w.wait(.5);
    const t = w.tokens[i], y = t.position.y; t.visible = true; w.tween(.45, k => { t.position.y = y + (1 - k) * 4; if (k === 1) { t.position.y = y; play('step', i); } }, k => k * k); C.do(i, 'settle', 1.1); await w.wait(1);
  }
  // ---------- Abgang ----------
  async exit(i) {
    const w = this.w, C = w.cast, a = C.list[i], r = this.#route(i), rivals = () => C.head(C.list.find(x => !x.gone && x.i !== i)?.i ?? i) ?? V(0, 0, 0); w.focus = () => C.head(i); C.stand(-1); w.look('player', 2.8, false, i);
    C.do(i, 'ruin', 3.9); C.all(['awe', 'shrug', 'facepalm'], 2.4, [i], { late: 1.6 }); await w.wait(1.2); play('tableslam'); await w.wait(.95); play('tableslam'); await w.wait(1.6);
    C.free(i); a.away = true; a.tuck = 'out'; w.look('seat', 2.2, false, i); await C.walk(i, [r.beside, r.turn.clone().lerp(r.beside, .35)], 12); const b = r.back.clone().sub(V(a.at.x, 0, a.at.z)); C.face(i, Math.atan2(b.x, b.z)); await w.wait(.35); C.do(i, 'push', 1.1); await w.wait(.45); a.tuck = 'in'; play('chair'); await w.wait(.6);
    C.face(i, r.yaw); C.do(i, 'bitter', 1.7, { at: rivals }); await w.wait(1.7); w.look('follow', 2, false, i); a.gone = true; const go = [r.turn, ...[...r.ring].reverse(), r.door, V(LIFT.x, 0, LIFT.z + 9)], len = r.len; let open;
    await C.walk(i, go, min(21, max(12, len / 6)), { heavy: true, near: 40, onNear: () => { play('lift'); w.look('lift', 2.4); open = this.#doors(true); } }); await open; C.face(i, PI); await w.wait(.75); await this.#doors(false); play('ding'); C.out(i); w.focus = null; await w.wait(.5);
  }

  // ---------- Stromausfall ----------
  #light(k) { // 1 = normal, 0 = dunkel
    const w = this.w, D = this.dark ??= (() => { const m = new Map(); w.scene.traverse(o => { for (const x of [o.material].flat()) if (x?.isMeshStandardMaterial && !m.has(x) && (x.envMap || x.emissive.getHex())) m.set(x, [x.emissiveIntensity, x.envMapIntensity]); }); return { m, sun: w.sun.intensity, hemi: w.hemi.intensity, env: w.scene.environmentIntensity, tint: w.hemi.color.clone(), low: w.hemi.groundColor.clone(), cold: new THREE.Color('#4a6cff'), glow: new THREE.Color('#1fd2e0') }; })();
    const q = .03 + .97 * k; D.m.forEach(([e, v], x) => { x.emissiveIntensity = e * q; x.envMapIntensity = v * q; }); w.sun.intensity = D.sun * k; w.hemi.intensity = D.hemi * (.42 + .58 * k); w.hemi.color.lerpColors(D.cold, D.tint, k); w.hemi.groundColor.lerpColors(D.glow, D.low, k); /* Schein der LED-Streifen von unten */ w.scene.environmentIntensity = D.env * q; w.room.userData.power(k);
    if (k === 1) { this.dark = null; w.fx.dusk = w.fx.night ? .99 : .01; } // Tageslicht oder Schabbatstimmung neu setzen
  }
  async blackout(still) {
    const w = this.w, C = w.cast; w.look('dark', 2.6); await w.wait(1); play('poweroff'); w.phones.forEach(p => { p.glow = 3.6; }); C.stand(-1); C.all('startle', 2.9);
    await w.tween(.34, k => this.#light(still ? 1 - k : k < .3 ? 1 - k * 2 : k < .5 ? .75 : 1 - k), lin); this.#light(0); await w.wait(1.5); C.all(['shrug', 'startle', 'awe'], 1.5); await w.wait(1.45);
    play('clack'); await w.tween(.3, k => this.#light(still ? k : k < .35 ? .7 : k < .55 ? .2 : k), lin); this.#light(1); C.all(['laugh', 'nod', 'shrug', 'clap'], 1.5); await w.wait(1.1);
  }
  // ---------- Erdstoß ----------
  async tremor() {
    const w = this.w, C = w.cast; w.look('orbit', 2.6); await w.wait(.8); play('quake'); C.stand(-1); C.all('brace', 2.8); this.shake = { t: 0, dur: 2.7, amp: .34 };
    const hop = [...this.loose, ...w.tokens.filter(t => t.visible), ...w.piles.map(p => p.g)].map(o => ({ o, y: o.userData.rest?.p.y ?? o.position.y, z: o.rotation.z, p: rnd(0, 6), f: rnd(15, 21), h: rnd(.18, .42) }));
    await w.tween(2.5, k => { const e = sin(min(1, k * 3) * PI / 2) * (1 - k) ** .7; hop.forEach(({ o, y, z, p, f, h }) => { o.position.y = y + abs(sin(k * f + p)) * h * e; o.rotation.z = z + sin(k * f * 1.7 + p) * .09 * e; if (k === 1) { o.position.y = y; o.rotation.z = z; } }); }, lin); C.all(['shrug', 'settle', 'nod', 'rubhead'], 1.5); await w.wait(1);
  }
  // Kamera wackelt nur im Bild, die eigentliche Position bleibt unberührt
  jolt(dt) { const s = this.shake; if (!s) return null; s.t += dt; if (s.t >= s.dur) { this.shake = null; return null; } const e = s.amp * min(1, s.t * 5) * (1 - s.t / s.dur), T = s.t; return V(sin(T * 47) * e, sin(T * 61 + 1) * e * .8, sin(T * 53 + 2) * e); }

  // ---------- Himmel ----------
  // Blaue Stunde, damit Lichtspuren am Himmel zu sehen sind. 0 = wie vorher
  #dim(k) { const w = this.w, S = w.scene, sky = w.room.userData.sky, D = this.dimmed ??= { sky: sky.color.clone(), fog: S.fog.color.clone(), sun: w.sun.intensity, hemi: w.hemi.intensity, to: new THREE.Color('#46618f') }, c = D.to; const mix = (o, b) => o.setRGB(b.r * (1 - k + k * c.r), b.g * (1 - k + k * c.g), b.b * (1 - k + k * c.b)); mix(sky.color, D.sky); mix(S.fog.color, D.fog); S.background.copy(S.fog.color); w.sun.intensity = D.sun * (1 - .65 * k); w.hemi.intensity = D.hemi * (1 - .4 * k); w.room.userData.dim(); if (!k) { this.dimmed = null; w.fx.dusk = w.fx.night ? .99 : .01; } }
  #watch(at, sec) { const C = this.w.cast; C.stand(-1); C.list.forEach((a, i) => { a.act = null; C.peek(i, 'sky', at, sec); }); }
  #plane() { // Düsenjäger aus wenigen Formen, Nase zeigt nach +x
    if (this.jetG) return this.jetG; const G = new THREE.Group(), env = this.w.scene.environment, grey = new THREE.MeshStandardMaterial({ color: '#7d8894', roughness: .45, metalness: .35, envMap: env, side: THREE.DoubleSide, fog: false }), dark = new THREE.MeshStandardMaterial({ color: '#222a33', roughness: .15, metalness: .5, envMap: env, fog: false }), add = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); G.add(o); return o; };
    add(new THREE.LatheGeometry([[0, 17], [.35, 15.4], [.95, 12], [1.45, 7], [1.6, 0], [1.6, -8], [1.35, -13], [1.1, -14]].map(a => new THREE.Vector2(...a)), 20).rotateZ(-PI / 2).scale(1, .86, 1), grey);
    const flat = (p, d = .22) => new THREE.ExtrudeGeometry(new THREE.Shape(p.map(a => new THREE.Vector2(...a))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); for (const s of [-1, 1]) { add(flat([[5, 1.1], [-3.2, 9.8], [-6.2, 9.8], [-6.6, 1.1]]).rotateX(s * PI / 2), grey, 0, -.1, 0); add(flat([[-9, 1], [-13, 5], [-15, 5], [-14, 1]]).rotateX(s * PI / 2), grey, 0, 0, 0); add(new THREE.CylinderGeometry(.22, .22, 4.6, 8).rotateZ(PI / 2), dark, -4.6, -.1, s * 9.9); }
    add(flat([[-7.5, 1.1], [-12, 6.6], [-14.6, 6.6], [-13.6, 1.1]]), grey); add(new THREE.SphereGeometry(1, 18, 12).scale(3.1, .95, .86), dark, 7.4, 1.05, 0); add(new THREE.BoxGeometry(5.5, 1.3, 1.9), grey, 3.6, -1.35, 0);
    const fire = new THREE.MeshBasicMaterial({ color: '#ffb45e', transparent: true, opacity: .9, fog: false, toneMapped: false, depthWrite: false }); this.fire = add(new THREE.ConeGeometry(.95, 7.5, 16).rotateZ(PI / 2), fire, -17.4, 0, 0); add(new THREE.SphereGeometry(.95, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff3d6', fog: false, toneMapped: false }), -14, 0, 0); G.scale.setScalar(1.15); return this.jetG = G;
  }
  // Band entlang einer Kurve, das sich hinter der Spitze aufbaut und verweht
  #trail(curve, r, color, opacity) { const n = 60, g = new THREE.TubeGeometry(curve, n, r, 6), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, fog: false, toneMapped: false, depthWrite: false })), N = g.index.count / n; m.renderOrder = 1; g.setDrawRange(0, 0); this.w.scene.add(m); return { m, to(k, fade = 1) { g.setDrawRange(0, Math.floor(k * n) * N); m.material.opacity = opacity * fade; }, end: () => { this.w.scene.remove(m); g.dispose(); m.material.dispose(); } }; }
  async jet() {
    const w = this.w, G = this.#plane(), at = V(-210, 12, -112), path = new THREE.CatmullRomCurve3([at.clone(), V(-100, 19, -84), V(0, 24, -77), V(100, 36, -88), V(260, 92, -170)], false, 'centripetal'), T = V(0, 0, 0), trail = [-1, 1].map(s => this.#trail(new THREE.CatmullRomCurve3(path.getPoints(30).map(p => p.clone().add(V(0, -.2, s * 10))), false), .28, '#ffffff', .6));
    w.look('sky', 3); await w.wait(.75); this.#watch(at, 3.6); play('jet'); w.scene.add(G); let boom = false;
    await w.tween(3, k => { path.getPointAt(k, at); path.getTangentAt(k, T); G.position.copy(at); G.rotation.set(0, 0, 0); G.rotation.order = 'YZX'; G.rotation.y = -Math.atan2(T.z, T.x); G.rotation.z = Math.asin(T.y); G.rotation.x = -.5 * soft((k - .3) * 2.2); this.fire.scale.x = .85 + .3 * sin(k * 240); trail.forEach(t => t.to(max(0, k - .02))); if (k > .72 && !boom) { boom = true; play('boom'); this.shake = { t: 0, dur: 1.1, amp: .13 }; } }, lin);
    w.scene.remove(G); w.cast.all(['shrug', 'nod', 'rubhead', 'laugh'], 1.4, [], { late: .3 }); await w.tween(1.2, k => trail.forEach(t => t.to(1, 1 - k)), lin); trail.forEach(t => t.end());
  }
  async dome() {
    const w = this.w, dot = w.fx.dot, S = w.scene, sprite = (color, blend = THREE.NormalBlending) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: blend })); s.visible = false; S.add(s); return s; }, eye = V(0, 34, -260);
    w.look('sky', 3); await w.wait(.75); this.#watch(eye, 4.2); w.tween(.7, k => this.#dim(k));
    const shot = async (n) => {
      await w.wait(n * .27 + rnd(0, .12)); const x = -92 + n * 27 + rnd(-8, 8), z = rnd(-330, -270), y = rnd(44, 76), curve = new THREE.QuadraticBezierCurve3(V(x - 26, -52, z + 10), V(x - 20, y * .55, z), V(x + 6, y, z)), t = this.#trail(curve, .62, '#fff4d8', .85), head = sprite('#ffe2a0'), p = V(0, 0, 0); head.visible = true; if (n % 2 === 0) play('launch');
      await w.tween(1.05, k => { curve.getPoint(k, p); head.position.copy(p); head.scale.setScalar(9 + 2 * sin(k * 60)); t.to(k); }, k => k ** .8); S.remove(head); head.material.dispose();
      const f = sprite('#fffbe8'), h = sprite('#ffb04a'), q = sprite('#eceff2'); play('burst'); for (const o of [q, h, f]) { o.visible = true; o.position.copy(p); }
      await w.tween(1.5, k => { f.scale.setScalar(max(.01, 26 * sin(min(1, k * 3.2) * PI))); h.scale.setScalar(max(.01, 44 * (1 - (1 - min(1, k * 2.4)) ** 2))); h.material.opacity = .85 * max(0, 1 - k * 2.4); q.scale.set(12 + 24 * k, 9 + 14 * k, 1); q.material.opacity = .6 * min(1, k * 4) * (1 - k); t.to(1, 1 - k); }, lin); for (const o of [f, h, q]) { S.remove(o); o.material.dispose(); } t.end();
    };
    const all = Promise.all(Array.from({ length: 7 }, (_, n) => shot(n))); await w.wait(3.1); w.cast.all(['shrug', 'nod', 'shrug', 'rubhead'], 1.5, [], { late: .2 }); await all; await w.tween(.7, k => this.#dim(1 - k));
  }
}
