// Kleine Angewohnheiten für die Pausen am Tisch. Aufbau wie die Gesten in cast.js: (Pose, Sekunden, Fortschritt, Figur, Angaben).
// Angaben o.at: Punkt oder Funktion mit dem Punkt, um den es geht. Diese Datei meldet ihre Gesten bei den Figuren an.
import * as THREE from 'three';
import { G, HANDS, h, palms, cross, touch } from './cast.js';

const { sin, abs, max, exp, PI } = Math, clamp = (v, a = 0, b = 1) => Math.min(b, max(a, v)), soft = x => { x = clamp(x); return x * x * (3 - 2 * x); }, at = o => (typeof o.at === 'function' ? o.at() : o.at);
const bump = (t, a, b, r = .25) => soft((t - a) / r) * (1 - soft((t - b) / r)); // 0 → 1 bei a, zurück auf 0 ab b
const from = (a, x, y, z) => a.g.localToWorld(new THREE.Vector3(x, y, z)), sky = a => from(a, 0, 16, 9);
const mouth = (P, s, z = 1.5) => h(P, s, 'k', [.2, -.62, z], [-.55, .8, -.1], [0, 0, -1], .25, .2, .2, [.9, -.6, .3]);
const wrist = (a, s) => a.R.b['hand' + s].getWorldPosition(new THREE.Vector3());
const toward = (a, p) => (a.g.worldToLocal(p.clone()).x > 0 ? 1 : -1); // auf welcher Seite der Figur liegt der Punkt?
const grasp = { lift: .55, f: [-.25, -.1, 1], palm: [-1, 0, 0], curl: .5 };

