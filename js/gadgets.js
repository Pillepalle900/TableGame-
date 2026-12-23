// Börsenmonitor an der Penthousewand und die Smartphones auf dem Tisch.
import * as THREE from 'three';
import { canvas, texture, FONT } from './textures.js';
import { ASSETS, change, movers } from './market.js';

export const UP = '#19a974', DOWN = '#ff6257', AMBER = '#f0b03c', GREY = '#8b98a8'; // Grün und Rot sind auch bei Farbsehschwäche unterscheidbar, dazu immer Pfeil und Vorzeichen
export const TONES = { flat: GREY, up: UP, down: DOWN, rumor: AMBER };
export const de = (x, n = 2) => x.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });
export const pct = c => { const p = Math.round(c * 1000) / 10; return `${p > 0 ? '▲ +' : p < 0 ? '▼ −' : ''}${de(Math.abs(p), 1)} %`; };
export const tint = c => (Math.round(c * 1000) > 0 ? UP : Math.round(c * 1000) < 0 ? DOWN : GREY);
const INK = '#eef3f8', DIM = '#9aa8b8', BG = '#0f151d';

const line = (g, h, x, y, w, ht, color, lw) => { const a = Math.min(...h), b = Math.max(...h), k = b - a || 1; g.beginPath(); h.forEach((v, i) => g.lineTo(x + i / (h.length - 1) * w, y + ht - (v - a) / k * ht)); g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
const txt = (g, s, x, y, size, color = INK, align = 'left', weight = 500) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
const wrap = (g, s, max) => { const L = []; let l = ''; for (const w of s.split(' ')) { if (l && g.measureText(`${l} ${w}`).width > max) { L.push(l); l = w; } else l = l ? `${l} ${w}` : w; } L.push(l); return L; };

// ---------- Wandmonitor ----------
export const SCREEN = { w: 37, h: 16.4, strip: 1.9 };
export class Wall {
  constructor(aniso) {
    const { w, h, strip } = SCREEN, g = this.root = new THREE.Group(), basic = o => new THREE.MeshBasicMaterial({ toneMapped: false, ...o }), top = h - strip;
    this.cv = canvas(2048, Math.round(2048 * top / w), () => {}); this.tape = canvas(4096, 64, () => {}); this.map = texture(this.cv, aniso); this.run = texture(this.tape, aniso); this.run.wrapS = THREE.RepeatWrapping; this.run.repeat.x = 64 * w / strip / 4096;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + .7, h + .7, .7), new THREE.MeshStandardMaterial({ color: '#15181c', roughness: .3, metalness: .6 })); frame.position.z = -.38; g.add(frame);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(w + 7, h + 7), basic({ transparent: true, depthWrite: false, opacity: .5, map: texture(canvas(256, 128, (c, W, H) => { c.filter = 'blur(12px)'; c.fillStyle = '#7fb4e6'; c.fillRect(26, 26, W - 52, H - 52); })) })); halo.position.z = -.75; g.add(halo);
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(w, top), basic({ map: this.map })); this.panel.position.set(0, strip / 2, .01); this.bar = new THREE.Mesh(new THREE.PlaneGeometry(w, strip), basic({ map: this.run })); this.bar.position.set(0, -top / 2, .01); g.add(this.panel, this.bar); this.hot = 0;
  }
  draw(M) {
    const g = this.cv.getContext('2d'), W = this.cv.width, H = this.cv.height, L = 1390, row = (H - 96) / 10, big = M.feed[0]?.lvl === 'major'; g.fillStyle = BG; g.fillRect(0, 0, W, H); g.textBaseline = 'middle';
    g.fillStyle = big ? '#5a1712' : '#172130'; g.fillRect(0, 0, W, 80); txt(g, big ? M.feed[0].h : 'BÖRSE TEL AVIV', 28, 43, 40, INK, 'left', 600); g.fillStyle = big ? DOWN : UP; g.beginPath(); g.arc(W - 150, 41, 11, 0, 7); g.fill(); txt(g, 'LIVE', W - 126, 43, 34, INK, 'left', 600);
    ASSETS.forEach((a, i) => { const x = i < 10 ? 28 : 28 + L / 2, y = 90 + (i % 10) * row + row / 2, c = change(M, a.s), w = L / 2 - 40; if (i % 2 === 0) { g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(x - 12, y - row / 2, w + 24, row); } txt(g, a.s, x, y, 36, INK, 'left', 600); line(g, M.hist[a.s], x + 130, y - 19, 170, 38, tint(c), 4); txt(g, de(M.px[a.s]), x + 450, y, 36, INK, 'right'); txt(g, pct(c), x + w, y, 31, tint(c), 'right', 600); });
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(L + 8, 104, 2, H - 124);
    const m = movers(M), X = L + 40, R = W - 30; txt(g, 'TOP MOVER', X, 116, 30, DIM, 'left', 600); [...m.slice(0, 3), ...m.slice(-3).reverse()].forEach(({ a, c }, i) => { const y = 168 + i * 56 + (i > 2 ? 12 : 0); txt(g, a.s, X, y, 40, INK, 'left', 600); txt(g, de(M.px[a.s]), X + 330, y, 36, INK, 'right'); txt(g, pct(c), R, y, 36, tint(c), 'right', 600); });
    txt(g, 'NACHRICHTEN', X, 540, 30, DIM, 'left', 600); let y = 588; for (const n of M.feed.slice(0, 3)) { g.font = `500 31px ${FONT}`; const l = wrap(g, n.h, R - X - 34); if (y + l.length * 38 > H) break; g.fillStyle = TONES[n.tone]; g.beginPath(); g.arc(X + 9, y, 9, 0, 7); g.fill(); l.forEach((s, i) => txt(g, s, X + 34, y + i * 38, 31)); y += l.length * 38 + 16; }
    this.map.needsUpdate = true;
    const t = this.tape.getContext('2d'); t.fillStyle = '#070b10'; t.fillRect(0, 0, 4096, 64); t.textBaseline = 'middle'; ASSETS.forEach((a, i) => { const x = i * 204.8 + 8, c = change(M, a.s); txt(t, a.s, x, 33, 25, INK, 'left', 600); t.font = `600 25px ${FONT}`; const q = x + t.measureText(a.s).width + 8; txt(t, pct(c), q, 33, 22, tint(c), 'left', 600); }); this.run.needsUpdate = true;
  }
  alert() { this.hot = 7; }
  // Kurzer Aussetzer: Testbild statt Kurse
  glitch(on) {
    this.test ??= texture(canvas(512, 256, (g, W, H) => { ['#e8e8e8', '#e6d233', '#2fc9cf', '#36b34a', '#c23fae', '#d2342f', '#2b49c8'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * W / 7, 0, W / 7 + 1, H * .72); }); g.fillStyle = '#10151c'; g.fillRect(0, H * .72, W, H); for (let i = 0; i < 12; i++) { g.fillStyle = `hsl(0 0% ${i * 9}%)`; g.fillRect(i * W / 12, H * .8, W / 12 + 1, H * .12); } g.textBaseline = 'middle'; g.fillStyle = '#10151c'; g.fillRect(W / 2 - 92, H * .3, 184, 48); txt(g, 'KEIN SIGNAL', W / 2, H * .3 + 26, 26, '#fff', 'center', 600); }));
    this.panel.material.map = on ? this.test : this.map; this.bar.visible = !on;
  }
  tick(dt, time) { this.run.offset.x = (this.run.offset.x + dt * .017) % 1; if (this.hot > 0) { this.hot = Math.max(0, this.hot - dt); this.panel.material.color.setScalar(this.hot ? 1 + .35 * Math.max(0, Math.sin(time * 7)) : 1); } }
}

