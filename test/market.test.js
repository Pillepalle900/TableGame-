import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/market.js';
import { newGame, act, upgrade, spendable } from '../js/rules.js';
import { TILES } from '../js/data.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const dice = (a, b) => { const q = [(a - .5) / 6, (b - .5) / 6]; return () => q.shift() ?? .5; };
const game = (n = 2) => newGame(['A', 'B', 'C', 'D'].slice(0, n), seeded(1)), order = (S, p, s, n, px = S.market.px[s]) => act(S, p, { t: 'stock', s, n, px });

test('20 Werte mit den verlangten Startpreisen, über 80 verschiedene Vorlagen', () => {
  assert.deepEqual(Object.fromEntries(M.ASSETS.map(a => [a.s, a.px])), { AAPL: 190, MSFT: 220, NVDA: 140, TSLA: 160, META: 180, RHM: 150, LMT: 170, SIE: 120, BA: 110, XOM: 100, SHEL: 90, GOLD: 130, JPM: 140, BRK: 250, KO: 60, LVMH: 200, AMZN: 150, BTC: 240, ETH: 120, DOGE: 30 });
  const h = [...M.TEMPLATES.routine, ...M.TEMPLATES.moderate, ...M.TEMPLATES.major].map(t => t.h).concat(M.TEMPLATES.arcs.flatMap(a => a.slice(1)));
  assert.ok(h.length > 80); assert.equal(new Set(h).size, h.length);
});
test('Nachrichten: Takt, Verteilung, Spannen, keine Wiederholung, Gerüchte werden aufgelöst', () => {
  const gaps = [], lv = { routine: 0, moderate: 0, major: 0 }; let rumors = 0, solved = 0, long = 0;
  for (let g = 0; g < 300; g++) {
    const r = seeded(g), m = M.newMarket(r), seen = new Set(); let last = 0, majors = 0;
    for (let t = 1; t <= 80; t++) {
      const n = M.step(m, 1 + Math.floor(t / 4), 4, r); if (!n) continue; gaps.push(t - last); if (t - last > 3) long++; last = t; lv[n.lvl]++;
      assert.ok(!seen.has(n.h), n.h); seen.add(n.h); assert.ok(!n.h.includes('{')); assert.ok(n.fx.length);
      if (n.tone === 'rumor') rumors++; if (n.arc) solved++;
      for (const [s, k] of n.fx) { if (n.lvl === 'routine') assert.ok(Math.abs(k) <= .015); else if (n.lvl === 'moderate') assert.ok(k >= -.04 && k <= .05); else { assert.ok(s === 'GOLD' || Math.abs(k) >= .08 && Math.abs(k) <= .12); } }
      if (n.lvl === 'major') majors++;
    }
    assert.ok(majors <= 2); assert.ok(m.arcs.length <= 1); for (const a of M.ASSETS) assert.equal(m.hist[a.s].length, M.HIST);
  }
  const all = lv.routine + lv.moderate + lv.major, avg = gaps.reduce((a, b) => a + b) / gaps.length;
  assert.ok(avg > 1.5 && avg < 3, `Abstand ${avg}`); assert.ok(long > 100);
  assert.ok(Math.abs(lv.routine / all - .8) < .04 && Math.abs(lv.moderate / all - .16) < .04 && lv.major / all < .06, JSON.stringify(lv));
  assert.ok(solved > rumors * .85, `${solved}/${rumors}`);
});
test('Kaufen und Verkaufen: jederzeit, auch außerhalb des eigenen Zuges', () => {
  const S = game(); assert.ok(order(S, 1, 'RHM', 2)); assert.equal(S.players[1].cash, 1200); assert.deepEqual(S.players[1].stocks.RHM, [2, 300]);
  S.market.px.RHM = 160.5; assert.ok(order(S, 1, 'RHM', 1)); assert.deepEqual(S.players[1].stocks.RHM, [3, 461]); assert.equal(S.players[1].cash, 1200 - 161);
  assert.equal(M.gain(S.market, S.players[1]), 481 - 461); assert.ok(order(S, 1, 'RHM', -3)); assert.equal(S.players[1].cash, 1039 + 481); assert.deepEqual(S.players[1].stocks, {});
  for (const [s, n] of [['RHM', -1], ['RHM', 1.5], ['RHM', 0], ['RHM', '2'], ['XXX', 1], ['__proto__', 1], ['BTC', 7]]) assert.equal(order(S, 1, s, n, S.market.px[s]), null, `${s} ${n}`);
  assert.deepEqual(order(S, 0, 'KO', 1, 59), [{ t: 'requote', p: 0 }]); assert.equal(S.players[0].cash, 1500);
});
test('Gebotenes und geschuldetes Geld bleibt gebunden, Aktienverkauf tilgt Schulden', () => {
  const S = game(3); S.players[0].pos = 1; S.phase = 'act'; S.offer = 1; act(S, 0, { t: 'auction' }); act(S, 1, { t: 'bid', n: 1400 }); assert.equal(spendable(S, 1), 100); assert.equal(order(S, 1, 'JPM', 1), null); assert.ok(order(S, 1, 'KO', 1));
  const T = game(); order(T, 0, 'KO', 10); T.players[0].cash = 0; T.phase = 'debt'; T.debts = [{ to: 1, n: 500, why: 'Test' }]; assert.equal(order(T, 0, 'KO', 1), null);
  assert.ok(order(T, 0, 'KO', -9)); assert.equal(T.players[0].cash, 40); assert.equal(T.phase, 'act'); assert.equal(T.players[1].cash, 2000);
});
test('Dividenden beim Überqueren von GO, Pleite verkauft das Depot, alte Spielstände laufen weiter', () => {
  const S = game(); order(S, 0, 'KO', 2); order(S, 0, 'AAPL', 1); order(S, 0, 'NVDA', 1); const c = S.players[0].cash; S.players[0].pos = 37;
  const ev = act(S, 0, { t: 'roll' }, dice(1, 2)); assert.equal(TILES[S.players[0].pos].type, 'go'); assert.ok(ev.some(e => e.t === 'dividend' && e.n === 20)); assert.equal(S.players[0].cash, c + 220);
  const T = game(); order(T, 0, 'KO', 10); T.players[0].cash = 0; T.phase = 'debt'; T.debts = [{ to: 1, n: 5000, why: 'Test' }]; act(T, 0, { t: 'bankrupt' }); assert.equal(T.players[1].cash, 2100); assert.deepEqual(T.players[0].stocks, {});
  const old = game(); delete old.market; old.players.forEach(p => delete p.stocks); upgrade(old); assert.ok(order(old, 0, 'BTC', 1));
});
test('Das Brett bewegt keine Kurse', () => {
  const S = game(), px = { ...S.market.px }; act(S, 0, { t: 'roll' }, dice(1, 2)); act(S, 0, { t: 'buy' }); act(S, 0, { t: 'auction' }); assert.deepEqual(S.market.px, px);
});
