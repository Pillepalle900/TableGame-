// Die Spieler am Tisch: Menschen auf ihren Stühlen mit Haltung, Blick, Gesten, Krone und Namensschild.
// Jede Geste beschreibt nur Zielwerte; die Figur gleitet dorthin, deshalb gehen alle Bewegungen weich ineinander über.
import * as THREE from 'three';
import { person, spec, reach, fingers, LEG, HEAD } from './figures.js';
import { buildChair, TABLE_Y, FLOOR, TABLE, LIFT } from './room.js';

const { sin, cos, abs, min, max, PI, hypot, atan2, acos, exp, floor } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => min(b, max(a, v)), pick = l => l[floor(Math.random() * l.length)], rnd = (a, b) => a + Math.random() * (b - a);
export const K = 3.6, SEAT = 27.4; // Figureneinheit in Brettmaß, Abstand der Sitze von der Tischmitte
const SINK = 1.02, TY = (TABLE_Y - FLOOR) / K, EZ = (SEAT - TABLE / 2) / K;

// ---------- Hände: h(Pose, Seite, Raum, Ort, Fingerrichtung, Handfläche, Finger, Zeigefinger, Daumen) ----------
// Räume: b = am Oberkörper (Höhe ab Hüfte), t = auf dem Tisch (Höhe über der Platte, Tiefe ab Tischkante), k = am Kopf (ab Kopfmitte)
export function h(P, side, sp, at, f, p, curl = .2, idx = curl, th = curl * .6, pole = [.7, -.7, -.35]) { for (const s of side === 'B' ? ['R', 'L'] : [side]) P[s] = { sp, at, f, p, curl, idx, th, pole }; }
export const palms = (P, z = .3, x = .95) => h(P, 'B', 't', [x, .2, z], [-.3, 0, 1], [0, -1, 0], .12);
export const cross = P => { h(P, 'R', 'b', [-.42, 1.32, 1.12], [-1, .12, -.12], [0, 0, -1], .3, .3, .2, [.8, -.6, .1]); h(P, 'L', 'b', [-.38, 1.12, .98], [-1, .1, -.15], [0, 0, -1], .4, .4, .2, [.8, -.6, .1]); };
const fold = P => { h(P, 'R', 't', [.3, .24, .55], [-.8, 0, .6], [-.4, -.5, -.6], .55); h(P, 'L', 't', [.34, .24, .5], [-.8, 0, .6], [-.4, -.5, -.6], .45); };
const fists = (P, y = 0) => h(P, 'B', 'b', [1.15, 2.75 + y, .75], [0, 1, .15], [-1, 0, .1], 1);
const aim = (P, a, to, curl = 1) => { // ausgestreckter Arm auf einen Punkt im Raum
  if (!to) return; const q = a.g.worldToLocal(to.clone()).sub(a.R.b.hips.position), s = q.x > 0 ? 'L' : 'R', m = s === 'L' ? 1 : -1; q.x -= m * 1.05; q.y -= 2.1; q.normalize(); q.y = clamp(q.y, -.35, .4); if (q.z < .25) q.z = .25; q.normalize();
  h(P, s, 'b', [1.05 + q.x * m * 1.95, 2.05 + q.y * 1.95, q.z * 1.95], [q.x * m, q.y, q.z], [0, -1, 0], curl, 0, .5);
};
// Hand s ('R' | 'L') auf einen Punkt am Tisch; near blendet von der Ruhehaltung hinüber. Der Oberkörper geht mit.
export function touch(P, a, s, p, near = 1, { lift = .24, f = [-.05, -.2, 1], palm = [0, -1, 0], curl = .3 } = {}) {
  const q = a.g.worldToLocal(p.clone()), m = s === 'L' ? 1 : -1, r = 1 - near, x = q.x * m, z = q.z - EZ + a.P.back - .62;
  h(P, s, 't', [x * near + .95 * r, max(.2, q.y - TY + a.P.hop + lift + .3 * r), z * near + .3 * r], f, palm, curl); P.lean = max(P.lean, .1 + clamp((q.z - 1.1) / 3.6, 0, .55) * near); P.twist += m * clamp((x - .6) * .22, 0, .42) * near; P.side += m * clamp((x - 1) * .16, 0, .3) * near;
}
const count = c => c.shades || c.specs ? 'specs' : c.hat || c.cap || c.scarf ? 'hat' : 'tie';
const tidy = (P, a, t) => { // Brille, Hut oder Krawatte zurechtrücken
  const w = a.R.c.hat || a.R.c.cap || a.R.c.scarf ? pick2(a, ['hat', count(a.R.c)]) : pick2(a, [count(a.R.c), a.R.c.tie ? 'tie' : count(a.R.c)]), j = sin(t * 9) * .04;
  if (w === 'specs') h(P, 'R', 'k', [1.12, -.1 + j, .5], [-.3, .9, .4], [-1, 0, 0], .5, .05, .2, [.9, -.5, .1]);
  else if (w === 'hat') h(P, 'R', 'k', [1.25, .25 + j, .35], [-.4, .9, .1], [-1, 0, 0], .5, .3, .2, [.9, -.4, .1]);
  else { h(P, 'R', 'b', [.12, 1.72 + j, 1.12], [-.35, .9, -.1], [0, 0, -1], .75, .55, .4, [.9, -.5, .1]); h(P, 'L', 'b', [.22, 1.3 - j, 1.16], [-.5, .85, 0], [0, 0, -1], .8, .6, .4, [.9, -.5, .1]); P.hy += .1; P.hx -= .12; }
};
const pick2 = (a, l) => l[a.salt % l.length];

// ---------- Ruhehaltungen im Wechsel ----------
const IDLE = {
  rest: (P, t) => { palms(P, .32); P.side = sin(t * .5) * .05; },
  fold: P => { fold(P); P.lean = .16; },
  back: P => { cross(P); P.lean = -.2; P.hx += .1; },
  tap: (P, t) => { palms(P, .34); P.R.curl = .22; const k = floor(t * 2.2) % 3; P.R.idx = k < 2 ? .1 + .34 * abs(sin(t * 14)) : .1; P.lean = .1; },
  chin: P => { h(P, 'R', 'b', [.32, 2.02, 1.3], [-.25, .95, -.1], [0, 0, -1], .75, .3, .2, [.8, -.6, .3]); h(P, 'L', 't', [.45, .2, .3], [-1, 0, .3], [0, -1, 0], .2); P.lean = .2; P.hz = .07; P.hx += .06; },
  peek: (P, t, k, a) => { h(P, 'L', 't', [.5, .55, .75], [-.3, .55, .8], [-.2, -.3, -1], .4); h(P, 'R', 't', [.35, .3 + .12 * max(0, sin(t * 5)), .8], [-.4, 0, .9], [-.3, -1, 0], .55, .3); P.lean = .22; P.see = a.desk; },
  tidy: (P, t, k, a) => { palms(P, .3); tidy(P, a, t); },
  shift: (P, t) => { palms(P, .25, 1.05); P.side = sin(t * 1.6) * .16; P.roll = sin(t * 1.6) * .05; P.lean = .02; },
};
// Im Stehen: Hände auf der Platte, in den Hüften oder verschränkt
const STAND = {
  lean: P => { h(P, 'B', 't', [1.1, .22, .28], [-.2, 0, 1], [0, -1, 0], .1); P.lean = .3; P.hx -= .12; },
  hips: P => h(P, 'B', 'b', [1.22, .55, .1], [-.75, -.4, .5], [-1, 0, 0], .4, .4, .2, [1, 0, -.3]),
  cross: P => { cross(P); P.lean = -.05; },
};

