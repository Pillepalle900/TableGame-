// Geräusche entstehen live in der Web Audio API; nur die zwei Musikstücke bei Zahlungen sind Dateien.
const mem = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* privater Modus */ } } };
let ctx, out, wet, buf, muted = mem.get('mute') === '1', vol = Math.min(1, Math.max(0, +(mem.get('vol') ?? .7) || 0));
const last = {};
const level = () => (muted ? 0 : vol ** 1.5);
const apply = () => out?.gain.setTargetAtTime(level(), ctx.currentTime, .03);
export const isMuted = () => muted || vol === 0, volume = () => vol;
export function setMuted(m) { muted = m; if (!m && vol === 0) setVolume(.5); mem.set('mute', m ? '1' : '0'); apply(); }
export function setVolume(v) { vol = v; mem.set('vol', v); if (muted && v > 0) { muted = false; mem.set('mute', '0'); } apply(); }

// Signalweg: Klang -> Summe (+ Hall) -> Kompressor -> Lautstärke. Getrennt aufrufbar, damit sich Klänge offline prüfen lassen.
export function connect(c) {
  ctx = c; out = ctx.createGain(); out.gain.value = level(); out.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(out);
  const n = ctx.sampleRate; buf = ctx.createBuffer(1, n * 2, n); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = ctx.createBuffer(2, n * 1.6, n); for (let k = 0; k < 2; k++) { const x = ir.getChannelData(k); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3.2; }
  const hall = ctx.createConvolver(); hall.buffer = ir; hall.connect(comp);
  const send = ctx.createGain(); send.gain.value = .32; send.connect(hall);
  const bus = ctx.createGain(); bus.connect(comp); bus.connect(send); wet = bus;
}
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    connect(new AC()); ambience(); loadClips();
    document.addEventListener('visibilitychange', () => { if (document.hidden) ctx.suspend(); else ctx.resume(); });
  }
  if (ctx.state !== 'running') ctx.resume();
}
// Leise Brandung vom Strand vor dem Fenster
function ambience() {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), amt = ctx.createGain();
  s.buffer = buf; s.loop = true; f.type = 'lowpass'; f.frequency.value = 480; g.gain.value = .022; lfo.frequency.value = .11; amt.gain.value = .013;
  lfo.connect(amt).connect(g.gain); s.connect(f).connect(g).connect(out); s.start(); lfo.start();
}

