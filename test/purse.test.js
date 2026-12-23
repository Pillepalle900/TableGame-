import test from 'node:test';
import assert from 'node:assert/strict';
import { act, newGame } from '../js/rules.js';
import { reason, total, WHY } from '../js/purse.js';

const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
test('Jede Buchung in ganzen Partien bekommt einen passenden Anlass', () => {
  const seen = new Set(), pair = { salary: 1, dividend: 1, jackpot: 1, buy: -1, sold: -1, build: -1, bail: -1, tax: -1, sell: 1, pawn: 1, redeem: -1 };
  for (let g = 1; g <= 10; g++) {
    const r = rng(g * 7919), S = newGame(['A', 'B', 'C', 'D'], r, [0, 1, 2, 3]);
    for (let i = 0; i < 700 && S.phase !== 'over'; i++) {
      const c = S.cur, p = S.players[c], id = Math.floor(r() * 40), L = S.auction ? [[S.auction.turn, { t: 'bid', n: S.auction.bid + 10 }], [S.auction.turn, { t: 'pass' }]] : S.phase === 'debt' ? [[c, { t: 'mortgage', id }], [c, { t: 'sell', id }], [c, { t: 'bankrupt' }]] : [[c, { t: 'buy' }], [c, { t: 'auction' }], [c, { t: 'build', id }], [c, { t: 'mortgage', id }], [c, { t: 'redeem', id }], [c, { t: 'bail' }], [c, { t: 'roll' }], [c, { t: 'end' }]];
      const [w, a] = L[Math.floor(r() * L.length)], ev = act(S, w, a, r); if (!ev) continue; void p;
      for (let j = 0; j < ev.length; j++) if (ev[j].t === 'cash') { let b = j; while (ev[b + 1]?.t === 'cash') b++; const q = reason(ev, j, b), sum = total(ev.slice(j, b + 1)); assert.ok(WHY[q.k], q.k); assert.notEqual(q.k, 'cash', JSON.stringify(ev.slice(Math.max(0, j - 2), b + 2))); if (pair[q.k]) for (const [, n] of sum) assert.equal(Math.sign(n), pair[q.k], q.k); if (q.k === 'rent') assert.ok(q.note); seen.add(q.k); j = b; }
    }
  }
  for (const k of ['salary', 'rent', 'tax', 'card', 'buy', 'sold', 'pawn', 'bail']) assert.ok(seen.has(k), `${k} kam nie vor`);
});