// ---------- Gesten: (Pose, Sekunden, Fortschritt 0–1, Figur, Angaben) ----------
export const G = {
  // Würfeln
  rub: (P, t) => { const s = sin(t * 17) * .16; h(P, 'R', 'b', [.13, 1.5, 1.32 + s], [-.05, .25, 1], [-1, 0, 0], .05); h(P, 'L', 'b', [.13, 1.5, 1.32 - s], [-.05, .25, 1], [-1, 0, 0], .05); P.lean = .28; P.smile = .7; P.brow = .06; P.fast = 26; },
  shake: (P, t) => { const y = sin(t * 27) * .17, x = sin(t * 13.5) * .1; h(P, 'R', 'b', [.16 - x, 1.55 + y, 1.4], [-.35, .1, 1], [-.75, .65, 0], .55, .55, .35); h(P, 'L', 'b', [.16 + x, 1.75 + y, 1.4], [-.35, -.1, 1], [-.75, -.65, 0], .55, .55, .35); P.lean = .2; P.hop = .03 * abs(sin(t * 13)); P.open = .15; P.smile = .6; P.fast = 38; },
  toss: (P, t) => { if (t < .16) { h(P, 'B', 'b', [.2, 1.3, .95], [-.2, .3, 1], [-.5, .8, 0], .5); P.lean = .05; } else { h(P, 'B', 'b', [.42, 2.3, 2.02], [0, .3, 1], [0, 1, .3], .02); P.lean = .42; } P.open = .5; P.smile = .7; P.fast = 24; },
  tidyUp: (P, t, k, a) => tidy(P, a, t),
  nod: (P, t) => { P.hx += .16 * sin(t * 9) * exp(-t * .7); P.smile = .6; },
  // Geld und Besitz
  slide: (P, t, k) => { h(P, 'R', 't', [.3, .19, .35 + 1.15 * clamp((t - .3) / .5)], [-.1, 0, 1], [0, -1, 0], .06); P.lean = .22 + .34 * clamp((t - .25) / .5); P.see = null; P.gaze = .5; P.hx += .2; },
  shove: (P, t) => { h(P, 'R', 't', [.3, .19, .3 + .95 * clamp((t - .7) / 1.1)], [-.1, 0, 1], [0, -1, 0], .1); h(P, 'L', 'k', [.42, .1, 1.45], [-.55, .8, -.1], [0, 0, -1], .1, .1, .2, [.9, -.5, .3]); P.lean = .1 + .22 * clamp((t - .6) / 1); P.gaze = .2; P.hx += .42; P.smile = -.8; P.frown = .6; P.lid = .5; },
  rake: (P, t) => { const k = clamp(t / .7); h(P, 'B', 't', [.75 - .35 * k, .2, 1.05 - .75 * k], [-.6, 0, .9], [-.5, -.7, -.5], .3); P.lean = .4 - .3 * k; P.gaze = .4; P.hx += .2; P.smile = .9; P.open = .15; },
  claim: (P, t) => { // Schnipsen, dann zweimal auf den Tisch tippen
    if (t < .5) { h(P, 'R', 'b', [.95, 2.35, 1.2], [-.2, .95, .2], [-1, 0, .1], t > .28 ? .95 : .55, t > .28 ? .4 : .5, t > .28 ? .1 : .7); P.fast = 20; } else { const d = abs(sin((t - .5) * 9)); h(P, 'R', 't', [.35, .2 + d * .38, .95], [-.1, -.45, 1], [0, -1, .2], .85, 0, .4); P.lean = .3; P.fast = 24; } P.smile = .8; P.brow = .06; },
  place: (P, t) => { if (t < .55) { h(P, 'R', 'b', [.45, 2.35, 1.5], [-.1, -.3, 1], [0, -1, 0], .6, .45, .5); P.lean = .12; } else { h(P, 'R', 'b', [.35, 1.95, 1.95], [-.1, -.5, .9], [0, -1, 0], t > .9 ? .05 : .55, t > .9 ? .05 : .45, .3); P.lean = .5; } P.gaze = .8; P.smile = .5; P.fast = 14; },
  read: (P, t) => { h(P, 'R', 'b', [.22, 2.02, 1.5], [-.15, .95, .35], [-.1, .25, -1], .55, .35, .3, [.8, -.7, .2]); h(P, 'L', t > .7 && t < 1.4 ? 'k' : 't', t > .7 && t < 1.4 ? [.55, -.6, 1.05] : [.8, .2, .3], t > .7 && t < 1.4 ? [-.4, .9, 0] : [-.3, 0, 1], t > .7 && t < 1.4 ? [0, 0, -1] : [0, -1, 0], .5, .2); P.see = null; P.gaze = .1; P.hx += .16 + .03 * sin(t * 3); P.hy += .14 + .07 * sin(t * 5); P.brow = .07; },
  // Freude
  cheer: (P, t, k, a) => { const y = sin(t * 15) * .32; P.sit = 0; P.hop = max(0, sin(t * 7.5)) * .42 * a.lively; fists(P, y); P.R.at = [1.15, 2.75 - y, .75]; P.open = .85; P.smile = 1; P.brow = .1; P.fast = 20; P.gaze = .4; P.hx -= .16; },
  pump: (P, t) => { h(P, 'R', 'b', [.95, 1.9 + .75 * abs(sin(t * 8)), .95], [-.1, 1, .1], [-1, 0, 0], 1); h(P, 'L', 't', [.95, .2, .3], [-.3, 0, 1], [0, -1, 0], .15); P.smile = 1; P.open = .5; P.brow = .06; P.fast = 20; P.hx -= .08; },
  clap: (P, t, k, a) => { const d = .06 + .34 * abs(sin(t * 11 + a.i)); h(P, 'B', 'b', [d, 1.85, 1.35], [-.05, .7, .7], [-1, 0, 0], .05); P.smile = .95; P.open = .3; P.fast = 26; P.hx += .05 * sin(t * 5); },
  laugh: (P, t) => { palms(P, .3); h(P, 'R', 'b', [.2, .95, 1.25], [-.9, 0, .1], [0, 0, -1], .15); P.lean = -.12 + .07 * sin(t * 15); P.hx -= .22 - .06 * sin(t * 15); P.open = .8; P.smile = 1; P.lid = .75; P.gaze = .5; P.fast = 16; },
  spin: (P, t, k, a) => { P.back = -1.35; P.spin = a.lively ? PI * 2 * (k * k * (3 - 2 * k)) : 0; h(P, 'B', 'b', [1.5, 2.3, .4], [.6, .7, .2], [0, .3, 1], .05); P.lean = -.18; P.smile = 1; P.open = .7; P.gaze = 0; P.fast = 12; },
  thumb: (P, t) => { h(P, 'R', 'b', [.85, 1.9, 1.5], [-.35, .1, 1], [-1, 0, -.3], 1, 1, -.5); P.smile = .85; P.hx += .1 * sin(t * 7) * exp(-t); },
  raise: (P, t, k, a) => { const w = sin(t * 7 + a.i) * .18; h(P, 'B', 'b', [1.3 + w, 3.35, .5], [.15 + w, 1, 0], [0, 0, 1], .04); P.L.at = [1.3 - w, 3.35, .5]; P.open = .6; P.smile = 1; P.gaze = .4; P.hx -= .2; P.fast = 16; },
  // Ärger
  wince: P => { h(P, 'R', 'k', [.75, -.2, 1.15], [-.6, .75, 0], [0, 0, -1], .4, .3); P.lean = -.12; P.hz = .16; P.hx += .1; P.lid = .9; P.frown = .9; P.smile = -1; P.open = .25; P.fast = 14; },
  slam: (P, t) => { const up = t < .28 || t > .62 && t < .9; h(P, 'B', 't', [.85, up ? 1.05 : .18, .55], [-.15, up ? .4 : 0, 1], [0, -1, .1], .06); P.lean = up ? .08 : .34; P.frown = 1; P.smile = -1; P.open = .5; P.hx += up ? -.1 : .2; P.fast = 24; },
  facepalm: (P, t) => { h(P, 'R', 'k', [.2, -.55, 1.55], [-.12, 1, -.12], [0, 0, -1], .06, .06, .1, [.8, -.6, .4]); h(P, 'L', 't', [.6, .2, .4], [-.7, 0, .6], [0, -1, 0], .15); P.lean = .22; P.gaze = 0; P.hx += .5; P.hy = sin(t * 4.5) * .12; P.lid = 1; P.smile = -.8; P.frown = .7; },
  rubhead: (P, t) => { const s = sin(t * 7) * .12; h(P, 'R', 'k', [.42 + s, .12, 1.38], [-.8, .55, -.1], [0, 0, -1], .15); P.lean = .16; P.gaze = 0; P.hx += .4; P.smile = -.7; P.frown = .7; P.lid = .6; h(P, 'L', 't', [.8, .2, .35], [-.4, 0, 1], [0, -1, 0], .2); },
  slump: P => { h(P, 'B', 'b', [1.12, .15, .45], [-.1, -.9, .4], [-1, 0, 0], .25); P.lean = -.3; P.gaze = .15; P.hx += .45; P.hz = .12; P.smile = -.9; P.frown = .5; P.lid = .55; P.back = -.25; P.fast = 5; },
  shrug: (P, t) => { h(P, 'B', 'b', [1.4, 1.35 + .1 * sin(t * 5), 1], [.6, .15, .8], [-.1, 1, .1], .1); P.hz = .15; P.smile = -.35; P.brow = .1; P.fast = 13; },
  // Miteinander
  guard: P => { h(P, 'B', 'b', [.75, 2.15, 1.5], [0, .95, .2], [0, .1, 1], .04); P.lean = -.2; P.brow = .1; P.smile = -.5; P.open = .3; P.fast = 15; },
  point: (P, t, k, a, o) => { palms(P, .3); aim(P, a, o.to?.()); P.see = o.to?.(); P.lean = .14; P.smile = .5; P.fast = 13; P.hx += .08 * sin(t * 6); },
  bid: (P, t, k, a, o) => { palms(P, .35); h(P, 'R', 'b', [1.05, 3.05, .7], [0, 1, .1], [0, 0, 1], .9, 0, .5); P.lean = .12; P.open = t < .5 ? .4 : 0; P.brow = .08; P.see = o.to?.(); P.fast = 15; },
  wave: (P, t) => { palms(P, .25); const w = sin(t * 11); h(P, 'R', 'b', [1.2 + .28 * w, 2.05, 1.15], [.35 * w + .1, .35, 1], [.1, -.95, .3], .1); P.hy += .16 * sin(t * 8); P.smile = -.5; P.frown = .3; P.lean = -.08; P.fast = 18; },
  bless: (P, t) => { h(P, 'R', 'b', [.7, 2.2, 1.35], [-.1, .95, .25], [0, 0, 1], .05); h(P, 'L', 'b', [.1, 1.75, .98], [-.8, .5, 0], [0, 0, -1], .1); P.hx += .18 + .14 * sin(t * 2.6); P.smile = .85; P.lid = .35; P.gaze = .7; },
  peace: (P, t, k, a) => { h(P, 'B', 't', [.2, .3, .45], [-.35, .5, .8], [-1, 0, 0], .1); P.hx += .16 + .13 * sin(t * 1.9 + a.i * .4); P.roll = sin(t * .95 + a.i) * .05; P.smile = .7; P.lid = .88; P.gaze = .3; },
  awe: (P, t) => { h(P, 'B', 'b', [1.05, 2.25, 1.15], [.1, .95, .3], [-.3, 0, 1], .1); P.open = .55; P.brow = .16; P.smile = .1; P.lean = -.08; P.hx -= .1; },
  cover: (P, t) => { h(P, 'B', 'b', [.16, .1, .92], [-.35, -.75, .3], [0, 0, -1], .15); P.sit = 0; P.back = -.35; P.lean = .16; P.open = .5; P.brow = .16; P.smile = -.6; P.hop = .05 * abs(sin(t * 11)); P.fast = 16; },
  // Aufspringen: nur in großen Momenten, der Stuhl rollt dabei zurück
  rage: (P, t) => { P.sit = 0; const up = t < .34 || t > .78 && t < 1.08; if (t < 1.5) { h(P, 'B', up ? 'b' : 't', up ? [1.2, 3.0, .7] : [1.1, .19, .5], up ? [.05, 1, .1] : [-.2, 0, 1], up ? [0, 0, 1] : [0, -1, 0], .1); P.lean = up ? .02 : .46; P.hop = t < .34 ? .22 * sin(t / .34 * PI) : 0; P.hx -= up ? .1 : .16; } else { h(P, 'B', 'b', [1.75, 2.35 + .12 * sin(t * 9), .35], [.75, .5, .3], [0, .5, .9], .08); P.lean = -.14; P.hx -= .12; } P.frown = 1; P.smile = -1; P.open = .75; P.fast = 24; },
  triumph: (P, t, k, a) => { P.sit = 0; const w = sin(t * 8 + a.i) * .16; h(P, 'B', 'b', [1.3 + w, 3.3 + .12 * abs(w), .5], [.15, 1, 0], [0, 0, 1], t < 1 ? 1 : .05); P.L.at = [1.3 - w, 3.3, .5]; P.hop = max(0, sin(t * 7)) * .26 * a.lively; P.open = .75; P.smile = 1; P.brow = .1; P.hx -= .16; P.fast = 18; },
  gape: (P, t, k, a, o) => { P.sit = 0; P.back = -.35; P.see = o.at; P.brow = .16; P.open = .5 + .15 * sin(t * 5); P.fast = 13; if ((a.i + (o.odd | 0)) % 2) { h(P, 'B', 'k', [1.02, .42, .25], [-.35, .85, .1], [-1, 0, 0], .25, .2, .2, [1, -.2, .1]); P.lean = -.06; } else { palms(P, .3); aim(P, a, o.at, .15); P.lean = .12; } P.smile = o.good ? .7 : -.7; },
  plead: (P, t) => { P.sit = 0; const j = sin(t * 10) * .22; h(P, 'B', 'b', [1.0, 1.95 + j, 1.6], [-.1, .1 + j, 1], [-.2, 1, .2], .12); P.L.at = [1.0, 1.95 - j, 1.6]; P.lean = .22; P.see = X0; P.frown = .7; P.brow = .06; P.smile = -.6; P.open = .3 + .4 * abs(sin(t * 8)); P.hop = t < .3 ? .2 * sin(t / .3 * PI) : 0; P.fast = 20; },
  crow: (P, t, k, a, o) => { P.sit = 0; h(P, 'B', 'b', [1.22, .55, .1], [-.75, -.4, .5], [-1, 0, 0], .4, .4, .2, [1, 0, -.3]); if (t > .35) aim(P, a, o.to?.()); P.see = o.to?.(); P.smile = 1; P.brow = .07; P.lid = .22; P.open = t % 1 < .4 ? .25 : 0; P.hz = .1; P.fast = 13; P.lean = .06; },
  relief: (P, t) => { P.sit = 0; if (t < 1.1) { h(P, 'R', 'k', [.55 - t * .5, .35, 1.3], [-.9, .4, 0], [0, 0, -1], .1); h(P, 'L', 't', [.9, .2, .35], [-.3, 0, 1], [0, -1, 0], .15); P.lid = .8; P.open = .45; P.lean = .08; } else { h(P, 'B', 'b', [1.3, 3.2, .5], [.2, 1, 0], [0, 0, 1], .08); P.smile = 1; P.open = .5; P.hx -= .15; } P.fast = 14; },
  // Bei Erdstoß und Stromausfall
  brace: (P, t) => { h(P, 'B', 'b', [1.12, .36, .55], [-.05, -.1, 1], [0, -1, 0], .8); const w = exp(-t * .5) * .09; P.lean = -.1 + sin(t * 23) * w; P.side = sin(t * 19) * w; P.brow = .16; P.open = .35; P.smile = -.6; P.hz = sin(t * 17) * w; P.fast = 20; },
  startle: (P, t, k, a) => { h(P, 'B', 't', [1.1, .2, .25], [-.2, 0, 1], [0, -1, 0], .3); P.lean = -.1; P.gaze = .2; P.hy = sin(t * 2.6 + a.i * 2) * .6; P.brow = .15; P.open = t < .8 ? .55 : .15; P.smile = -.3; P.fast = 11; },
  settle: (P, t) => { h(P, 'B', 'b', [1.1, .36, .4], [-.05, -.1, 1], [0, -1, 0], .6); P.side = sin(t * 7) * .12 * exp(-t); P.roll = sin(t * 7) * .06 * exp(-t); P.lean = .02; P.smile = .35; P.fast = 10; },
  // Abgang: Stuhl anschieben, bitterer Blick zurück
  push: (P, t) => { h(P, 'B', 'b', [.75, 1.55, .9 + .85 * clamp((t - .35) / .5)], [-.1, .2, 1], [0, -.5, 1], .5); P.lean = .06 + .16 * clamp((t - .35) / .5); P.frown = .7; P.smile = -.8; P.hx += .25; },
  bitter: (P, t, k, a, o) => { cross(P); P.see = o.at?.(); P.frown = 1; P.smile = -.85; P.lid = .35; P.lean = -.04; P.hy += t > 1 ? sin(t * 6) * .12 : 0; },
  // Aus: nach vorn sacken, aufspringen, auf den Tisch schlagen, Arme zurückwerfen
  ruin: (P, t) => {
    P.smile = -1; P.frown = .7; if (t > 1.2) { G.rage(P, t - 1.2); if (t > 3.1) P.back = -.9; return; }
    if (t < 1.5) { h(P, 'B', 't', [.95, .2, .75], [-.5, 0, 1], [0, -1, 0], .2); P.lean = 1.0; P.gaze = 0; P.hx += .45; P.hy = .3; P.lid = 1; P.fast = 6; } },
};