// ---------- Musik bei Zahlungen ----------
export const CLIPS = { payPlayer: 'geld-zu-anderem-spieler', payBank: 'geldabzug' };
const clips = {}; let song = null;
const loadClips = () => Object.entries(CLIPS).forEach(([k, f]) => fetch(new URL(`../sounds/${f}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(b => { clips[k] = b; }).catch(e => console.warn('Musik fehlt:', e)));
// Läuft im Hintergrund weiter, während das Spiel weitergeht. Ein neues Stück blendet das alte aus.
export function music(name) {
  if (!clips[name] || ctx.state !== 'running' || isMuted()) return;
  if (song?.name === name && ctx.currentTime - song.at < 6) return; // mehrere Zahlungen auf einmal: nicht stottern
  stopMusic(.4); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = clips[name]; g.gain.value = .6; s.connect(g).connect(out); s.start();
  const me = song = { name, at: ctx.currentTime, s, g }; s.onended = () => { if (song === me) song = null; };
}
export function stopMusic(fade = 1.2) { if (!song) return; const { s, g } = song, t = ctx.currentTime; song = null; g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); s.stop(t + fade + .05); }
export const playing = () => song?.name ?? null;

// ---------- Bausteine ----------
function tone(f0, f1, dur, v, type = 'sine', at = 0, attack = .008) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(wet); o.start(t); o.stop(t + dur + .02);
}
function noise(f0, dur, v, q = 1, at = 0, f1 = f0, type = 'bandpass', attack = .003) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = type; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q;
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f).connect(g).connect(wet); s.start(t, Math.random() * .6, dur + .05);
}
const N = n => 440 * 2 ** ((n - 69) / 12); // MIDI-Note in Hertz
const bell = (n, at = 0, v = .16, dur = 1.1) => { tone(N(n), N(n), dur, v, 'sine', at); tone(N(n) * 2.76, N(n) * 2.76, dur * .4, v * .3, 'sine', at); };
const pluck = (n, at = 0, v = .16, dur = .32) => { tone(N(n), N(n), dur, v, 'triangle', at); tone(N(n) * 2, N(n) * 2, dur * .5, v * .35, 'sine', at); };
const pad = (ns, dur, v, at = 0) => ns.forEach((n, i) => { tone(N(n), N(n), dur, v, 'triangle', at + i * .12, dur * .3); tone(N(n) * 1.004, N(n) * 1.004, dur, v * .6, 'sine', at + i * .12, dur * .35); });
const seq = (ns, step, fn, at = 0) => ns.forEach((n, i) => n && fn(n, at + i * step));
const coins = (n, at = 0, v = .12) => { for (let i = 0; i < n; i++) { const f = 2400 + Math.random() * 1800, t = at + i * .055 + Math.random() * .02; tone(f, f, .13, v, 'triangle', t); tone(f * 1.51, f * 1.51, .1, v * .5, 'sine', t); } };
const paper = (at = 0, v = .3) => { noise(2200, .16, v, .7, at, 4800); noise(5200, .06, v * .6, 1, at + .1); };
const clinks = (n, at, v) => { for (let i = 0; i < n; i++) { const f = 2100 + Math.random() * 2300, t = at + i * .13 + Math.random() * .09; tone(f, f, .22, v, 'sine', t, .002); tone(f * 2.7, f * 2.7, .1, v * .4, 'sine', t, .002); } };
const wood = (at = 0, v = .3, f = 200) => { tone(f, f * .6, .09, v, 'triangle', at); noise(f * 5, .04, v * .9, 2, at); };

export const FX = {
  // Oberfläche
  click: () => { tone(880, 640, .06, .26, 'triangle'); noise(3200, .02, .2, 2); },
  hover: () => tone(1250, 1350, .035, .025),
  open: () => { noise(500, .2, .16, .8, 0, 2200); pluck(76, .05, .07); },
  close: () => { noise(2200, .16, .13, .8, 0, 500); pluck(69, .02, .06); },
  select: () => { pluck(72, 0, .11, .16); pluck(79, .06, .11, .22); },
  token: () => { wood(0, .3, 260); bell(84, .04, .07, .6); },
  error: () => { tone(230, 210, .13, .2, 'square'); tone(190, 170, .18, .2, 'square', .14); },
  toast: () => { pluck(81, 0, .09); pluck(86, .08, .09); },
  join: () => seq([67, 72, 76], .09, (n, t) => pluck(n, t, .15)),
  leave: () => seq([76, 72, 67], .1, (n, t) => pluck(n, t, .13)),
  start: () => { seq([60, 64, 67, 72], .1, (n, t) => pluck(n, t, .17, .5)); bell(84, .42, .1); },
  view: () => noise(300, .5, .22, .8, 0, 1500, 'bandpass', .18),
  note: () => { bell(79, 0, .09, .6); noise(1600, .08, .1, 1); },
  // Würfel und Ziehen
  shake: () => { for (let i = 0; i < 7; i++) wood(i * .055 + Math.random() * .02, .12 + Math.random() * .12, 380 + Math.random() * 260); },
  dice: v => { noise(1900 + Math.random() * 900, .05, .7 * v + .02, 3); tone(420 + Math.random() * 160, 180, .05, .3 * v + .02, 'triangle'); },
  zoom: () => { noise(400, .5, .25, 1, 0, 3000, 'bandpass', .3); tone(200, 620, .5, .07, 'sine', 0, .3); },
  result: v => { bell(64 + v, 0, .15); bell(71 + v, .07, .1); },
  double: () => seq([72, 76, 79, 84], .07, (n, t) => pluck(n, t, .16)),
  step: v => { wood(0, .22, 300 + v * 14); pluck(60 + [0, 2, 4, 7, 9][v % 5] + 12 * Math.floor(v / 5), 0, .06, .14); },
  // Ankunft je nach Feldart
  street: () => { bell(76, 0, .1, .7); bell(72, .16, .1, .9); },
  owned: () => { wood(0, .3, 170); wood(.13, .3, 150); },
  station: () => { for (const f of [311, 370, 466]) { tone(f, f, .22, .06, 'sawtooth', 0, .03); tone(f, f * .98, .5, .06, 'sawtooth', .28, .03); } for (let i = 0; i < 5; i++) noise(320, .09, .3, 1, .75 + i * .14); },
  power: () => { for (let i = 0; i < 5; i++) noise(3200 + Math.random() * 3000, .04 + Math.random() * .05, .3, 4, i * .08); tone(100, 100, .6, .12, 'sawtooth'); tone(200, 1200, .4, .06, 'square', .1); },
  water: () => { for (let i = 0; i < 6; i++) { const f = 500 + Math.random() * 700; tone(f, f * 2.1, .09, .14, 'sine', i * .1 + Math.random() * .04); } noise(900, .6, .1, .6); },
  tax: () => { for (let i = 0; i < 4; i++) noise(2600, .035, .28, 3, i * .07); tone(330, 247, .4, .14, 'triangle', .3); },
  parking: () => { noise(700, .9, .1, .5, 0, 1300, 'bandpass', .35); for (const t of [.1, .22, .5]) tone(2500, 3300, .08, .06, 'sine', t); },
  visit: () => { for (let i = 0; i < 4; i++) { const f = 1100 + i * 90; tone(f, f * .97, .16, .1, 'triangle', i * .09); tone(f * 2.4, f * 2.4, .1, .05, 'sine', i * .09); } },
  gotojail: () => { for (let i = 0; i < 3; i++) { tone(620, 880, .16, .1, 'square', i * .32, .03); tone(880, 620, .16, .1, 'square', i * .32 + .16, .03); } },
  mystery: () => { seq([64, 65, 70], .11, (n, t) => pluck(n, t, .12, .5)); noise(4000, .5, .04, 1, .1); },
  go: () => { seq([67, 71, 74, 79], .08, (n, t) => pluck(n, t, .16)); coins(5, .3); },
  // Karten und Geld
  card: () => paper(),
  reveal: () => { noise(1200, .25, .2, .8, 0, 5000); bell(81, .16, .12); },
  good: () => seq([72, 76, 81], .08, (n, t) => pluck(n, t, .14)),
  bad: () => seq([65, 63, 58], .13, (n, t) => tone(N(n), N(n) * .98, .22, .13, 'triangle', t)),
  bill: () => { for (let i = 0; i < 6; i++) noise(2600 + i * 200, .06, .2, .9, i * .07); },
  gather: () => { for (let i = 0; i < 12; i++) noise(2400 + Math.random() * 1800, .06, .17, .9, i * .06); },
  cash: () => { noise(5200, .05, .3, 2); tone(1320, 1320, .16, .16, 'triangle', .04); tone(1980, 1980, .4, .16, 'triangle', .12); },
  pay: () => { tone(520, 300, .2, .17, 'triangle'); noise(3000, .08, .18, 1, .03); },
  jackpot: () => { seq([72, 76, 79, 84, 79, 84, 88], .08, (n, t) => pluck(n, t, .16)); coins(18, .25); },
  // Besitz
  buy: () => { wood(0, .55, 130); noise(5200, .06, .3, 2, .22); bell(88, .24, .16, .8); bell(93, .32, .13, .9); },
  build: () => { for (let i = 0; i < 3; i++) { noise(900, .07, .45, 2, i * .14); tone(220, 120, .08, .22, 'square', i * .14); } },
  thud: () => { tone(120, 46, .22, .5); noise(260, .16, .4, .8); },
  hotel: () => { tone(100, 38, .35, .55); seq([60, 67, 72, 76], .07, (n, t) => pluck(n, t, .15, .5), .15); },
  sell: () => { for (let i = 0; i < 7; i++) noise(500 + Math.random() * 900, .09, .3, 1.4, i * .05); tone(180, 60, .4, .2, 'triangle'); },
  mortgage: () => { paper(); tone(294, 220, .3, .14, 'triangle', .22); wood(.24, .4, 120); },
  redeem: () => { paper(); pluck(67, .22, .14); pluck(74, .3, .14, .5); },
  offer: () => { paper(0, .2); seq([69, 74, 73], .12, (n, t) => pluck(n, t, .13), .1); },
  deal: () => { noise(700, .07, .5, 1); noise(760, .07, .4, 1, .11); seq([64, 69, 73, 76], .08, (n, t) => pluck(n, t, .16, .5), .2); },
  reject: () => { tone(220, 196, .16, .2, 'triangle'); tone(175, 147, .32, .2, 'triangle', .17); },
  bid: () => { wood(0, .3, 320); pluck(76, .05, .14); pluck(81, .12, .12); },
  gavel: () => { for (const t of [0, .28, .56]) { wood(t, .6, 150); noise(1800, .05, .4, 2, t); } },
  cancel: () => { noise(3000, .2, .2, .8, 0, 900); },
  // Spielverlauf
  turn: () => { bell(74, 0, .1, .7); bell(81, .1, .12, .9); },
  luck: () => { for (let i = 0; i < 9; i++) bell(76 + [0, 3, 7, 10, 12][i % 5] + (i > 4 ? 5 : 0), i * .06, .07, .5); },
  jail: () => { tone(300, 80, .5, .25, 'sawtooth'); noise(700, .3, .4, 1, .12); },
  bars: () => { tone(190, 170, .5, .3, 'square'); for (const f of [523, 811, 1370]) tone(f, f * .99, .8, .1, 'triangle'); noise(1400, .2, .5, 1); },
  free: () => { for (let i = 0; i < 4; i++) noise(2100, .03, .3, 5, i * .06); seq([67, 72, 79], .09, (n, t) => pluck(n, t, .15), .28); },
  flip: () => { noise(900, .5, .25, 1, 0, 2600, 'bandpass', .2); wood(.52, .3, 190); },
  bankrupt: () => { seq([64, 60, 57, 52], .2, (n, t) => tone(N(n), N(n) * .97, .3, .18, 'sawtooth', t)); tone(90, 34, .8, .5, 'sine', .8); },
  win: () => { seq([60, 60, 60, 65, 0, 69, 0, 72], .13, (n, t) => { pluck(n, t, .18, .5); pluck(n + 12, t, .1, .5); }); pad([65, 69, 72, 77], 2.4, .08, 1.05); coins(10, 1.1, .08); },
  // Börse und Handy
  phoneUp: () => { noise(1500, .12, .1, .9, 0, 3200); tone(620, 760, .05, .05, 'sine', .08); },
  phoneDown: () => { wood(0, .2, 210); noise(1300, .03, .12, 2, .01); },
  ping: () => { bell(88, 0, .055, .7); bell(93, .11, .045, .8); for (const t of [0, .16]) tone(148, 146, .11, .07, 'triangle', t, .02); },
  flash: () => { seq([81, 86, 81, 86], .15, (n, t) => { bell(n, t, .12, .5); tone(N(n - 12), N(n - 12), .12, .07, 'square', t); }); for (const t of [0, .3, .6]) tone(148, 144, .2, .12, 'triangle', t, .02); },
  bought: () => { pluck(72, 0, .1, .2); pluck(79, .07, .1, .3); noise(5200, .04, .12, 2, .07); },
  sold: () => { pluck(79, 0, .1, .2); pluck(74, .07, .1, .3); coins(3, .1, .07); },
  dividend: () => { seq([76, 79, 83, 88], .07, (n, t) => bell(n, t, .07, .7)); coins(5, .22, .06); },
  dm: () => { tone(N(83), N(83), .16, .04, 'sine', 0, .02); tone(N(90), N(90), .3, .035, 'sine', .09, .02); for (const t of [0, .13]) tone(132, 130, .08, .06, 'triangle', t, .02); },
  keys: () => { for (let i = 0; i < 9; i++) { const t = i * .15 + Math.random() * .08; noise(2300 + Math.random() * 900, .018, .07, 4, t); } },
  // Fahrstuhl, Schritte und Stühle
  lift: () => { bell(76, 0, .12, 1.3); bell(83, .22, .11, 1.8); },
  ding: () => { bell(88, 0, .2, 2); tone(N(88) * 4.1, N(88) * 4.1, .12, .05, 'sine'); },
  doors: () => { noise(210, 1.15, .28, .8, 0, 330, 'bandpass', .2); noise(1500, 1.1, .035, .7, 0, 1100, 'bandpass', .25); tone(64, 58, 1.1, .1, 'triangle', 0, .2); wood(1.12, .22, 120); },
  foot: v => { noise(420 + Math.random() * 160, .055, .17 * v, 1.2); tone(118, 74, .06, .13 * v, 'triangle'); noise(2600, .02, .05 * v, 2, .012); },
  chair: v => { noise(330, .42, .16 * v, 1.3, 0, 520, 'bandpass', .06); for (let i = 0; i < 3; i++) tone(410 + i * 60 + Math.random() * 40, 380 + i * 70, .07, .022 * v, 'sawtooth', .1 + i * .09, .02); },
  tableslam: () => { tone(105, 44, .24, .55); noise(300, .14, .5, .8); noise(1800, .05, .22, 1); clinks(4, .06, .05); },
  // Stromausfall und Erdstoß
  poweroff: () => { tone(190, 32, .9, .26, 'sawtooth'); tone(120, 30, 1.1, .3, 'sine'); noise(1400, .05, .5, 2); noise(500, .7, .12, .7, 0, 90); },
  clack: () => { noise(1700, .035, .8, 2); tone(170, 88, .07, .5, 'square'); noise(900, .05, .6, 2, .09); tone(120, 70, .09, .4, 'triangle', .09); tone(50, 100, .8, .1, 'sawtooth', .16, .3); },
  quake: () => { tone(34, 42, 2.5, .55, 'sine', 0, .4); tone(52, 38, 2.3, .3, 'triangle', .1, .5); noise(95, 2.6, .8, .7, 0, 130, 'lowpass', .5); clinks(16, .3, .07); for (let i = 0; i < 9; i++) wood(.35 + i * .2 + Math.random() * .1, .16, 180 + Math.random() * 160); },
  // Himmel über der Stadt
  jet: () => { noise(500, 1.7, .5, .7, 0, 2600, 'bandpass', 1); noise(2400, 1.5, .4, .6, 1.5, 260, 'bandpass', .05); tone(700, 1500, 1.4, .05, 'sawtooth', 0, .9); tone(1500, 380, 1.3, .06, 'sawtooth', 1.4, .05); },
  boom: () => { for (const t of [0, .13]) { tone(78, 24, .7, .7, 'sine', t); noise(170, .35, .9, .7, t, 70, 'lowpass'); } noise(120, 2.4, .5, .7, .2, 55, 'lowpass', .1); clinks(6, .16, .05); },
  launch: () => { noise(700, .9, .13, .8, 0, 1900, 'bandpass', .1); tone(180, 420, .8, .03, 'sawtooth', 0, .1); },
  burst: () => { tone(90, 34, .5, .22, 'sine'); noise(260, .5, .26, .7, 0, 90, 'lowpass'); },
  // Randszenen am Tisch: alle leise, sie sollen nie stören
  ice: () => { clinks(3, 0, .045); noise(3800, .03, .08, 3, .05); },
  squeak: () => { for (const [t, a, b] of [[0, 260, 420], [.22, 380, 250], [.5, 240, 510]]) { tone(a, b, .19, .035, 'sawtooth', t, .05); noise(a * 3, .17, .05, 5, t, b * 3); } },
  penclick: () => { for (let i = 0; i < 9; i++) noise(i % 2 ? 3300 : 2500, .014, .16, 5, i * .15); },
  fly: () => { for (let i = 0; i < 9; i++) { const f = 205 + Math.random() * 45; tone(f, f * (.9 + Math.random() * .25), .17, .012 + .012 * Math.sin(i / 9 * Math.PI), 'sawtooth', i * .13, .04); } },
  swat: () => { noise(1500, .035, .4, 1.4); noise(900, .06, .22, 1, .004); },
  sip: () => { noise(900, .3, .06, 3, 0, 2400, 'bandpass', .12); },
  puff: () => { noise(700, .55, .11, .7, 0, 1100, 'bandpass', .12); },
  setdown: () => { wood(0, .12, 520); tone(2900, 2900, .1, .02, 'sine'); },
  cloth: () => { for (const t of [0, .5, 1.1]) noise(1300, .22, .045, .7, t, 2300, 'bandpass', .07); },
  scrape: () => { noise(760, .3, .09, 3, 0, 1050, 'bandpass', .05); tone(1650, 1610, .2, .02, 'sine', .05); },
  rummage: () => { for (let i = 0; i < 6; i++) noise(500 + Math.random() * 900, .07, .1, 1.2, i * .19 + Math.random() * .06); wood(.8, .14, 160); },
  buzz: () => { for (const t of [0, 1.02, 2.04]) { tone(152, 150, .84, .075, 'triangle', t, .03); tone(76, 75, .84, .05, 'square', t, .03); } },
  blast: () => { for (const [n, t] of [[45, 0], [57, .12], [60, .24], [64, .36]]) { tone(N(n), N(n), .1, .09, 'sawtooth', t); tone(N(n) * 1.01, N(n) * 1.01, .1, .06, 'square', t); } for (const t of [0, .24]) tone(130, 45, .12, .3, 'sine', t); },
  zap: () => { for (const t of [0, .12, .2, .38]) { noise(5200, .03, .09, 4, t); tone(100, 100, .05, .06, 'square', t); } },
  yawn: () => { noise(420, 1.2, .035, 1.4, 0, 260, 'bandpass', .5); tone(190, 118, 1.1, .018, 'triangle', .1, .4); },
  sneeze: () => { noise(1100, .3, .025, .8, 0, 1900, 'bandpass', .25); noise(2600, .13, .3, .8, .5, 900); tone(320, 140, .12, .09, 'triangle', .5); },
  siren: () => { for (let i = 0; i < 3; i++) { tone(430, 610, .36, .011, 'triangle', i * .74, .12); tone(610, 430, .36, .011, 'triangle', i * .74 + .37, .12); } },
  draft: () => { noise(330, 1.5, .07, .6, 0, 620, 'bandpass', .5); },
  floors: () => { for (let i = 0; i < 13; i++) noise(2100, .012, .035, 6, i * .19); tone(58, 66, 2.5, .03, 'triangle', 0, .5); },
  drum: () => { for (const b of [.3, 1.4]) for (let i = 0; i < 3; i++) wood(b + i * .2, .15 + (i === 2 ? .06 : 0), 250 - i * 18); },
  tap: () => { for (let i = 0; i < 4; i++) wood(.72 + i * .37, .11, 430); },
  gas: () => { noise(3000, .5, .07, .8, 0, 1500, 'bandpass', .06); noise(1800, .4, .05, .8, .85, 3200, 'bandpass', .05); wood(1.4, .1, 140); },
  icedry: () => { for (let i = 0; i < 6; i++) { const t = i * .115; noise(2300 + (i % 2) * 700, .025, .2, 4, t); tone(1500 + (i % 2) * 380, 1400, .035, .05, 'triangle', t); } },
  fan: () => { for (let i = 0; i < 6; i++) noise(2400 + i * 260, .035, .09, 1.6, i * .055); noise(3400, .03, .34, 2, 1.0); },
  stub: () => { wood(0, .26, 105); tone(64, 48, .18, .16, 'sine'); clinks(2, .05, .025); },
  shaft: () => { tone(52, 61, 2.1, .06, 'triangle', 0, .7); tone(104, 122, 2, .02, 'sawtooth', 0, .8); noise(260, 2, .03, 1, 0, 340, 'bandpass', .7); noise(1700, .05, .05, 3, 1.95); },
  stifle: () => { for (let i = 0; i < 6; i++) noise(950 + Math.random() * 300, .06, .05, 1.6, .15 + i * .2); },
  roll: () => { for (let i = 0; i < 9; i++) wood(i * .075, .045, 620); },
  neck: () => { for (const t of [.3, .37, 1.12]) noise(1500 + Math.random() * 900, .013, .3, 3, t); },
  // Randszenen draußen: von weit unten, durch Glas gedämpft
  bass: () => { tone(41, 47, 1.9, .2, 'sine', 0, .35); for (let i = 0; i < 4; i++) tone(58, 40, .2, .15, 'sine', .15 + i * .46); noise(110, 1.9, .16, .8, 0, 190, 'lowpass', .5); },
  tram: () => { for (let i = 0; i < 5; i++) for (const d of [0, .11]) noise(430, .06, .09 * Math.sin((i + 1) / 6 * Math.PI), 1.6, i * .46 + d); noise(230, 2.5, .04, .8, 0, 300, 'bandpass', .8); },
  rain: () => { noise(560, 1.4, .06, .6, 0, 900, 'bandpass', .3); for (let i = 0; i < 9; i++) noise(2600 + Math.random() * 2200, .012, .07, 4, .15 + Math.random() * .9); },
  flap: () => { noise(700, .2, .05, .8, 0, 1500, 'bandpass', .06); },
  // Globale Ereignisse
  city: () => { tone(60, 150, 1.2, .22, 'triangle', 0, .5); noise(240, 1.2, .22, .7, 0, 1400, 'bandpass', .6); },
  shabbat: () => { pad([50, 57, 62, 65], 4.5, .075); pad([48, 55, 60, 64], 3.6, .06, 2.4); seq([74, 77, 81, 79, 77, 74], .5, (n, t) => bell(n, t, .07, 1.6), .5); },
  match: () => { noise(3000, .35, .3, .8, 0, 900); noise(6000, .06, .3, 1); },
  shalom: () => { bell(74, 0, .1, 1.2); bell(77, .18, .1, 1.2); bell(81, .36, .09, 1.6); },
  shabbatend: () => { noise(1800, .4, .16, .8, 0, 400); seq([81, 77, 74, 69], .14, (n, t) => bell(n, t, .08, .8), .1); },
  // Eigene kleine Festmelodie in der Freygisch-Tonleiter, mit Oom-pah-Begleitung
  mazel: () => { seq([62, 66, 67, 69, 67, 66, 70, 69, 67, 66, 63, 66, 62, 0, 74, 74], .15, (n, t) => { tone(N(n), N(n) * 1.004, .19, .12, 'sawtooth', t, .02); pluck(n + 12, t, .08, .2); }); for (let i = 0; i < 8; i++) { tone(N(i % 2 ? 45 : 38), N(i % 2 ? 45 : 38), .14, .24, 'triangle', i * .3); noise(5000, .04, .13, 1, i * .3 + .15); } },
  confetti: () => { tone(500, 90, .12, .3, 'square'); noise(1500, .22, .5, .6); for (let i = 0; i < 12; i++) noise(4500 + Math.random() * 3000, .03, .1, 3, .15 + i * .07); },
  arc: () => { tone(260, 1300, .7, .07, 'sine', 0, .2); tone(262, 1960, .7, .05, 'sine', .08, .2); },
  snip: () => { noise(4200, .05, .35, 5); tone(2600, 3400, .05, .12, 'triangle'); noise(6400, .05, .35, 5, .09); tone(3500, 3900, .16, .1, 'triangle', .1); },
};
export function play(name, v = 1) {
  if (!ctx || isMuted() || typeof document !== 'undefined' && document.hidden) return;
  const now = performance.now(); if (name !== 'dice' && now - (last[name] ?? -99) < 45) return; last[name] = now; // gleiche Klänge nicht stapeln
  if (ctx.state === 'running') FX[name](v); else ctx.resume().then(() => FX[name](v)).catch(() => {});
}
