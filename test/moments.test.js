import test from 'node:test';
import assert from 'node:assert/strict';
import { newShow, stepShow, ROOM, SKY, PACE } from '../js/moments.js';
import { Mailbox, cleanText, canWrite, MAX_TEXT } from '../js/messages.js';
import { newGame, act, upgrade } from '../js/rules.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const dice = (a, b) => { const q = [(a - .5) / 6, (b - .5) / 6]; return () => q.shift() ?? .5; };

test('Raum- und Himmelsereignisse bleiben selten, wechseln sich ab und halten Abstand', () => {
  let room = 0; const N = 400;
  for (let g = 0; g < N; g++) {
    const r = seeded(g), W = newShow(r), at = []; for (let t = 1; t <= 80; t++) { const k = stepShow(W, r); if (k) at.push([t, k]); }
    const R = at.filter(x => ROOM.includes(x[1])), K = at.filter(x => SKY.includes(x[1])); room += R.length;
    assert.ok(R.length >= 1 && R.length <= 2); assert.ok(K.length <= 2); for (const L of [R, K]) { assert.equal(new Set(L.map(x => x[1])).size, L.length); if (L[1]) assert.ok(L[1][0] - L[0][0] >= 30); }
    at.forEach((x, i) => { if (i) assert.ok(x[0] - at[i - 1][0] >= PACE.apart); });
  }
  assert.ok(room / N > 1, String(room / N));
  const W = newShow(() => 0); for (let t = 0; t < 30; t++) assert.equal(stepShow(W, () => 0, false), null); assert.equal(stepShow(W, () => 0), 'blackout');
});
test('Eine Szene ändert nichts am Spiel', () => {
  const play = off => { const S = newGame(['A', 'B', 'C'], seeded(5)), r = seeded(9); S.market.quiet = 1e9; if (off) S.show.room.n = S.show.sky.n = 99; const ev = []; for (let t = 0; t < 30; t++) { S.phase = 'act'; S.offer = null; S.again = false; ev.push(...act(S, S.cur, { t: 'end' }, () => .5)); } return [S, ev]; };
  const [A, a] = play(false), [B, b] = play(true); assert.ok(a.some(e => e.t === 'scene')); assert.ok(!b.some(e => e.t === 'scene'));
  assert.deepEqual({ ...A, show: 0 }, { ...B, show: 0 }); assert.deepEqual(a.filter(e => e.t !== 'scene'), b);
});
test('Alte Spielstände bekommen den Zeitplan nachgereicht', () => { const S = newGame(['A', 'B'], seeded(1)); delete S.show; assert.ok(upgrade(S).show.room.at > 0); });
test('Drama-Hinweise: dritter Pasch, Pasch im letzten Versuch, gerade noch bezahlt', () => {
  let S = newGame(['A', 'B'], seeded(1)); S.doubles = 2; assert.ok(act(S, 0, { t: 'roll' }, dice(3, 3)).some(e => e.t === 'jail' && e.streak));
  S = newGame(['A', 'B'], seeded(1)); Object.assign(S.players[0], { held: true, pos: 10, tries: 2 }); assert.ok(act(S, 0, { t: 'roll' }, dice(2, 2)).some(e => e.t === 'free' && e.close));
  S = newGame(['A', 'B'], seeded(1)); Object.assign(S.players[0], { held: true, pos: 10, tries: 0 }); assert.ok(act(S, 0, { t: 'roll' }, dice(2, 2)).some(e => e.t === 'free' && !e.close));
  S = newGame(['A', 'B'], seeded(1)); S.own[1] = { o: 0, h: 0, m: false }; S.players[0].cash = 0; S.phase = 'debt'; S.debts = [{ to: null, n: 20, why: 'x' }]; assert.ok(act(S, 0, { t: 'mortgage', id: 1 }).some(e => e.t === 'saved'));
});
test('Private Nachrichten: nur für Sender und Empfänger, nie im Spielstand', () => {
  const mem = {}, box = new Mailbox({ get: k => mem[k] ?? null, set: (k, v) => { mem[k] = v; }, del: k => { delete mem[k]; } }); box.open('t', true);
  box.add({ id: 1, from: 0, to: 1, m: 'Pakt gegen C?', at: 1 }); box.add({ id: 2, from: 1, to: 0, m: 'Abgemacht', at: 2 }); box.add({ id: 1, from: 0, to: 1, m: 'doppelt', at: 1 });
  assert.equal(box.thread(0, 1).length, 2); assert.equal(box.thread(2, 0).length + box.thread(2, 1).length, 0); assert.equal(box.unread(2), 0); assert.equal(box.unread(1), 1); box.seen(1, 0); assert.equal(box.unread(1), 0); assert.equal(box.unread(0), 1);
  const again = new Mailbox(box.store); again.open('t'); assert.equal(again.list.length, 2); assert.equal(again.unread(1), 0); again.open('t', true); assert.equal(mem.t, undefined);
  const S = newGame(['A', 'B', 'C'], seeded(2)); assert.ok(canWrite(S, 0, 2)); assert.ok(!canWrite(S, 0, 0)); assert.ok(!canWrite(S, 0, 7)); assert.ok(!canWrite(S, 0, '1')); S.players[2].out = true; assert.ok(!canWrite(S, 0, 2)); assert.ok(!canWrite(S, 2, 0));
  assert.equal(cleanText('  a\n\u202eb  '), 'a b'); assert.equal(cleanText('x'.repeat(999)).length, MAX_TEXT); assert.equal(act(S, 0, { t: 'dm', to: 1, m: 'geheim' }), null); assert.ok(!JSON.stringify(S).includes('geheim'));
});
