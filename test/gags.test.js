import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TABLE, OUTSIDE, GAGS, PACE, Pacer, cast, valid } from '../js/gags.js';
const src = f => readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), rand = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const room = (free = [0, 1, 2], shy = [3], can = () => true) => ({ free, shy, can });
const run = (P, sec, r = room(), idle = () => true) => { const out = []; for (let t = 0; t < sec; t += .5) { const g = P.tick(.5, idle(t), r); if (g) out.push({ ...g, t }); } return out; };

test('40 Randszenen am Tisch und 18 draußen, jede mit Aufführung', () => {
  assert.equal(TABLE.length, 40); assert.equal(OUTSIDE.length, 18); assert.equal(Object.keys(GAGS).length, 58);
  const code = src('ambient'); for (const k in GAGS) assert.match(code, new RegExp(`async _${k}\\(`), k);
  const built = [...code.matchAll(/async _(\w+)\(/g)].map(m => m[1]); assert.equal(built.length, 58);
});
test('Jede Geste einer Randszene gibt es', () => {
  const has = new Set([...(src('quirks') + src('cast')).matchAll(/^ {2}(\w+): \(P/gm)].map(m => m[1])); for (const m of src('ambient').matchAll(/#do\(run, \w+, (?:k \? '(\w+)' : )?'(\w+)'/g)) for (const n of m.slice(1).filter(Boolean)) assert.ok(has.has(n), n);
});
test('Alles kommt einmal dran, bevor sich etwas wiederholt, mit Abstand dazwischen', () => {
  const out = run(new Pacer(rand()), 60 * 60), at = out.filter(g => TABLE.some(t => t.k === g.k)), sky = out.filter(g => OUTSIDE.some(t => t.k === g.k));
  assert.equal(new Set(at.slice(0, 40).map(g => g.k)).size, 40); assert.equal(new Set(sky.slice(0, 18).map(g => g.k)).size, 18);
  out.slice(1).forEach((g, i) => assert.ok(g.t - out[i].t >= PACE.apart)); at.slice(1).forEach((g, i) => assert.ok(g.t - at[i].t >= PACE.table[0] - .5));
});
test('Nichts startet, solange eine Spielszene läuft oder gerade erst vorbei ist', () => {
  assert.equal(run(new Pacer(rand()), 600, room(), () => false).length, 0); const idle = t => t % 20 >= 10; for (const g of run(new Pacer(rand(3)), 1800, room(), idle)) assert.ok(g.t % 20 >= 10 + PACE.calm - .5);
});
test('Besetzung: nur wer kann, und wer am Zug ist nur in Nebenrollen', () => {
  for (let i = 0; i < 200; i++) for (const g of TABLE.filter(t => t.n)) { const w = cast(g, room([0, 2], [1], j => j === 2)); assert.ok(w); if (g.need) assert.equal(w[0], 2); assert.notEqual(w[0], 1); assert.equal(new Set(w).size, w.length); }
  assert.equal(cast(GAGS.nosy, room([0], [])), null); assert.equal(cast(GAGS.fan, room([0, 1], [], () => false)), null); assert.equal(cast(GAGS.watch, room([], [0])), null); assert.deepEqual(cast(GAGS.cloud, room([], [])), []);
});
test('Fehlt das Zubehör, bleibt es im Beutel und kommt später', () => { const P = new Pacer(rand(5)), a = run(P, 3000, room([0, 1], [], () => false)); assert.ok(a.every(g => !GAGS[g.k].need)); const b = run(P, 1500, room()); assert.ok(b.some(g => GAGS[g.k].need)); });
test('Netznachrichten werden geprüft', () => {
  assert.ok(valid('yawn', [0, 1], 2)); assert.ok(valid('cloud', [], 2)); for (const [k, w] of [['yawn', [0]], ['yawn', [0, 0]], ['yawn', [0, 5]], ['nix', [0]], ['constructor', [0]], ['watch', 'a'], ['watch', [0.5]], ['watch', null]]) assert.equal(valid(k, w, 2), false, k);
});
test('Randszenen stehen nie im Spielstand', () => assert.doesNotMatch(src('rules'), /gags|ambient/));