// Für diese Gesten braucht man beide Hände: Das Handy wird vorher abgelegt.
export const HANDS = new Set(['rub', 'shake', 'toss', 'slide', 'shove', 'rake', 'claim', 'place', 'read', 'cheer', 'clap', 'spin', 'raise', 'slam', 'cover', 'ruin', 'rage', 'triumph', 'gape', 'plead', 'relief', 'brace', 'push', 'bitter']);
const RISE = new Set(['cheer', 'rage', 'triumph', 'gape', 'plead', 'crow', 'relief', 'ruin']), CALM = 45, X0 = V(0, 0, 0); // springt auf; Sekunden Ruhe danach je Figur
const REACH = 1.15, STEP = 2 * REACH * K; // Schrittweite
const GRAB = .42, soft = x => { x = clamp(x); return x * x * (3 - 2 * x); };

const CROWN = (() => { let g; return () => g ??= (() => { const G = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#f2bb3a', metalness: .55, roughness: .28, side: THREE.DoubleSide, emissive: '#8a5a00', emissiveIntensity: .55 }), n = 60, p = [], ix = [];
  for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, z = abs(((i / n * 6) % 1) - .5) * 2; for (const [y, r] of [[0, 1], [.5 + z * .75, 1.16]]) p.push(cos(a) * r, y, sin(a) * r); if (i < n) { const o = i * 2; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(ix); geo.computeVertexNormals(); G.add(new THREE.Mesh(geo, m)); const rim = new THREE.Mesh(new THREE.TorusGeometry(1.02, .08, 8, 40).rotateX(PI / 2), m); rim.position.y = .05; G.add(rim);
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2, s = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), m); s.position.set(cos(a) * 1.16, 1.3, sin(a) * 1.16); const j = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), new THREE.MeshStandardMaterial({ color: i % 2 ? '#c4202c' : '#2563c9', roughness: .15 })); j.position.set(cos(a + .52) * 1.03, .26, sin(a + .52) * 1.03); G.add(s, j); } return G; })(); })();

