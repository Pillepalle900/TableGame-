import test from 'node:test';
import assert from 'node:assert/strict';
import { TILES, SLOT_FACES, CARDS } from '../js/data.js';
import { newGame, act, rentFor, canBuild, canSell, canMortgage, owned, tradeValid, canBuy, upgrade } from '../js/rules.js';

const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const dice = (a, b) => { const q = [(a - .5) / 6, (b - .5) / 6]; return () => q.shift() ?? 0; };
const game = (n = 2) => newGame(['A', 'B', 'C', 'D', 'E', 'F'].slice(0, n), seeded(1));
const give = (S, p, ...ids) => ids.forEach(i => { S.own[i] = { o: p, h: 0, m: false }; });

test('Brett: 40 Felder in der verlangten Zusammensetzung', () => {
  const n = t => TILES.filter(x => x.type === t).length;
  assert.equal(TILES.length, 40);
  assert.deepEqual(['street', 'station', 'utility', 'chest', 'chance', 'tax', 'slot'].map(n), [22, 4, 2, 3, 3, 1, 1]);
  assert.ok(SLOT_FACES.war && SLOT_FACES.doubt);
});
test('Miete: Farbgruppe doppelt, Bunker, Stationen, Werke, Hypothek', () => {
  const S = game(); give(S, 0, 1);
  assert.equal(rentFor(S, 1, 7), 2);
  give(S, 0, 3); assert.equal(rentFor(S, 1, 7), 4);
  S.own[1].h = 5; assert.equal(rentFor(S, 1, 7), 250);
  give(S, 0, 5, 15, 25); assert.equal(rentFor(S, 5, 7), 100);
  give(S, 0, 12); assert.equal(rentFor(S, 12, 7), 28);
  give(S, 0, 28); assert.equal(rentFor(S, 12, 7), 70);
  S.own[12].m = true; assert.equal(rentFor(S, 12, 7), 0);
});
test('Kaufen und Zugreihenfolge', () => {
  const S = game();
  assert.equal(act(S, 1, { t: 'roll' }), null);
  act(S, 0, { t: 'roll' }, dice(1, 2));
  assert.equal(act(S, 0, { t: 'roll' }), null);
  assert.ok(act(S, 0, { t: 'buy' })); assert.equal(S.own[3].o, 0); assert.equal(S.players[0].cash, 1440);
  assert.ok(act(S, 0, { t: 'end' })); assert.equal(S.cur, 1);
});
test('Gleichmäßig bauen, keine Hypothek auf bebauter Gruppe', () => {
  const S = game(); give(S, 0, 1, 3);
  act(S, 0, { t: 'build', id: 1 });
  assert.equal(canBuild(S, 0, 1), false); assert.equal(canBuild(S, 0, 3), true);
  assert.equal(canMortgage(S, 0, 3), false); assert.equal(canSell(S, 0, 1), true);
});
test('Dreimal Pasch führt ins Holding', () => {
  const S = game(); S.players[0].pos = 10;
  act(S, 0, { t: 'roll' }, dice(5, 5)); act(S, 0, { t: 'roll' }, dice(2, 2)); act(S, 0, { t: 'roll' }, dice(1, 1));
  assert.equal(S.players[0].held, true); assert.equal(S.again, false);
});
test('Holding: Kaution, Pasch, dritter Fehlversuch', () => {
  let S = game(); Object.assign(S.players[0], { pos: 10, held: true });
  act(S, 0, { t: 'bail' }); assert.equal(S.players[0].cash, 1450); assert.equal(S.players[0].held, false);
  S = game(); Object.assign(S.players[0], { pos: 10, held: true });
  act(S, 0, { t: 'roll' }, dice(5, 5)); assert.equal(S.players[0].pos, 20); assert.equal(S.again, false);
  S = game(); Object.assign(S.players[0], { pos: 10, held: true, tries: 2 });
  act(S, 0, { t: 'roll' }, dice(4, 6)); assert.equal(S.players[0].pos, 20); assert.equal(S.players[0].cash, 1450);
});
test('Schulden: Verpfänden rettet, sonst Bankrott an Gläubiger', () => {
  const mk = () => { const S = game(); give(S, 1, 39, 37); give(S, 0, 5); S.players[0].cash = 10; S.players[0].pos = 36; return S; };
  let S = mk(); act(S, 0, { t: 'roll' }, dice(1, 2)); // Feld 39, Miete 100
  assert.equal(S.phase, 'debt'); assert.equal(act(S, 0, { t: 'end' }), null);
  act(S, 0, { t: 'mortgage', id: 5 }); assert.equal(S.phase, 'act'); assert.equal(S.players[0].cash, 10);
  S = mk(); act(S, 0, { t: 'roll' }, dice(1, 2)); act(S, 0, { t: 'bankrupt' });
  assert.equal(S.winner, 1); assert.equal(S.own[5].o, 1);
});
test('War Damage zählt Gebäude, Feld wechselt jede Runde', () => {
  const S = game(); give(S, 0, 1, 3); S.own[1].h = 4; S.own[3].h = 5; S.players[0].pos = 35;
  act(S, 0, { t: 'roll' }, dice(1, 2)); assert.equal(S.players[0].cash, 1400); act(S, 0, { t: 'end' });
  S.players[1].pos = 17; act(S, 1, { t: 'roll' }, dice(1, 2)); act(S, 1, { t: 'end' });
  assert.equal(S.slot, 'war'); S.players[0].pos = 35;
  act(S, 0, { t: 'roll' }, dice(1, 2)); assert.equal(S.players[0].cash, 1400 - 75 - 100 - 100);
});
test('Handel', () => {
  const S = game(); give(S, 0, 1); give(S, 1, 3);
  const deal = { to: 1, give: [1], get: [3], pay: 100, ask: 0 };
  assert.ok(act(S, 0, { t: 'trade', deal })); assert.equal(act(S, 0, { t: 'roll' }), null);
  assert.equal(act(S, 0, { t: 'reply', yes: true }), null);
  act(S, 1, { t: 'reply', yes: true });
  assert.equal(S.own[1].o, 1); assert.equal(S.own[3].o, 0); assert.equal(S.players[0].cash, 1400);
  assert.equal(tradeValid(S, 0, { ...deal, give: [3], get: [1], pay: 1e9 }), false);
  assert.equal(tradeValid(S, 0, { to: 1, give: [3], get: [], pay: -5, ask: 0 }), false);
});
// Runde 2 geht zu Ende, der Zufall r entscheidet über das Ereignis von Runde 3
const toRound3 = (S, ...r) => { Object.assign(S, { cur: S.players.length - 1, round: 2, phase: 'act' }); return act(S, S.cur, { t: 'end' }, () => r.shift() ?? .99); };
test('Shabbat Rest: eine Runde ohne Miete, Kauf, Bau und Handel', () => {
  const S = game(); give(S, 1, 1, 3); give(S, 0, 6, 8, 9);
  assert.ok(toRound3(S, 0, 0).some(e => e.t === 'shabbat')); assert.equal(S.shabbat, true);
  const ev = act(S, 0, { t: 'roll' }, dice(1, 2)); assert.ok(ev.some(e => e.t === 'shalom' && e.to === 1)); assert.equal(S.players[0].cash, 1500);
  assert.equal(canBuild(S, 0, 6), false); assert.equal(act(S, 0, { t: 'trade', deal: { to: 1, give: [6], get: [1], pay: 0, ask: 0 } }), null);
  act(S, 0, { t: 'end' }); act(S, 1, { t: 'roll' }, dice(2, 3)); assert.equal(canBuy(S), false); assert.equal(act(S, 1, { t: 'buy' }), null);
  assert.ok(act(S, 1, { t: 'end' }, () => .1).some(e => e.t === 'shabbatEnd')); assert.equal(S.shabbat, false);
  assert.equal(S.lastRound, 3); // Pause: kein zweites Ereignis direkt danach
});
test('Bar Mitzvah: 5 % in den Jackpot, genau ein Extrawurf, Free Parking zahlt aus', () => {
  const S = game(3); S.players[1].cash = 390; toRound3(S, 0, .9);
  assert.deepEqual(S.players.map(p => p.cash), [1425, 370, 1425]); assert.equal(S.jackpot, 170); assert.ok(S.players.every(p => p.luck));
  S.players[0].pos = 17; act(S, 0, { t: 'roll' }, dice(1, 2));
  assert.equal(S.players[0].cash, 1595); assert.equal(S.jackpot, 0); assert.equal(S.again, 'luck'); assert.equal(act(S, 0, { t: 'end' }), null);
  S.players[0].pos = 0; act(S, 0, { t: 'roll' }, dice(4, 6)); assert.equal(S.again, false); assert.ok(act(S, 0, { t: 'end' }));
});
test('Extrawurf bleibt in Haft aufgespart und kommt nach dem Pasch', () => {
  let S = game(); Object.assign(S.players[0], { pos: 10, held: true, luck: true });
  act(S, 0, { t: 'roll' }, dice(1, 2)); assert.equal(S.again, false); assert.equal(S.players[0].luck, true);
  S = game(); Object.assign(S.players[0], { pos: 10, luck: true });
  act(S, 0, { t: 'roll' }, dice(5, 5)); assert.equal(S.again, true); act(S, 0, { t: 'roll' }, dice(4, 6)); assert.notEqual(S.players[0].luck, S.players[0].held ? false : true);
});
test('Brit Mila: 50M von jedem, nichts von der Bank, Aura für einen Umlauf', () => {
  const S = game(3), i = CARDS.chance.findIndex(c => c.fx[0] === 'brit'); S.decks.chance.unshift(...S.decks.chance.splice(S.decks.chance.indexOf(i), 1));
  S.players[1].cash = 30; S.players[0].pos = 4; act(S, 0, { t: 'roll' }, dice(1, 2));
  assert.deepEqual(S.players.map(p => p.cash), [1580, 0, 1450]); assert.equal(S.players[0].aura, true);
  for (let k = 0; k < 3; k++) { S.phase = 'act'; S.again = false; act(S, S.cur, { t: 'end' }, () => .99); }
  assert.equal(S.cur, 0); assert.equal(S.players[0].aura, false);
});
test('Alter Spielstand wird ergänzt', () => {
  const S = game(); for (const k of ['jackpot', 'shabbat', 'lastEvent', 'lastRound']) delete S[k]; S.players.forEach(p => { delete p.luck; delete p.aura; }); S.decks.chance = S.decks.chance.filter(i => i < 14);
  upgrade(S); assert.equal(S.jackpot, 0); assert.equal(S.decks.chance.length, CARDS.chance.length); assert.equal(S.players[0].luck, false);
});
test('300 zufällige Partien bleiben konsistent', () => {
  let done = 0; const seen = {};
  for (let g = 0; g < 300; g++) {
    const r = seeded(g), S = newGame(['A', 'B', 'C', 'D', 'E', 'F'].slice(0, 2 + g % 5), r);
    for (let k = 0; k < 4000 && S.phase !== 'over'; k++) {
      const c = S.cur;
      assert.ok(!S.players[c].out);
      if (S.phase === 'debt') {
        const o = owned(S, c).find(t => canSell(S, c, t.id)) , m = owned(S, c).find(t => canMortgage(S, c, t.id));
        assert.ok(act(S, c, o ? { t: 'sell', id: o.id } : m ? { t: 'mortgage', id: m.id } : { t: 'bankrupt' }, r));
      } else {
        if (r() < .1) {
          const to = Math.floor(r() * S.players.length), mine = owned(S, c)[0], his = owned(S, to)[0];
          if (mine && his && act(S, c, { t: 'trade', deal: { to, give: [mine.id], get: [his.id], pay: 0, ask: 0 } }, r)) assert.ok(act(S, to, { t: 'reply', yes: r() < .7 }, r));
        }
        for (const t of owned(S, c)) act(S, c, { t: 'build', id: t.id }, r);
        act(S, c, { t: 'imm' }, r); act(S, c, { t: 'buy' }, r);
        const ev = act(S, c, { t: 'roll' }, r) || act(S, c, { t: 'end' }, r); assert.ok(ev, 'Spiel hängt'); ev.forEach(e => { seen[e.t] = (seen[e.t] || 0) + 1; });
      }
      for (const p of S.players) assert.ok(Number.isInteger(p.cash) && p.cash >= 0 && p.pos >= 0 && p.pos < 40);
      assert.ok(Number.isInteger(S.jackpot) && S.jackpot >= 0);
      for (const o of Object.values(S.own)) assert.ok(!S.players[o.o].out && o.h >= 0 && o.h <= 5);
    }
    if (S.phase === 'over') done++;
  }
  for (const k of ['shabbat', 'shabbatEnd', 'shalom', 'mitzvah', 'jackpot', 'brit']) assert.ok(seen[k] > 50, `${k}: ${seen[k]}`);
  assert.ok(done > 100, `nur ${done} beendet`);
});
