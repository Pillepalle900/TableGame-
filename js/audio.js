// Alle Geräusche entstehen live in der Web Audio API, es gibt keine Audiodateien.
let ctx, out, muted = localStorage.getItem('mute') === '1';
export const isMuted = () => muted;
export function setMuted(m) { muted = m; localStorage.setItem('mute', m ? '1' : '0'); if (out) out.gain.value = m ? 0 : 0.5; }
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume();
}
function tone(f0, f1, dur, vol, type = 'sine', at = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
let buf;
function noise(freq, dur, vol, q = 1, at = 0) {
  if (!buf) { buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, dur + 0.02);
}
const FX = {
  dice: v => { noise(1900 + Math.random() * 900, 0.05, 0.9 * v, 3); tone(420 + Math.random() * 160, 180, 0.05, 0.35 * v, 'triangle'); },
  step: () => tone(620, 410, 0.07, 0.18, 'triangle'),
  radar: () => { tone(1250, 1180, 0.9, 0.22); tone(1250, 1180, 0.7, 0.07, 'sine', 0.28); },
  stamp: () => { tone(130, 42, 0.22, 1); noise(300, 0.12, 0.9, 0.8); },
  cash: () => { noise(5200, 0.05, 0.35, 2); tone(1320, 1320, 0.16, 0.2, 'triangle', 0.04); tone(1980, 1980, 0.4, 0.2, 'triangle', 0.12); },
  pay: () => { tone(520, 300, 0.2, 0.2, 'triangle'); noise(3000, 0.08, 0.2, 1, 0.03); },
  build: () => { for (let i = 0; i < 3; i++) { noise(900, 0.07, 0.6, 2, i * 0.13); tone(220, 120, 0.08, 0.3, 'square', i * 0.13); } },
  card: () => noise(2600, 0.18, 0.35, 0.7),
  jail: () => { tone(300, 80, 0.5, 0.35, 'sawtooth'); noise(700, 0.3, 0.6, 1, 0.12); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.5, 0.25, 'triangle', i * 0.14)),
};
export function play(name, v = 1) { if (ctx && !muted && ctx.state === 'running') FX[name](v); }