export class Cast {
  // seat(i) → { yaw, off } je Platz; info() → { active, focus } liefert, wer dran ist und wohin alle schauen
  constructor(scene, { seat, info, still, tags }) { Object.assign(this, { scene, seat, info, still, box: tags, list: [], chairs: [], time: 0, lead: null, poor: null, sig: null }); this.crown = CROWN(); this.crown.visible = false; scene.add(this.crown); this.eye = V(); this.set([]); }
  // Nur die gewählten Figuren sitzen am Tisch; an freien Seiten bleibt der Stuhl leer.
  set(toks, enter = true) {
    const sig = toks.join(); if (sig === this.sig) return; const old = this.list; this.sig = sig; this.lead = this.poor = null;
    this.chairs.forEach(c => this.scene.remove(c)); const seats = toks.map((_, i) => this.seat(i)), free = [0, 1, 2, 3].map(k => [0, -PI / 2, PI, PI / 2][k]).filter(y => !seats.some(s => abs(s.yaw - y) < .01)).map(yaw => ({ yaw, off: 0 }));
    this.chairs = [...seats, ...free].map(s => { const c = buildChair(), H = new THREE.Group(); H.add(c); H.userData.c = c; this.#seatAt(H, s); this.scene.add(H); return H; });
    this.list = toks.map((tok, i) => {
      const k = old.findIndex(a => a && a.tok === tok && a.i === i), s = seats[i]; let a = k >= 0 ? old[k] : null; if (a) old[k] = null;
      else { const R = person(tok), g = R.root; g.scale.setScalar(K); for (const m of R.mats) { m.envMap = this.scene.environment; m.envMapIntensity = .85; } a = { tok, R, g, home: new THREE.Group(), H: { R: null, L: null }, P: null, late: i * .22, salt: tok * 7 + i, i, lively: this.still ? 0 : 1, idle: 'rest', idleT: 0, idleEnd: rnd(2, 5), look: V(0, 3, 0), glance: null, glanceEnd: 0, ly: 0, lp: 0, blink: rnd(1, 4), sac: [0, 0], at: null, path: null, hidden: false, away: false, tuck: null, amp: 0, gait: 0, calm: 0, risen: false, held: false, up: false, gone: false, act: null, q: V(), top: V() }; a.home.add(g); this.scene.add(a.home); a.enter = enter; }
      Object.assign(a, { i, seat: s, chair: this.chairs[i].userData.c, desk: V(s.off, TABLE_Y, 14).applyAxisAngle(V(0, 1, 0), s.yaw) }); this.#seatAt(a.home, s); return a;
    });
    for (const a of old) if (a) { this.scene.remove(a.home); a.R.dispose(); }
    this.box.replaceChildren(...toks.map((_, i) => { const e = document.createElement('div'); e.className = 'tag'; e.hidden = true; e.innerHTML = '<b></b><span></span>'; this.list[i].tag = e; return e; })); this.look?.();
  }
  #seatAt(o, s) { o.rotation.y = s.yaw + PI; o.position.set(s.off, FLOOR, SEAT).applyAxisAngle(V(0, 1, 0), s.yaw); }
  // Spielbeginn: alle stehen hinter ihrem Stuhl und setzen sich nacheinander
  enter() { this.list.forEach((a, i) => { if (a.P) Object.assign(a.P, { sit: 0, back: -.9 }); a.hold = .7 + i * .28; }); }
  label(i, name, cash, color, cur) { const e = this.list[i]?.tag; if (!e) return; e.style.setProperty('--c', color); e.classList.toggle('cur', cur); e.firstChild.textContent = name; e.lastChild.textContent = `${cash.toLocaleString('de-DE')}$`; }
  // Vor dem ersten Zug: alle noch draußen, Stühle am Tisch
  offstage() { this.list.forEach((a, i) => { Object.assign(a, { hidden: true, away: true, tuck: 'in', up: false, hold: 0, act: null }); a.chair.position.z = 3; if (a.P) Object.assign(a.P, { sit: 0, back: -.9 }); this.free(i, { x: LIFT.x, z: LIFT.z + 8, yaw: PI }); }); }
  out(i) { const a = this.list[i]; Object.assign(a, { gone: true, hidden: true, tuck: 'in', at: null, path: null, act: null }); }
  state(i, o) { const a = this.list[i]; if (a) Object.assign(a, o); }
  // Geste starten; endet von selbst nach dur Sekunden
  do(i, name, dur = 1.6, o = {}) { const a = this.list[i]; if (a && !a.gone) a.act = { fn: G[name], name, t: -(o.late || 0), dur, o }; return a; }
  all(name, dur, except = [], o = {}) { this.list.forEach((a, j) => { if (!a.gone && !except.includes(j)) this.do(j, Array.isArray(name) ? pick(name) : name, dur, { ...o, late: rnd(0, .3) + (o.late || 0) }); }); }
  seq(i, steps) { const a = this.list[i]; if (!a || a.gone) return; const next = () => { const s = steps.shift(); if (!s) return; this.do(i, s[0], s[1], { ...s[2], then: next }); }; next(); }
  stand(i, up = true) { this.list.forEach((a, j) => { a.up = up && j === i; }); }
  // Aufspringen, wenn es passt: höchstens zwei zugleich (crowd: vier), danach bleibt die Figur eine Weile sitzen. Sonst bleibt es bei einer Geste im Sitzen.
  mayRise(i, crowd) { const a = this.list[i]; if (!a?.P || a.gone || a.at || a.hidden || a.held || a.ph?.open || a.act && RISE.has(a.act.name) || this.time < a.calm || this.list.filter(x => x.act && RISE.has(x.act.name)).length >= (crowd ? 4 : 2)) return false; a.calm = this.time + CALM; return true; }
  rise(i, name, dur, o = {}, calm) { if (this.mayRise(i, o.crowd)) return this.do(i, name, dur, o); if (calm) this.do(i, ...calm); return null; }
  // Frei im Raum: aus dem Sitz lösen, einen Weg gehen, sich drehen, wieder Platz nehmen
  #spot(a) { const p = V(0, 0, (a.P?.back ?? -.9) * K).applyAxisAngle(V(0, 1, 0), a.home.rotation.y).add(a.home.position); return { x: p.x, z: p.z, yaw: a.home.rotation.y }; }
  free(i, at) { const a = this.list[i]; a.at = at ?? this.#spot(a); a.turn = a.at.yaw; a.act = null; return a; }
  walk(i, pts, v, o = {}) { const a = this.list[i]; if (!a.at) this.free(i); const c = new THREE.CatmullRomCurve3([V(a.at.x, 0, a.at.z), ...pts], false, 'centripetal'); c.arcLengthDivisions = 400; return new Promise(res => { a.path = { c, len: c.getLength(), s: 0, v, ...o, res }; }); }
  face(i, yaw) { const a = this.list[i]; if (a?.at) a.turn = yaw; }
  sit(i) { const a = this.list[i]; a.at = a.path = a.tuck = null; if (a.P) Object.assign(a.P, { sit: 0, back: -.9 }); a.hold = .12; }
  #move(a, dt) {
    const p = a.path, A = a.at, turn = (to, r) => { A.yaw += atan2(sin(to - A.yaw), cos(to - A.yaw)) * (1 - exp(-dt * r)); }; a.amp += ((p ? 1 : 0) - a.amp) * (1 - exp(-dt * 8)); if (!p) return turn(a.turn, 6);
    const ds = min(p.len - p.s, p.v * dt * clamp(min((p.len - p.s) / 6, .3 + p.s / 6), .3)), half = floor(a.gait / STEP); p.s += ds; a.gait += ds; if (floor(a.gait / STEP) !== half) this.sound?.('foot', p.heavy ? 1.3 : .8);
    const u = p.s / p.len, q = p.c.getPointAt(u, X[0]); A.x = q.x; A.z = q.z; const t = p.c.getTangentAt(u, X[1]); turn(a.turn = atan2(t.x, t.z), 8); if (p.near && p.len - p.s < p.near) { p.near = 0; p.onNear?.(); } if (p.len - p.s < .02) { a.path = null; p.res(); }
  }
  // Kurz zum Handy (buzz) oder zum Wandmonitor (wall) schauen
  peek(i, what, at, sec) { const a = this.list[i]; if (a && !a.gone && !a.at) a.eyes = { what, at, t: -rnd(0, .5), sec }; }
  head(i) { return this.list[i]?.top.clone().setY(this.list[i].top.y - 5); }
  // Weltpunkt der Hand (oder zwischen beiden Händen)
  grip(i, both) { const b = this.list[i].R.b, p = b.fingR.getWorldPosition(V()); return both ? p.lerp(b.fingL.getWorldPosition(V()), .5) : p; }
  #target(a) { // Wohin schaut die Figur?
    const { active, focus } = this.info(); if (a.P?.see) return a.P.see; if (focus && (this.time % 7 < 6 || a.i === active)) return focus;
    if (this.time > a.glanceEnd) { a.glanceEnd = this.time + rnd(1.4, 4.5); const o = this.list.filter(x => x !== a && !x.gone).map(x => x.i), r = Math.random(); a.glance = r < .4 && active !== a.i ? active : r < .55 && this.lead !== null && this.lead !== a.i ? this.lead : r < .65 && this.poor !== null && this.poor !== a.i ? this.poor : r < .78 ? 'desk' : r < .9 ? 'board' : pick(o) ?? 'board'; }
    return a.glance === 'desk' ? a.desk : a.glance === 'board' ? V(sin(a.salt) * 5, 0, cos(a.salt) * 5) : this.head(a.glance) ?? V();
  }
  tick(dt, cam, w, hgt, show) {
    const roof = w < hgt ? 62 + Math.ceil(this.list.length / 2) * 52 : 58; // im Hochformat bleiben die Schilder unter den Spieleranzeigen
    this.time += dt; const T = this.time; cam.getWorldPosition(this.eye);
    for (const a of this.list) {
      if (a.late > 0) { a.late -= dt; if (a.P) a.late = 0; }
      this.#pose(a, dt, T);
      // Wer direkt vor der Kamera sitzt, würde das Brett verdecken und bleibt unsichtbar
      const e = a.q.copy(this.eye).sub(a.home.position).applyAxisAngle(V(0, 1, 0), -a.home.rotation.y), hide = (e.z < 2.5 && abs(e.x) < 13 && e.z > -40) || Math.hypot(e.x, e.z) < 20.5 || this.bare; a.home.visible = !a.hidden && !this.bare && !(a.at ? hypot(this.eye.x - a.at.x, this.eye.z - a.at.z) < 9 : hide); this.chairs[a.i].visible = !hide;
      a.g.updateMatrixWorld(true); a.R.b.head.getWorldPosition(a.top); a.top.y += (1.15 + 1.35 + (a.R.c.hat || a.R.c.cap ? .45 : .15)) * K;
    }
    for (const c of this.chairs.slice(this.list.length)) { const e = this.eye.clone().sub(c.position).applyAxisAngle(V(0, 1, 0), -c.rotation.y); c.visible = !this.bare && !(e.z < 2.5 && abs(e.x) < 13); }
    const L = this.list[this.lead], C = this.crown; C.visible = !!L && show && L.home.visible; if (C.visible) { const p = L.top.clone(); p.y += .9 + sin(T * 2) * .25; if (this.crownOf !== L) { C.position.copy(p).setY(p.y + 6); this.crownOf = L; } C.position.lerp(p, 1 - exp(-dt * 7)); C.rotation.y += dt * .8; C.scale.setScalar(1.75); }
    for (const a of this.list) { const s = a.tag.style, p = a.q.copy(a.top); p.y += a === L ? 4.2 : .8; p.project(cam); const on = show && a.home.visible && !a.gone && p.z < 1 && abs(p.x) < 1.02 && p.y > -.9 && p.y < 1.25; a.tag.hidden = !on; if (on) s.transform = `translate(-50%, -100%) translate(${Math.min(w - 44, max(44, (p.x + 1) / 2 * w)).toFixed(1)}px, ${max(roof, (1 - p.y) / 2 * hgt).toFixed(1)}px)`; }
  }
  // Handy: hingreifen, anheben, lesen, wieder ablegen. k läuft von 0 (liegt) bis 1 (vor dem Gesicht), ab GRAB ist es in der Hand.
  #phone(a, N, A, dt) {
    const F = a.ph, E = a.eyes; if (E && !A) { E.t += dt; if (E.t > E.sec) a.eyes = null; else if (E.t > 0) { N.see = E.at; N.gaze = 1; if (E.what === 'glance') N.brow = .04; else if (E.what !== 'buzz') { N.brow = .12; N.open = .22; N.hx -= .06; } else N.hx += .1; } }
    if (!F) return; if (a.away) return; const want = (F.open || F.typing > 0 || F.held > 0) && !a.gone && !a.at && !(A && HANDS.has(A.name)) && !(a.hold > 0), k0 = F.k, T = this.time; F.k = clamp(F.k + dt * (want ? .85 : -1)); F.up = want;
    if (k0 < GRAB && F.k >= GRAB) { F.from.copy(F.root.position); F.off = null; this.sound?.('phoneUp'); } if (k0 >= GRAB && F.k < GRAB) this.sound?.('phoneDown'); if (F.k <= 0 || !a.P) return;
    N.fast = 13; if (!A) { palms(N, .3); N.sit = 1; } // im Sitzen lesen
    if (F.k < GRAB || !want) { // Hand auf dem Tisch am Handy, beim Zurückziehen löst sie sich nach oben
      const p = a.g.worldToLocal(X[0].copy(F.pos)), near = want ? soft(F.k / GRAB * 1.6) : F.k < GRAB ? soft(F.k / GRAB) : 1; h(N, 'R', 't', [-p.x * near + .95 * (1 - near), max(.2, p.y - TY + a.P.hop + .24 + .3 * (1 - near)), (p.z - EZ + a.P.back - .62) * near + .3 * (1 - near)], [-.05, -.2, 1], [0, -1, 0], .3); N.lean = max(N.lean, .1 + .5 * near); N.twist = -.4 * near; N.side -= .12 * near; if (!A) { N.see = F.pos; N.gaze = 1; }
    } else {
      const t = T + a.i * 1.7, swipe = max(0, sin(t * 3.1)) * (sin(t * .7) > -.3 ? 1 : 0), tap = t % 7 < 1.5, u = F.selfie, v = F.pull; if (u) h(N, 'R', 'b', [.72, 2.45, 1.75], [-.2, .9, .4], [-.3, .15, -.95], .5, .34, .2, [.8, -.7, .1]); else h(N, 'R', 'b', [.22 - v * .75, 1.36 + abs(v) * .1, 1.62 - abs(v) * .35], [-.1, .8, .6], [-.1, .6, -.8], .5, .34, .12 + .5 * swipe, [.8, -.7, .1]);
      if (F.typing > 0 || F.keys > 0) { const d = s => .1 + .5 * max(0, sin(T * 13 + s)); h(N, 'R', 'b', [.3, 1.36, 1.6], [-.12, .8, .6], [-.25, .6, -.75], .5, .34, d(0), [.8, -.7, .1]); h(N, 'L', 'b', [.42, 1.36, 1.6], [-.12, .8, .6], [-.25, .6, -.75], .5, .34, d(2.4), [.8, -.7, .1]); N.see = F.root.position; N.gaze = 1; N.hx += .12; N.lean = .12; N.lid = .2; N.smile = (a.salt % 2 ? .6 : .2); N.fast = 18; }
      else if (!A) { if (tap) h(N, 'L', 'b', [.5, 1.3, 1.45], [-.7, .6, .4], [-.5, .3, .8], .85, .05 + .16 * abs(sin(t * 9)), .5, [.8, -.7, .1]); if (!(a.eyes && a.eyes.t > 0)) { N.see = F.root.position; N.gaze = 1; N.hx += .1 + .035 * sin(t * 1.9) + .05 * max(0, sin(t * .9)) * sin(t * 6); } N.lean = .1; N.smile = F.mood > 0 ? .75 : F.mood < 0 ? -.75 : N.smile; N.frown = F.mood < 0 ? .65 : 0; N.brow = F.mood > 0 ? .05 : 0; }
    }
  }
  #carry(a, dt) {
    const F = a.ph; if (!F) return; const o = F.root, e = soft((F.k - GRAB) / (1 - GRAB)); o.visible = !a.gone && !a.away && (F.k < GRAB || a.home.visible); if (F.k < GRAB) { o.position.lerp(F.pos, 1 - exp(-dt * 16)); o.quaternion.slerp(F.quat, 1 - exp(-dt * 16)); return; }
    a.g.updateMatrixWorld(true); const b = a.R.b, p = b.fingR.getWorldPosition(X[0]), eye = b.head.localToWorld(X[1].set(0, 1.1, .6)), z = X[2].copy(eye).sub(p), x = X[3].set(0, 1, 0).cross(z).normalize(), y = X[4]; z.y *= .55; z.normalize(); y.crossVectors(z, x); p.addScaledVector(z, .55).addScaledVector(y, .75); Q[0].setFromRotationMatrix(M4.makeBasis(x, y, z));
    // Beim Anheben bleibt das Handy an der Hand, beim Ablegen gleitet es auf seinen Platz
    if (F.up) { F.off ??= F.from.clone().sub(p); p.addScaledVector(F.off, 1 - e); } else p.lerpVectors(F.pos, X[5].copy(p), e); o.position.lerp(p, 1 - exp(-dt * 24)); o.quaternion.slerpQuaternions(F.quat, Q[0], e);
  }
  #pose(a, dt, T) {
    if (a.hidden && a.P) { this.#chair(a, dt, a.P); if (a.ph) a.ph.root.visible = false; return; } if (a.at) this.#move(a, dt);
    const R = a.R, b = R.b, c = R.c, { active } = this.info(), first = !a.P, mine = a.i === active;
    const N = { sit: a.up ? 0 : 1, hop: 0, back: 0, lean: .08, side: 0, twist: 0, roll: 0, hx: 0, hy: 0, hz: 0, gaze: 1, spin: 0, brow: 0, frown: 0, lid: 0, smile: (c.smile || 0) * .5, open: 0, fast: 9, see: null }; a.idleT += dt;
    // Grundhaltung: gehend, stehend, in Haft oder eine wechselnde Ruhehaltung
    if (a.at) { const w = cos(a.gait / STEP * PI) * a.amp, low = a.gone ? .5 : 0; N.sit = 0; N.back = -.9; for (const [s, q] of [['R', w], ['L', -w]]) h(N, s, 'b', [1.16, .12 + .22 * abs(q), .16 + .72 * q * (1 - low * .5)], [-.08, -.9 + .3 * abs(q), .35 + .3 * q], [-1, 0, 0], .35, .3, .2, [.9, -.3, -.5]); N.twist = -.13 * w; N.roll = .025 * sin(a.gait / STEP * PI) * a.amp; N.lean = .05 + low * .22; N.hx += low * .5; N.gaze = a.gone ? .15 : .55; N.fast = 16; if (a.gone) { N.smile = -1; N.frown = .8; } }
    else if (a.up) STAND[a.stance ?? 'lean'](N, T); else if (a.held) { const k = (T + a.salt) % 9; if (k < 6) { cross(N); N.lean = -.12; } else IDLE.tap(N, T, 0, a); N.frown = .9; N.smile = -.8; N.lid = .3; }
    else { if (a.idleT > a.idleEnd) { a.idleT = 0; a.idleEnd = rnd(3.5, 8); a.salt++; a.idle = pick(mine ? ['rest', 'fold', 'tap', 'chin', 'peek'] : Object.keys(IDLE).filter(k => k !== a.idle)); if (['tidy', 'peek'].includes(a.idle)) a.idleEnd = 2.4; } IDLE[a.idle](N, a.idleT, 0, a); }
    const A = a.act; if (A) { A.t += dt; if (A.t >= A.dur) { a.act = null; A.o.then?.(); } else if (A.t >= 0) A.fn(N, A.t, A.t / A.dur, a, A.o); }
    this.#phone(a, N, A && A.t >= 0 ? A : null, dt);
    if (first) { a.P = { ...N, sit: a.enter || a.at ? 0 : 1, back: a.enter || a.at ? -.9 : 0 }; a.hold ||= a.enter ? .35 + a.late : 0; } if (a.hold > 0) { a.hold -= dt; N.sit = 0; N.back = -.9; }
    const P = a.P, k = r => 1 - exp(-dt * r); a.spun = N.spin;
    for (const n of ['lean', 'side', 'twist', 'roll', 'hx', 'hy', 'hz', 'gaze', 'brow', 'frown', 'lid', 'smile', 'open']) P[n] += (N[n] - P[n]) * k(max(6, N.fast * .7)); P.sit += (N.sit - P.sit) * k(RISE.has(a.act?.name) ? 8 : 4.2); { const up = P.sit < .5; if (up !== a.risen && !a.at) this.sound?.('chair', RISE.has(a.act?.name) ? 1.2 : .5); a.risen = up; } P.back += (N.back - P.back) * k(5); P.hop += (N.hop - P.hop) * k(30); P.see = N.see;
    // Körper: Hüfte senkt sich, die Füße bleiben am Boden
    const breath = sin(T * 1.7 + a.i * 1.3), g = a.gait / STEP * PI, hip = LEG - SINK * P.sit - (a.at ? (.24 - .07 * cos(2 * g)) * a.amp : 0), fz = 1.74 * P.sit, len = min(3.995, hypot(hip, fz)), base = atan2(fz, hip), bend = acos(len / 4);
    if (a.at) { const q = a.home.worldToLocal(X[0].set(a.at.x, FLOOR, a.at.z)); a.g.position.set(q.x, P.hop * K, q.z); a.g.rotation.y = a.at.yaw - a.home.rotation.y; } else { a.g.position.set(0, P.hop * K, P.back * K); a.g.rotation.y = a.spun; } b.hips.position.set(P.side, hip, 0); for (const s of ['L', 'R']) { b['leg' + s].rotation.x = -(base + bend); b['shin' + s].rotation.x = 2 * bend; }
    if (a.at) for (const s of ['L', 'R']) { // Schritt: Standbein schiebt nach hinten, Spielbein schwingt angehoben vor
      const u = ((g / PI / 2 + (s === 'L' ? 0 : .5)) % 1 + 1) % 1, w = u < .5 ? 0 : (u - .5) * 2, z = REACH * (u < .5 ? 1 - 4 * u : -1 + 2 * soft(w)) * a.amp, y = .5 * sin(PI * w) * a.amp, H = hip - y, l = min(3.995, hypot(H, z)), B = atan2(z, H), n = acos(l / 4); b['leg' + s].rotation.x = -(B + n); b['shin' + s].rotation.x = 2 * n; }
    b.spine.rotation.set(P.lean * .55, P.twist * .5, P.roll); b.chest.rotation.set(P.lean * .45 + breath * .012, P.twist * .5, -P.roll * .4); b.chest.position.y = .95 + breath * .008;
    this.#chair(a, dt, P);
    // Blick: Kopf folgt weich, die Augen eilen voraus
    const qc = Q[0].copy(b.spine.quaternion).multiply(b.chest.quaternion), eye = X[0].copy(b.head.position).applyQuaternion(b.chest.quaternion).add(b.chest.position).applyQuaternion(b.spine.quaternion).add(b.spine.position).add(b.hips.position); eye.y += 1.1;
    const d = a.g.worldToLocal(X[1].copy(this.#target(a))).sub(eye).applyQuaternion(Q[1].copy(qc).invert()), yaw = clamp(atan2(d.x, max(.05, d.z)), -1.25, 1.25), pit = clamp(atan2(-d.y, hypot(d.x, d.z)), -.6, .8);
    a.ly += (yaw - a.ly) * k(5.5); a.lp += (pit - a.lp) * k(5.5); b.head.rotation.set(a.lp * .8 * P.gaze + P.hx + breath * .01, a.ly * .85 * P.gaze + P.hy, P.hz + a.ly * .05, 'YXZ');
    if (Math.random() < dt * .8) a.sac = [rnd(-.09, .09), rnd(-.05, .05)]; const ey = clamp((yaw - a.ly * .85) * P.gaze, -.45, .45) + a.sac[0], ep = clamp((pit - a.lp * .8) * P.gaze, -.3, .3) + a.sac[1];
    a.blink -= dt; if (a.blink < -.16) a.blink = rnd(1.6, 5); const shut = max(P.lid, a.blink < 0 ? sin(-a.blink / .16 * PI) : 0);
    for (const s of ['L', 'R']) { const m = s === 'L' ? 1 : -1; b['eye' + s].rotation.set(ep, ey, 0); b['lid' + s].rotation.x = -.95 + (c.lid || 0) + ep * .6 + shut * (1.35 - (c.lid || 0)); const B = b['brow' + s]; B.position.y = B.userData.home.y + P.brow - P.frown * .06; B.rotation.z = m * (P.frown * .32 - P.brow * .8); }
    R.mouth.set(clamp(P.smile, -1, 1), clamp(P.open));
    // Hände in den Raum der Figur umrechnen, weich hinführen, Arme per IK
    const qh = Q[2].copy(qc).multiply(b.head.quaternion);
    for (const s of ['R', 'L']) {
      const n = N[s], m = s === 'L' ? 1 : -1, at = X[2].set(n.at[0] * m, n.at[1], n.at[2]), f = X[3].set(n.f[0] * m, n.f[1], n.f[2]).normalize(), p = X[4].set(n.p[0] * m, n.p[1], n.p[2]).normalize();
      if (n.sp === 't') { at.y += TY - P.hop; at.z += EZ - P.back; } else { if (n.sp === 'k') { at.y += 1.15; at.z += .05; at.applyQuaternion(b.head.quaternion).add(b.head.position); f.applyQuaternion(qh); p.applyQuaternion(qh); } else { at.y -= 1.25; f.applyQuaternion(qc); p.applyQuaternion(qc); } at.applyQuaternion(b.chest.quaternion).add(b.chest.position).applyQuaternion(b.spine.quaternion).add(b.spine.position).add(b.hips.position); }
      const W = a.H[s] ??= { at: at.clone(), f: f.clone(), p: p.clone(), o: V(...n.pole), c: [n.curl, n.idx, n.th] }, r = k(N.fast); W.at.lerp(at, r); W.f.lerp(f, r); W.p.lerp(p, r); W.o.lerp(X[5].set(...n.pole), r); [n.curl, n.idx, n.th].forEach((v, j) => { W.c[j] += (v - W.c[j]) * r; });
      if (!a.at && W.at.y < TY + .17 && W.at.z > EZ - .1 - P.back && W.at.z < EZ + 5) W.at.y = TY + .17; // Hände gleiten nicht durch die Platte
      reach(R, m, [W.at.x * m, W.at.y - hip, W.at.z], [W.f.x * m, W.f.y, W.f.z], [W.p.x * m, W.p.y, W.p.z], W.o.toArray()); b['arm' + s].position.x = m * 1.05; fingers(R, m, ...W.c);
    }
    this.#carry(a, dt);
  }
  // Stuhl: folgt der Figur, steht ohne sie am Tisch (in) oder wartet herausgezogen (out)
  #chair(a, dt, P) { const C = a.chair, z = a.tuck === 'in' ? 3 : a.tuck === 'out' ? -8.2 : (P.back * .9 - clamp(1 - P.sit) * 1.05) * K; C.position.y = a.act?.name === 'fidget' ? P.hop * K : 0; C.position.z += (z - C.position.z) * (1 - exp(-dt * (a.tuck ? 4.5 : 8))); C.rotation.y = a.tuck || a.at ? 0 : a.spun || 0; }
}
const M4 = new THREE.Matrix4(), Q = Array.from({ length: 4 }, () => new THREE.Quaternion()), X = Array.from({ length: 6 }, () => V());