const NEW = {
  // Zubehör
  catch: (P, t, k, a, o) => { palms(P, .3); P.see = o.at; if (t > .22) touch(P, a, 'L', o.at, 1 - soft((t - 1.7) / .4), grasp); P.fast = t < .8 ? 30 : 10; P.brow = t < 1 ? .16 : .02; P.open = t < .8 ? .4 : 0; P.smile = t > 1 ? .6 : -.3; },
  innocent: (P, t, k, a) => { palms(P, .28); if (t < .75) { P.side = sin(t * 9) * .2; P.roll = sin(t * 9) * .07; P.lean = -.05; } else { P.see = sky(a); P.hz = .1; P.open = .12; P.smile = .15; P.brow = .1; P.hy = sin(t * 1.6) * .12; } },
  penclick: (P, t) => { palms(P, .3); h(P, 'R', 'b', [.95, 2.0, 1.15], [-.2, .95, .25], [-.9, 0, -.3], .8, .75, .25 + .45 * (sin(t * 21) > 0)); P.gaze = .4; P.hy = .25; P.lid = .25; P.fast = 28; },
  pocket: (P, t) => { palms(P, .3); h(P, 'R', 'b', [.1, 1.55, .88], [-1, .1, -.1], [0, 0, -1], .4, .3, .2, [.9, -.5, .1]); P.smile = .5; P.brow = .08; P.hz = .1; },
  glare: (P, t, k, a, o) => { cross(P); P.see = at(o); P.frown = 1; P.smile = -.7; P.lid = .4; P.lean = .06; P.hx += .06; },
  swat: (P, t, k, a, o) => { P.see = at(o); if (t < .95) { palms(P, .3); P.frown = .4; } else { const d = t < 1.12 ? .75 : .05; h(P, 'B', 'b', [d, 2.5, 1.55], [0, .8, .6], [-1, 0, 0], .04); P.lean = .2; P.fast = 32; P.frown = .5; } if (t > 1.6) { P.brow = .1; P.smile = -.2; } },
  espresso: (P, t, k, a, o) => {
    palms(P, .3); if (t < .55 || t > 3) { touch(P, a, 'R', o.at, t < .55 ? soft(t / .35) : 1 - soft((t - 3.3) / .35), { ...grasp, lift: .4 }); P.see = o.at; } else if (t < 1.65) { h(P, 'R', 'k', [.42, -.75, 1.55], [-.5, .5, .1], [-.8, 0, -.5], .6, .4, .4); P.hx -= .12; P.open = t > 1.05 ? .15 : 0; if (t > 1.35) { P.lid = 1; P.frown = 1; P.smile = -1; P.hz = .15; P.lean = -.1; P.fast = 22; } } else { h(P, 'R', 'b', [.42, 1.95, 1.5], [-.5, .4, .4], [-.8, 0, -.5], .6, .4, .4); P.see = wrist(a, 'R'); P.open = t < 2.6 ? .16 : 0; P.brow = .08; P.lean = .12; }
  },
  napkin: (P, t) => { const f = bump(t, .5, 1.7, .5); h(P, 'B', 'b', [.95 - .75 * f, 1.5, 1.5], [-.2, .4, .9], [-.9, .2, -.2], .55, .35, .45); P.hx += .3; P.gaze = .1; P.lid = .3; P.smile = -.1; },
  nudge: (P, t, k, a, o) => { palms(P, .3); touch(P, a, 'L', o.at, bump(t, .1, 2, .35), { lift: .3, curl: .2 }); P.see = t < .4 ? null : o.at; P.brow = t > .5 && t < 1.2 ? .14 : 0; P.smile = t > 1.3 ? .3 : -.3; },
  blowdust: (P, t, k, a, o) => { palms(P, .7, 1.7); const w = bump(t, 0, 1.5, .4); P.lean = .1 + .6 * w; P.see = o.at; P.open = t > .55 && t < 1.35 ? .2 : 0; P.brow = .06; P.smile = t > 1.6 ? .4 : -.1; },
  // Handy
  rummage: (P, t, k, a) => { h(P, 'L', 't', [.9, .2, .4], [-.4, 0, 1], [0, -1, 0], .2); h(P, 'R', 'b', [1.5 + .2 * sin(t * 9), -.35 + .15 * sin(t * 13), .7], [0, -.9, .4], [-1, 0, 0], .3); P.side = -.3; P.roll = .2; P.lean = .4; P.see = from(a, -4, -1, 3); P.frown = .5; P.brow = .1; P.open = .3; P.fast = 18; },
  smother: (P, t, k, a, o) => { palms(P, .3); const j = sin(t * 26) * (t < 1 ? .5 : .1), p = o.at.clone(); p.x += j; p.z -= j * .6; touch(P, a, 'R', p, bump(t, .12, 1.7, .22), { lift: .3, curl: .12 }); P.see = o.at; P.brow = .16; P.open = t < 1 ? .5 : .1; P.smile = t > 1.2 ? .4 : -.6; P.fast = 26; },
  dismiss: (P, t) => { palms(P, .3); const w = bump(t, .5, 1.5); h(P, 'R', 't', [1 + .35 * sin(t * 8) * w, .2 + .5 * w, .4], [.1, .3 * w, 1], [0, -1, 0], .1); P.gaze = .1; P.hy = .55; P.lid = .4; P.smile = -.3; },
  selfie: (P, t, k, a, o) => { h(P, 'L', 't', [.9, .2, .3], [-.3, 0, 1], [0, -1, 0], .15); if (t > 1.2 && t < 2.2) h(P, 'L', 'k', [.95 + .08 * sin(t * 12), .75, .7], [-.5, .8, 0], [-1, 0, 0], .3, .2, .2, [1, -.3, .1]); else if (t >= 2.2 && t < 3) h(P, 'L', 'b', [.12, 1.75, 1.1], [-.35, .9, -.1], [0, 0, -1], .75, .55, .4); P.see = at(o); P.hy = .16 * sin(t * 2.2); P.hz = .12; P.smile = .9; P.brow = .08; P.lean = -.08; },
  grab: (P, t, k, a, o) => { palms(P, .3); touch(P, a, 'R', o.at, bump(t, 0, 1.1, .12), { lift: .3, curl: .35 }); P.see = t < 1 ? o.at : null; P.fast = 32; P.brow = t < .8 ? .16 : .04; P.open = t < .7 ? .4 : 0; P.smile = t > .9 ? .8 : 0; P.hz = t > .9 ? .1 : 0; },
  nosy: (P, t, k, a, o) => { const p = at(o), m = toward(a, p), w = bump(t, .1, 1.9, .5); palms(P, .35); P.side = m * .32 * w; P.roll = -m * .22 * w; P.twist = m * .35 * w; P.lean = .1 + .22 * w; P.see = p; P.brow = .1; P.smile = t > 1.9 ? .5 : .1; },
  shield: (P, t, k, a, o) => { palms(P, .3); if (t > 1.1) { P.see = at(o); P.frown = .9; P.smile = -.6; P.lid = .35; P.twist = -toward(a, at(o)) * .3; } },
  // Körper
  yawn: (P, t) => { const w = bump(t, .15, 1.7, .5); palms(P, .3); mouth(P, 'L', 1.55); h(P, 'R', 'b', [1.35, 1.2 + 2.1 * w, .5], [.1, 1, .1], [-1, 0, 0], .9 * w + .1); P.open = .95 * w; P.lid = .3 + .7 * w; P.hx -= .22 * w; P.lean = -.12 * w; P.gaze = 1 - w; P.brow = .1 * w; P.smile = -.1; P.fast = 9; },
  watch: (P, t, k, a) => { h(P, 'L', 'b', [.05, 1.62, 1.35], [-1, .1, .1], [0, -.85, .5], .5, .5, .3, [1, -.4, .1]); h(P, 'R', 'b', [-.4, 1.55, 1.42], [-.8, .1, .3], [0, -.4, -.9], .45, .2, .3); P.see = wrist(a, 'L'); P.lean = .06; P.brow = t > .9 ? .16 : 0; P.open = t > .9 && t < 1.5 ? .35 : 0; if (t > 1.5) { P.see = null; P.hy = sin(t * 9) * .14; P.smile = -.5; } P.fast = 15; },
  sneeze: (P, t) => { palms(P, .3); if (t < .6) { P.hx -= .32 * soft(t / .5); P.lid = .6; P.open = .5; P.frown = .4; P.gaze = 0; P.lean = -.1; mouth(P, 'R', 1.9); } else if (t < 1.1) { mouth(P, 'R'); P.hx += .5; P.lean = .42; P.lid = 1; P.fast = 34; P.gaze = 0; } else { mouth(P, 'R', 1.6); P.hx += .06 * sin(t * 12); P.smile = -.2; P.lid = .3; } },
  handnod: (P, t) => { palms(P, .3); h(P, 'R', 't', [.95, .2 + .75 * bump(t, .05, .9), .5], [-.1, .8, .5], [0, -.2, 1], .1); P.hx += .14 * max(0, sin(t * 8)) * exp(-t * .6); P.smile = .4; },
  loosen: (P, t) => { if (t < 1.1) { h(P, 'B', 'b', [1.3, .55 + .28 * sin(t * 8), .25 - .25 * sin(t * 8 + 1)], [-.3, -.8, .5], [-1, 0, 0], .35); P.roll = .08 * sin(t * 8); P.hz = .14 * sin(t * 6); P.lid = .6; } else { palms(P, .3); h(P, 'R', 'b', [.16 + .16 * sin(t * 9), 1.98, .98], [-.55, .7, -.2], [0, 0, -1], .7, .35, .4, [.9, -.6, .1]); P.hx -= .2; P.hy = .16 * sin(t * 9); P.lid = .5; P.open = t > 2 ? .2 : 0; } },
  listen: (P, t, k, a, o) => { palms(P, .3); P.see = at(o); P.brow = .07; P.gaze = 1; P.lean = .06; },
  hold: (P, t, k, a, o) => { palms(P, .3); touch(P, a, o.hand ?? 'R', o.at, bump(t, .45, 1.8, .2), { lift: .26, curl: .06 }); P.see = o.at; P.brow = t < .8 ? .12 : 0; P.fast = 22; P.smile = -.2; },
  flinch: (P, t, k, a, o) => { h(P, 'B', 't', [1.1, .2 + .25 * bump(t, .05, .4, .12), .2], [-.2, 0, 1], [0, -1, 0], .4); P.lean = t < .5 ? -.2 : .02; P.lid = t > .05 && t < .25 ? 1 : 0; P.brow = .14; P.open = t < .6 ? .3 : 0; P.see = at(o); P.fast = 26; },
  drum: (P, t) => { palms(P, .32); const b = [.3, .5, .7, 1.4, 1.6, 1.8].reduce((n, x) => max(n, 1 - abs(t - x) / .1), 0); P.R.at = [.9, .2 + .34 * (1 - clamp(b)) * (t < 2 ? 1 : 0), .4]; P.R.curl = .35; P.lid = .35; P.smile = -.4; P.lean = .12; P.fast = 34; },
  // Karten, Glas, Geld
  billtap: (P, t) => { palms(P, .3); const y = abs(sin(max(0, t - .35) * 8.5)); h(P, 'R', 't', [.6, .75 + .34 * y, .8], [-.45, -.15, .9], [-.9, 0, -.4], .65, .55, .55); P.see = null; P.gaze = .9; P.lid = .35; P.smile = .25; P.fast = 26; },
  overreach: (P, t, k, a, o) => { palms(P, .3); const s = toward(a, o.at) > 0 ? 'L' : 'R', w = bump(t, .1, 1.05, .45), p = o.at.clone().lerp(from(a, toward(a, o.at) * 1.4, 4, 2.4), .45); touch(P, a, s, p, w, { lift: .4, curl: .3 }); P.see = t < 1.1 ? o.at : null; P.smile = t > 1.1 ? .95 : 0; P.brow = t > 1 ? .12 : 0; P.hz = t > 1.1 ? .14 : 0; P.fast = 14; },
  fidget: (P, t) => { h(P, 'B', 'b', [1.12, .4, .5], [-.05, -.1, 1], [0, -1, 0], .7); P.hop = t < .8 ? -.16 * soft(t / .3) : -.16 * (1 - soft((t - .8) / .7)); P.side = t > 1.4 ? sin(t * 9) * .1 : 0; P.gaze = .4; P.hx += .1; P.smile = -.1; },
  emptyglass: (P, t, k, a, o) => {
    palms(P, .3); if (t < .5 || t > 2.6) { touch(P, a, 'L', o.at, t < .5 ? soft(t / .35) : 1 - soft((t - 2.95) / .3), grasp); P.see = o.at; } else { const s = t < 1.35 ? sin(t * 30) * .13 : 0; h(P, 'L', 'b', [.75 + s, 2.05 + abs(s), 1.4], [-.35, .15, .9], [-1, 0, -.1], .5, .45, .4); P.see = wrist(a, 'L'); P.fast = t < 1.4 ? 34 : 12; } P.smile = t > 1.3 ? -.8 : .1; P.brow = t > 1.3 ? -.02 : .06; P.lid = t > 2 ? .5 : 0; },
  headshake: (P, t) => { palms(P, .3); P.hy = .24 * sin(t * 6.5) * (1 - soft((t - 1.2) / .4)); P.lid = .55; P.smile = -.6; P.hx += .1; P.gaze = .5; },
  cards: (P, t, k, a) => { const s = t > 1.55 && t < 1.75; h(P, 'R', 'b', [.42, 1.2, 1.6], [-.15, .9, .35], [-.3, .15, -.95], .55, .35, .3); h(P, 'L', 'b', [s ? .05 : .5, 1.2, 1.65], [-.4, .7, .5], [-.7, 0, -.7], .4, .2, .2); P.see = wrist(a, 'R'); P.smile = t > 1.7 ? .5 : 0; P.brow = .05; P.fast = s ? 34 : 14; },
  sleeves: (P, t, k, a) => {
    if (t < 3) { const L = t < 1.5, u = soft(((t % 1.5) - .25) / 1), A = L ? 'L' : 'R', B = L ? 'R' : 'L'; h(P, A, 'b', [.75, 1.45, 1.35], [-.25, .25, 1], [-.9, .3, 0], .5); h(P, B, 'b', [-.62 - .3 * u, 1.5 - .3 * u, 1.3 - .75 * u], [-.8, .1, .5], [0, -.5, -.8], .55, .4, .4); P.see = wrist(a, A); P.frown = .4; P.lean = .06; P.fast = 8; } else { palms(P, .35, 1.2); P.hy = sin((t - 3) * 3) * .35; P.gaze = .3; P.brow = .14; P.smile = -.1; } },
  onefinger: (P, t) => { palms(P, .3); const w = bump(t, .15, .85, .2); h(P, 'R', 'k', [.2, -.42 + .14 * soft((t - .4) / .2), 1.95 - .5 * w], [-.12, .95, -.25], [-.4, 0, -.9], .95, .02, .8, [.9, -.6, .3]); P.hx -= .06 * w; P.lid = .3; P.brow = .04; P.fast = 16; },
  stub: (P, t, k, a) => { palms(P, .3); if (t < .5) { P.hop = .1 * sin(t / .5 * PI); P.lid = .9; P.frown = 1; P.open = .3; P.smile = -1; P.hx -= .08; P.fast = 26; } else { P.see = from(a, 1.5, 0, 4); P.lean = .3; P.side = .2; P.frown = .3; P.smile = -.3; } },
  stifle: (P, t) => { palms(P, .3); const w = 1 - soft((t - 1.9) / .3), j = sin(t * 24) * .035 * w; if (w > .3) mouth(P, 'R', 1.48); P.lean = .16 + j; P.hx += .22 * w + j; P.lid = .75 * w; P.smile = w > .3 ? 1 : -.35; P.brow = .06; P.gaze = .4; P.fast = w > .3 ? 24 : 12; },
  penflick: (P, t, k, a, o) => { palms(P, .3); const c = at(o); P.see = c; if (t > .95) touch(P, a, 'R', c, t < 1.9 ? 1 : 1 - soft((t - 1.9) / .3), { lift: .22, curl: t > 1.25 ? .75 : .1 }); else h(P, 'R', 't', [.95, .28, .35 + .3 * bump(t, .1, .3, .12)], [-.2, 0, 1], [0, -1, 0], .3, .05); P.fast = 28; P.smile = t > 1.3 ? .7 : 0; P.brow = t > 1.3 ? .08 : 0; P.lid = .2; },
  neck: (P, t) => { palms(P, .3); P.hz = .42 * bump(t, .1, .55, .22) - .42 * bump(t, .95, 1.4, .22); P.lid = .75; P.gaze = .2; P.roll = -P.hz * .12; P.smile = t > 1.7 ? .5 : -.2; P.fast = 18; },
};
Object.assign(G, NEW);
for (const n of ['espresso', 'napkin', 'penclick', 'pocket', 'cards', 'sleeves', 'watch', 'emptyglass', 'catch', 'swat', 'rummage', 'smother', 'grab', 'billtap', 'penflick', 'blowdust', 'loosen', 'yawn', 'sneeze']) HANDS.add(n);
export const QUIRKS = Object.keys(NEW);