// ---------- Smartphones ----------
const PW = 1.62, PH = 3.3, PD = .15;
let kit; function parts() {
  if (kit) return kit;
  const shape = (w, h, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };
  const face = new THREE.ShapeGeometry(shape(PW - .12, PH - .12, .2), 10), p = face.attributes.position, uv = face.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (PW - .12) + .5, p.getY(i) / (PH - .12) + .5);
  const screen = draw => texture(canvas(256, 520, (g, W, H) => { g.fillStyle = BG; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; draw(g, W, H); g.fillStyle = '#000'; g.beginPath(); g.roundRect(W / 2 - 34, 14, 68, 18, 9); g.fill(); }), 4), q = i => .5 + .5 * Math.sin(i * 7.3);
  kit = {
    body: new THREE.ExtrudeGeometry(shape(PW - .06, PH - .06, .22), { depth: PD - .06, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -PD / 2 + .03), face,
    lens: new THREE.CylinderGeometry(.13, .13, .07, 20).rotateX(Math.PI / 2), island: new THREE.BoxGeometry(.56, .92, .05), halo: new THREE.PlaneGeometry(PW * 2.5, PH * 1.75),
    glow: texture(canvas(128, 256, g => { g.filter = 'blur(16px)'; g.fillStyle = '#cfe6ff'; g.fillRect(36, 56, 56, 144); })),
    off: screen((g, W) => { txt(g, '20:26', W / 2, 130, 58, '#5b6877', 'center', 500); }),
    news: screen((g, W) => { const r = g.createLinearGradient(0, 0, 0, 520); r.addColorStop(0, '#2b5c8f'); r.addColorStop(1, '#14263c'); g.fillStyle = r; g.fillRect(0, 0, W, 520); txt(g, '20:26', W / 2, 120, 62, '#fff', 'center', 500); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.roundRect(16, 200, W - 32, 96, 16); g.fill(); txt(g, 'NEWS', 34, 226, 22, '#1b2a3a', 'left', 600); g.fillStyle = '#6b7a8a'; g.fillRect(34, 246, 180, 9); g.fillRect(34, 266, 130, 9); }),
    dm: screen((g, W) => { const r = g.createLinearGradient(0, 0, 0, 520); r.addColorStop(0, '#5a3d8f'); r.addColorStop(1, '#1d1433'); g.fillStyle = r; g.fillRect(0, 0, W, 520); txt(g, '20:26', W / 2, 120, 62, '#fff', 'center', 500); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.roundRect(58, 206, W - 116, 84, 26); g.fill(); g.beginPath(); g.moveTo(84, 284); g.lineTo(84, 316); g.lineTo(116, 286); g.fill(); g.fillStyle = '#5a3d8f'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(98 + i * 30, 248, 9, 0, 7); g.fill(); } }),
    chat: screen((g, W) => { [[0, 120, 70], [1, 150, 128], [0, 96, 186], [1, 128, 244]].forEach(([me, w, y]) => { g.fillStyle = me ? '#6f4fb3' : '#263445'; g.beginPath(); g.roundRect(me ? W - 18 - w : 18, y, w, 42, 16); g.fill(); }); g.fillStyle = '#1a2431'; g.fillRect(0, 330, W, 190); g.fillStyle = '#3a4a5e'; for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) g.fillRect(12 + k * 26, 344 + r * 42, 21, 32); }),
    app: screen((g, W) => { for (let i = 0; i < 7; i++) { const y = 64 + i * 62, c = i % 3 === 1 ? DOWN : UP; g.fillStyle = '#e7edf4'; g.fillRect(18, y, 44, 12); g.fillStyle = '#5f6d7d'; g.fillRect(18, y + 20, 60, 8); line(g, Array.from({ length: 9 }, (_, k) => q(i * 9 + k) + k * (c === UP ? .12 : -.12)), 96, y, 78, 28, c, 4); g.fillStyle = c; g.fillRect(190, y + 6, 48, 16); } g.fillStyle = '#1a2431'; g.fillRect(0, 474, W, 46); }),
  };
  return kit;
}
export class Handset {
  constructor(i, color, env) {
    const K = parts(), std = o => new THREE.MeshStandardMaterial({ envMap: env, ...o }), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); this.body.add(o); return o; };
    this.root = new THREE.Group(); this.root.scale.setScalar(1.15); this.body = new THREE.Group(); this.root.add(this.body); this.mat = new THREE.MeshBasicMaterial({ map: K.off, toneMapped: false }); this.mat.color.setScalar(.7);
    add(K.body, std({ color, roughness: .34, metalness: .45 })).castShadow = true; this.face = add(K.face, this.mat, 0, 0, PD / 2 + .004); const dark = std({ color: '#14171b', roughness: .2, metalness: .5 }); add(K.island, dark, .4, 1, -PD / 2 - .02); for (const y of [.8, 1.2]) add(K.lens, dark, .4, y, -PD / 2 - .05); this.body.children.forEach(o => { o.userData.phone = i; });
    this.halo = new THREE.Mesh(K.halo, new THREE.MeshBasicMaterial({ map: K.glow, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); this.halo.visible = false;
    this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion(); this.from = new THREE.Vector3(); this.open = false; this.k = 0; this.lit = 0; this.buzz = 0; this.mood = 0; this.typing = 0; this.keys = 0; this.glow = 0; this.held = 0; this.selfie = false; this.pull = 0; this.kind = 'news'; // held: Sekunden in der Hand ohne geöffnetes Handyfenster
  }
  // Ruheplatz auf dem Tisch
  rest(pos, yaw) { this.pos.copy(pos); this.quat.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw - .16)); this.root.position.copy(pos); this.root.quaternion.copy(this.quat); this.halo.position.copy(pos).setY(pos.y - .06); this.halo.rotation.set(-Math.PI / 2, 0, yaw - .16); }
  // kind: news | big (Eilmeldung) | dm (private Nachricht, zeigt nie den Inhalt)
  ring(kind) { this.kind = kind; this.lit = { big: 9, dm: 3.6 }[kind] ?? 5; this.buzz = { big: 1.1, dm: .4 }[kind] ?? .55; this.halo.material.color.set(kind === 'dm' ? '#c9a2ff' : '#ffffff'); }
  tick(dt, time) {
    this.lit = Math.max(0, this.lit - dt); for (const k of ['buzz', 'typing', 'keys', 'glow', 'held']) this[k] = Math.max(0, this[k] - dt); const up = this.k > .42, on = up ? 1 : Math.min(1, Math.max(this.lit, this.glow)), map = up ? (this.typing || this.keys ? kit.chat : kit.app) : this.lit ? (this.kind === 'dm' ? kit.dm : kit.news) : this.glow ? kit.app : kit.off; if (this.mat.map !== map) this.mat.map = map;
    this.mat.color.setScalar(up ? 1.05 : on ? .65 + .6 * on * (.8 + .2 * Math.sin(time * 5)) : .7); this.halo.visible = !up && on > 0 && this.root.visible; this.halo.material.opacity = .75 * on * (.75 + .25 * Math.sin(time * 5));
    this.body.position.x = this.buzz && !up ? Math.sin(time * 95) * .05 : 0; this.body.rotation.z = this.buzz && !up ? Math.sin(time * 71) * .03 : 0;
  }
}
