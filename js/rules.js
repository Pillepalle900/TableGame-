// Reine Spielregeln ohne Browser-Zugriff. Host (oder lokales Gerät) ruft act() auf;
// zurück kommen Ereignisse für die Animation, oder null, wenn der Zug nicht erlaubt ist.
import { TILES, CARDS, DECKS, tileInfo, START_CASH, GO_CASH, BAIL, STATION_RENT, HOUSES, HOTELS } from './data.js';
import * as M from './market.js';
import { newShow, stepShow } from './moments.js';

export { BAIL };
export const HQ = 5, PARKING = 20;
// Globale Ereignisse: ab Runde 3 zu Rundenbeginn mit 35 %, danach frühestens drei Runden später wieder, immer abwechselnd.
export const EVENTS = { first: 3, gap: 3, odds: .35 }, GIFT = .05;
const BUYABLE = new Set(['street', 'station', 'utility']);

const shuffle = (n, rng) => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export function newGame(names, rng = Math.random, toks = []) {
  return {
    players: names.map((name, i) => ({ id: i, name, tok: toks[i] ?? i, cash: START_CASH, pos: 0, held: false, tries: 0, imm: [], out: false, on: true, luck: false, aura: false, stocks: {} })),
    own: {}, cur: 0, phase: 'roll', dice: null, doubles: 0, again: false, debts: [], trade: null,
    slot: 'doubt', round: 1, winner: null, jackpot: 0, shabbat: false, lastEvent: null, lastRound: 0,
    offer: null, auction: null, estate: [], // offenes Kaufangebot, laufende Versteigerung, Nachlass für die Bank
    log: [`Operation gestartet. Jeder erhält ${START_CASH}$.`],
    decks: { chest: shuffle(CARDS.chest.length, rng), chance: shuffle(CARDS.chance.length, rng) },
    market: M.newMarket(rng), show: newShow(rng),
  };
}

// Spielstände von vor den globalen Ereignissen bekommen die neuen Felder nachgereicht.
export function upgrade(S) {
  S.jackpot ??= 0; S.shabbat ??= false; S.lastEvent ??= null; S.lastRound ??= 0; S.offer ??= null; S.auction ??= null; S.estate ??= [];
  for (const p of S.players) { p.luck ??= false; p.aura ??= false; p.stocks ??= {}; }
  S.market ??= M.newMarket(); S.show ??= newShow();
  for (const k of Object.keys(CARDS)) CARDS[k].forEach((_, i) => { if (!S.decks[k].includes(i)) S.decks[k].push(i); });
  return S;
}

export const groupOf = id => TILES.filter(t => (TILES[id].type === 'street' ? t.color === TILES[id].color : t.type === TILES[id].type));
export const ownsGroup = (S, p, id) => groupOf(id).every(t => S.own[t.id]?.o === p);
export const owned = (S, p) => TILES.filter(t => S.own[t.id]?.o === p);
export const mortgageValue = id => TILES[id].mort;
export const interest = id => Math.ceil(TILES[id].mort / 10); // 10 % Zinsen, aufgerundet
export const redeemCost = id => mortgageValue(id) + interest(id);
// Vorrat der Bank: 32 Bunker und 12 Command HQs
export const stock = S => Object.values(S.own).reduce((r, o) => { if (o.h === HQ) r.hotels--; else r.houses -= o.h; return r; }, { houses: HOUSES, hotels: HOTELS });
const groupBuilt = (S, id) => TILES[id].type === 'street' && groupOf(id).some(t => S.own[t.id]?.h > 0);

export function rentFor(S, id, sum, special) {
  const o = S.own[id], t = TILES[id];
  if (!o || o.m) return 0;
  if (t.type === 'street') return o.h ? t.rents[o.h] : t.rents[0] * (ownsGroup(S, o.o, id) ? 2 : 1);
  const n = groupOf(id).filter(x => S.own[x.id]?.o === o.o).length;
  if (t.type === 'station') return STATION_RENT[n - 1] * (special ? 2 : 1);
  return sum * (n === 2 || special ? 10 : 4);
}

export function canBuild(S, p, id) {
  const t = TILES[id], o = S.own[id];
  if (S.shabbat || t.type !== 'street' || o?.o !== p || o.h >= HQ || !ownsGroup(S, p, id)) return false;
  if (stock(S)[o.h === HQ - 1 ? 'hotels' : 'houses'] < 1) return false;
  const g = groupOf(id).map(x => S.own[x.id]);
  return !g.some(x => x.m) && o.h === Math.min(...g.map(x => x.h)) && S.players[p].cash >= t.cost;
}
export function canSell(S, p, id) {
  const o = S.own[id];
  return o?.o === p && o.h > 0 && o.h === Math.max(...groupOf(id).map(x => S.own[x.id].h));
}
// Fehlen der Bank vier Bunker für den Rückbau eines HQ, bleiben nur so viele stehen, wie sie noch hat.
export const afterSell = (S, id) => (S.own[id].h === HQ ? Math.max(0, Math.min(HQ - 1, stock(S).houses)) : S.own[id].h - 1);
export const sellValue = (S, id) => (S.own[id].h - afterSell(S, id)) * TILES[id].refund;
export const canMortgage = (S, p, id) => S.own[id]?.o === p && !S.own[id].m && !groupBuilt(S, id);
export const canRedeem = (S, p, id) => S.own[id]?.o === p && S.own[id].m && S.players[p].cash >= redeemCost(id);
export const canBuy = S => {
  const p = S.players[S.cur], t = TILES[p.pos];
  return S.phase === 'act' && !S.auction && S.offer === p.pos && p.cash >= t.price;
};
// Wer nicht kauft, muss versteigern lassen. Es wird reihum geboten, in Schritten von mindestens 10M.
export const BID = 10;
export const canBid = (S, p, n) => !!S.auction && S.auction.turn === p && Number.isInteger(n) && n >= S.auction.bid + BID && n % BID === 0 && n <= S.players[p].cash;
// Am Schabbat wird nicht gehandelt, außer um Schulden zu begleichen.
export const canTrade = S => !S.shabbat || S.phase === 'debt';
// Aktien darf jeder jederzeit handeln. Ausgeben kann man nur, was nicht schon als Gebot, im Handel oder für Schulden verplant ist.
export function spendable(S, p) {
  const q = S.players[p], T = S.trade;
  if (S.phase === 'debt' && S.cur === p) return 0;
  return Math.max(0, q.cash - (S.auction?.by === p ? S.auction.bid : 0) - (T?.from === p ? T.pay + fees(S, T.get) : 0) - (T?.to === p ? T.ask + fees(S, T.give) : 0));
}
export const canOrder = (S, p, s, n) => S.phase !== 'over' && !!S.players[p] && !S.players[p].out && !!M.asset(s) && Number.isInteger(n) && n !== 0 && Math.abs(n) <= M.MAX_ORDER
  && (n > 0 ? M.cost(S.market, s, n) <= spendable(S, p) : M.held(S.players[p], s) >= -n);
export const canTradeTile = (S, p, id) => S.own[id]?.o === p && !groupBuilt(S, id);

export function tradeValid(S, from, d) {
  const uniq = a => Array.isArray(a) && new Set(a).size === a.length;
  const int = n => Number.isInteger(n) && n >= 0;
  return Number.isInteger(d?.to) && d.to !== from && !!S.players[d.to] && !S.players[d.to].out
    && uniq(d.give) && uniq(d.get) && int(d.pay) && int(d.ask)
    && d.give.every(i => canTradeTile(S, from, i)) && d.get.every(i => canTradeTile(S, d.to, i))
    && int(d.gc ?? 0) && int(d.rc ?? 0) && S.players[from].imm.length >= (d.gc ?? 0) && S.players[d.to].imm.length >= (d.rc ?? 0)
    && S.players[from].cash >= d.pay && S.players[d.to].cash >= d.ask
    && S.players[from].cash - d.pay + d.ask >= fees(S, d.get) && S.players[d.to].cash + d.pay - d.ask >= fees(S, d.give)
    && d.give.length + d.get.length + (d.gc ?? 0) + (d.rc ?? 0) > 0;
}
// Wer ein verpfändetes Feld übernimmt, zahlt der Bank sofort die Zinsen.
export const fees = (S, ids) => ids.reduce((a, i) => a + (S.own[i].m ? interest(i) : 0), 0);

export function act(S, who, a, rng = Math.random) {
  if (S.phase === 'over') return null;
  const ev = [];
  const P = i => S.players[i];
  const log = m => { S.log.unshift(m); S.log.length = Math.min(S.log.length, 60); };
  const cash = (i, n) => { P(i).cash += n; ev.push({ t: 'cash', p: i, n }); };
  const charge = (to, n, why) => { if (n > 0) S.debts.push({ to, n, why }); };

  const note = m => ev.push({ t: 'note', p: S.cur, m }); // Hinweisfenster im Original-Stil

  // Geldgeschenke mehrerer Spieler auf einmal; to ist ein Spieler oder 'pot' (Jackpot auf Free Parking)
  function gather(list, to) {
    list = list.filter(([, n]) => n > 0);
    if (!list.length) return 0;
    const sum = list.reduce((a, [, n]) => a + n, 0);
    ev.push({ t: 'gather', from: list, to });
    list.forEach(([i, n]) => cash(i, -n));
    if (to === 'pot') { S.jackpot += sum; ev.push({ t: 'pot', n: S.jackpot }); } else cash(to, sum);
    return sum;
  }

  function settle() {
    const tight = S.phase === 'debt';
    while (S.debts.length && P(S.cur).cash >= S.debts[0].n) {
      const d = S.debts.shift();
      note(`${P(S.cur).name} zahlt ${d.n}$${d.to !== null ? ` an ${P(d.to).name}` : ''}: ${d.why}`);
      ev.push({ t: 'pay', from: S.cur, to: d.to, n: d.n });
      cash(S.cur, -d.n);
      if (d.to !== null) cash(d.to, d.n);
      log(`${P(S.cur).name} zahlt ${d.n}$${d.to !== null ? ` an ${P(d.to).name}` : ''} (${d.why}).`);
    }
    S.phase = S.debts.length ? 'debt' : 'act';
    if (tight && !S.debts.length) ev.push({ t: 'saved', p: S.cur }); // gerade noch bezahlt
  }
  function hold(why, streak) {
    const p = P(S.cur);
    note(`${p.name} muss ins Asset Holding.`);
    ev.push({ t: 'jail', p: S.cur, from: p.pos, streak: !!streak });
    Object.assign(p, { pos: 10, held: true, tries: 0 });
    S.again = false; S.doubles = 0;
    log(`${p.name} kommt ins Asset Holding (${why}).`);
  }
  function go(to, back, special) {
    const p = P(S.cur), from = p.pos;
    ev.push({ t: 'move', p: S.cur, from, to, back: !!back });
    p.pos = to;
    if (!back && to < from) { ev.push({ t: 'go', p: S.cur }); note(`${p.name} erhält ${GO_CASH}$ beim Überqueren von GO.`); ev.push({ t: 'pay', from: null, to: S.cur, n: GO_CASH }); cash(S.cur, GO_CASH); log(`${p.name} zieht über GO: +${GO_CASH}$.`); dividend(); }
    land(special);
  }
  function dividend() {
    const l = M.dividends(P(S.cur)), n = l.reduce((a, [, x]) => a + x, 0); if (!n) return;
    ev.push({ t: 'dividend', p: S.cur, n, from: l.map(x => x[0]) }); cash(S.cur, n); log(`${P(S.cur).name} erhält ${n}$ Dividende.`);
  }
  const buildings = i => owned(S, i).reduce((r, t) => { const h = S.own[t.id].h; h === HQ ? r[1]++ : r[0] += h; return r; }, [0, 0]);

  function land(special) {
    const p = P(S.cur), t = tileInfo(p.pos, S.slot);
    ev.push({ t: 'land', p: S.cur, id: p.pos, kind: t.type });
    if (t.type === 'gotojail') return hold(t.name);
    if (t.type === 'tax') return charge(null, t.amount, t.sub);
    if (t.type === 'slot') {
      if (S.slot === 'war') {
        const [b, h] = buildings(S.cur);
        return charge(null, t.amount + b * t.house + h * t.hotel, t.sub);
      }
      return charge(null, t.amount, t.sub);
    }
    if (t.type === 'chest' || t.type === 'chance') return draw(t.type);
    if (t.type === 'parking' && S.jackpot > 0) {
      const n = S.jackpot; S.jackpot = 0;
      note(`Jackpot! ${p.name} räumt ${n}$ aus der No Questions Zone ab.`);
      ev.push({ t: 'jackpot', p: S.cur, n }); cash(S.cur, n);
      log(`${p.name} knackt den Jackpot: +${n}$.`);
      return;
    }
    const o = S.own[p.pos];
    if (!o && BUYABLE.has(t.type) && !S.shabbat) S.offer = p.pos;
    if (o && o.o !== S.cur) {
      if (S.shabbat) {
        ev.push({ t: 'shalom', p: S.cur, to: o.o, id: p.pos });
        log(`${p.name} wünscht ${P(o.o).name} „Shabbat Shalom“ und zahlt keine Miete.`);
      } else if (o.m) log(`${t.name} ist verpfändet, ${p.name} zahlt nichts.`);
      else charge(o.o, rentFor(S, p.pos, S.dice[0] + S.dice[1], special), `Miete ${t.name}`);
    }
  }
  function draw(deck) {
    const pile = S.decks[deck];
    let i = pile.shift(); pile.push(i);
    // Eine ausgegebene Immunitätskarte steckt nicht mehr im Stapel.
    if (CARDS[deck][i].fx[0] === 'imm' && S.players.some(p => p.imm.includes(deck))) { i = pile.shift(); pile.push(i); }
    const c = CARDS[deck][i], [k, v, w] = c.fx, p = P(S.cur);
    ev.push({ t: 'card', p: S.cur, deck, i });
    log(`${p.name} zieht ${DECKS[deck].name}: ${c.x}`);
    if (k === 'cash') v > 0 ? cash(S.cur, v) : charge(null, -v, DECKS[deck].name);
    else if (k === 'imm') p.imm.push(deck);
    else if (k === 'jail') hold(DECKS[deck].name);
    else if (k === 'goto') go(v);
    else if (k === 'back') go((p.pos - v + 40) % 40, true);
    else if (k === 'near') { let q = p.pos; do q = (q + 1) % 40; while (TILES[q].type !== v); go(q, false, true); }
    else if (k === 'repairs') { const [b, h] = buildings(S.cur); charge(null, b * v + h * w, 'Instandhaltung'); }
    else if (k === 'toEach') S.players.forEach(o => { if (!o.out && o.id !== S.cur) charge(o.id, v, DECKS[deck].name); });
    else if (k === 'fromEach' || k === 'brit') {
      if (k === 'brit') { p.aura = true; ev.push({ t: 'brit', p: S.cur }); }
      // Niemand geht außerhalb seines Zuges pleite.
      gather(S.players.filter(o => !o.out && o.id !== S.cur).map(o => [o.id, Math.min(v, o.cash)]), S.cur);
    }
  }
  // Neue Runde: Schabbat endet, danach kann ein neues globales Ereignis beginnen.
  function newRound() {
    S.round++; S.slot = S.slot === 'doubt' ? 'war' : 'doubt'; ev.push({ t: 'flip', slot: S.slot });
    if (S.shabbat) { S.shabbat = false; ev.push({ t: 'shabbatEnd' }); log('Der Schabbat ist vorbei. Es gelten wieder Mieten.'); }
    if (S.round < EVENTS.first || (S.lastRound && S.round - S.lastRound < EVENTS.gap) || rng() >= EVENTS.odds) return;
    S.lastRound = S.round;
    S.lastEvent = S.lastEvent ? (S.lastEvent === 'shabbat' ? 'mitzvah' : 'shabbat') : rng() < .5 ? 'shabbat' : 'mitzvah';
    if (S.lastEvent === 'shabbat') {
      S.shabbat = true; ev.push({ t: 'shabbat' });
      log('Shabbat Rest: Eine Runde lang keine Miete und keine Käufe.');
    } else {
      const guests = S.players.filter(p => !p.out);
      ev.push({ t: 'mitzvah' });
      const n = gather(guests.map(p => [p.id, Math.round(p.cash * GIFT)]), 'pot');
      guests.forEach(p => { p.luck = true; });
      ev.push({ t: 'luck', who: guests.map(p => p.id) });
      log(`Bar Mitzvah Season: ${n}$ wandern in den Jackpot, jeder bekommt einen Extrawurf.`);
    }
  }
  function nextTurn() {
    let n = S.cur;
    do {
      n = (n + 1) % S.players.length;
      if (n === 0) newRound();
    } while (P(n).out);
    P(n).aura = false; // hält genau einen Umlauf
    Object.assign(S, { cur: n, phase: 'roll', again: false, doubles: 0, trade: null, debts: [], offer: null });
    const scene = stepShow(S.show, rng, !ev.some(e => ['shabbat', 'mitzvah', 'bankrupt'].includes(e.t))); if (scene) ev.push({ t: 'scene', k: scene });
    ev.push({ t: 'turn', p: n });
    // Die Börse läuft neben dem Brett her und kennt nur die Zahl der Züge.
    const news = M.step(S.market, S.round, S.players.filter(p => !p.out).length, rng); if (news) ev.push({ t: 'news', n: news });
  }
  // ---------- Versteigerung ----------
  function openAuction(id) {
    const n = S.players.length, order = Array.from({ length: n }, (_, k) => (S.cur + 1 + k) % n).filter(i => !P(i).out);
    if (S.offer === id) S.offer = null;
    S.auction = { id, bid: 0, by: null, turn: order[0], in: order };
    ev.push({ t: 'auction', id }); log(`${TILES[id].name} wird versteigert.`);
    skipBroke();
  }
  function nextBidder(from) {
    const A = S.auction, n = S.players.length; let i = from;
    do i = (i + 1) % n; while (!A.in.includes(i));
    A.turn = i;
  }
  const finished = A => !A.in.length || (A.in.length === 1 && A.by === A.in[0]);
  // Wer nicht mehr mithalten kann, scheidet von selbst aus.
  function skipBroke() {
    const A = S.auction;
    while (!finished(A) && (A.turn === A.by || P(A.turn).cash < A.bid + BID)) { if (A.turn !== A.by) leave(A.turn, true); else nextBidder(A.turn); }
    if (finished(A)) hammer();
  }
  function leave(i, broke) {
    const A = S.auction; A.in = A.in.filter(x => x !== i); ev.push({ t: 'pass', p: i });
    log(`${P(i).name} ${broke ? 'kann nicht mehr mitbieten' : 'steigt aus'}.`);
    if (A.in.length && A.turn === i) nextBidder(i);
  }
  function hammer() {
    const { id, bid, by } = S.auction; S.auction = null;
    if (by === null) { ev.push({ t: 'unsold', id }); log(`${TILES[id].name} bleibt bei der Bank.`); return; }
    cash(by, -bid); S.own[id] = { o: by, h: 0, m: false };
    ev.push({ t: 'sold', p: by, id, n: bid }); log(`${P(by).name} ersteigert ${TILES[id].name} für ${bid}$.`);
  }
  // Felder eines an die Bank Bankrotten kommen nacheinander unter den Hammer.
  function settleEstate() {
    while (S.estate.length && !S.auction && !S.trade && !S.shabbat && ['roll', 'act'].includes(S.phase)) { const id = S.estate.shift(); if (!S.own[id]) openAuction(id); }
  }
  function bankrupt(i, to) {
    const p = P(i), before = new Set(to === null ? [] : owned(S, to).map(t => t.id));
    p.cash += M.worth(S.market, p); // Aktien werden zum Tageskurs verkauft
    owned(S, i).forEach(t => {
      const o = S.own[t.id];
      p.cash += o.h * t.refund;
      if (to !== null) S.own[t.id] = { o: to, h: 0, m: o.m }; else { delete S.own[t.id]; S.estate.push(t.id); }
    });
    if (to !== null) {
      if (p.cash > 0) cash(to, p.cash);
      P(to).imm.push(...p.imm);
      const fee = Math.min(P(to).cash, fees(S, TILES.filter(t => S.own[t.id]?.o === to && !before.has(t.id)).map(t => t.id)));
      if (fee) { cash(to, -fee); log(`${P(to).name} zahlt ${fee}$ Zinsen auf übernommene Pfandfelder.`); }
    }
    Object.assign(p, { cash: 0, out: true, imm: [], stocks: {}, held: false, luck: false, aura: false });
    ev.push({ t: 'bankrupt', p: i });
    log(`${p.name} ist bankrott${to !== null ? `, ${P(to).name} übernimmt alles` : ''}.`);
    if (S.auction?.in.includes(i)) {
      if (S.auction.by === i) Object.assign(S.auction, { by: null, bid: 0 });
      leave(i); if (S.players.filter(x => !x.out).length > 1) skipBroke();
    }
    if (S.trade && (S.trade.to === i || S.trade.from === i)) S.trade = null;
    const alive = S.players.filter(x => !x.out);
    if (alive.length === 1) {
      S.phase = 'over'; S.winner = alive[0].id; S.debts = []; S.auction = null; S.estate = []; S.offer = null;
      log(`${alive[0].name} gewinnt die Operation!`);
      ev.push({ t: 'win', p: S.winner });
    } else if (i === S.cur) nextTurn();
    else S.debts = S.debts.filter(d => d.to !== i);
  }

  // Nur der Host darf getrennte Spieler entfernen (who === -1).
  if (a.t === 'retire') {
    if (who !== -1 || !P(a.p) || P(a.p).out) return null;
    bankrupt(a.p, null);
    if (S.phase === 'debt') settle();
    settleEstate();
    return ev;
  }
  if (a.t === 'stock') {
    const p = P(who), { s, n } = a; if (!p || p.out || !M.asset(s)) return null;
    if (a.px !== S.market.px[s]) return [{ t: 'requote', p: who }]; // Kurs hat sich seit der Anzeige bewegt
    if (!canOrder(S, who, s, n)) return null;
    const c = M.trade(S.market, p, s, n); p.cash += c; ev.push({ t: 'stock', p: who, s, n, c, own: p.stocks[s] ?? null });
    log(`${p.name} ${n > 0 ? 'kauft' : 'verkauft'} ${Math.abs(n)} × ${s} für ${Math.abs(c)}$.`);
    if (S.phase === 'debt' && who === S.cur) settle();
    return ev;
  }
  if (a.t === 'bid' || a.t === 'pass') {
    const A = S.auction;
    if (!A || A.turn !== who) return null;
    if (a.t === 'pass') { leave(who); skipBroke(); }
    else {
      if (!canBid(S, who, a.n)) return null;
      A.bid = a.n; A.by = who; ev.push({ t: 'bid', p: who, n: a.n }); log(`${P(who).name} bietet ${a.n}$.`);
      if (!finished(A)) nextBidder(who);
      skipBroke();
    }
    settleEstate();
    return ev;
  }
  if (S.auction) return null;
  if (a.t === 'reply') {
    const d = S.trade;
    if (!d || d.to !== who) return null;
    S.trade = null;
    if (!a.yes) { log(`${P(who).name} lehnt den Deal ab.`); ev.push({ t: 'reject', p: who }); settleEstate(); return ev; }
    if (!tradeValid(S, d.from, d)) return ev;
    const fee = [[d.from, fees(S, d.get)], [d.to, fees(S, d.give)]], cards = [P(d.from).imm.splice(0, d.gc), P(d.to).imm.splice(0, d.rc)];
    P(d.to).imm.push(...cards[0]); P(d.from).imm.push(...cards[1]);
    d.give.forEach(i => { S.own[i].o = d.to; });
    d.get.forEach(i => { S.own[i].o = d.from; });
    if (d.pay !== d.ask) { const n = d.pay - d.ask; ev.push({ t: 'pay', from: n > 0 ? d.from : d.to, to: n > 0 ? d.to : d.from, n: Math.abs(n) }); cash(d.from, d.ask - d.pay); cash(d.to, d.pay - d.ask); }
    fee.forEach(([i, n]) => { if (n) { cash(i, -n); log(`${P(i).name} zahlt ${n}$ Zinsen für übernommene Pfandfelder.`); } });
    log(`Deal! ${P(d.from).name} und ${P(d.to).name} tauschen.`);
    ev.push({ t: 'deal', from: d.from, to: d.to, ids: [...d.give, ...d.get] });
    if (S.phase === 'debt') settle();
    settleEstate();
    return ev;
  }
  if (who !== S.cur) return null;
  const p = P(who), id = a.id;
  if (S.trade) { if (a.t !== 'cancel') return null; S.trade = null; ev.push({ t: 'cancel' }); settleEstate(); return ev; }
  if (id !== undefined && !(Number.isInteger(id) && TILES[id])) return null;

  switch (a.t) {
    case 'roll': {
      if (!(S.phase === 'roll' || (S.phase === 'act' && S.again)) || S.offer !== null) return null;
      const d = [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)], dbl = d[0] === d[1];
      S.dice = d; S.again = false;
      ev.push({ t: 'roll', p: who, d, seed: Math.floor(rng() * 1e9) });
      log(`${p.name} würfelt ${d[0]} + ${d[1]}${dbl ? ' (Pasch)' : ''}.`);
      const to = (p.pos + d[0] + d[1]) % 40;
      if (p.held) {
        if (!dbl && ++p.tries < 3) { note(`Kein Pasch. ${p.name} bleibt im Asset Holding.`); S.phase = 'act'; return ev; }
        if (!dbl) charge(null, BAIL, 'Kaution');
        ev.push({ t: 'free', p: who, close: dbl && p.tries === 2 }); // Pasch im letzten Versuch
        p.held = false; p.tries = 0;
        go(to);
      } else if (dbl && ++S.doubles === 3) hold('3× Pasch', true);
      else { if (!dbl) S.doubles = 0; S.again = dbl; go(to); }
      // Extrawurf der Bar Mitzvah: erst nach den Paschwürfen, in Haft bleibt er aufgespart
      if (p.luck && !p.held && !S.again) { p.luck = false; S.again = 'luck'; log(`${p.name} hat einen Extrawurf.`); }
      settle();
      return ev;
    }
    case 'bail':
      if (S.phase !== 'roll' || !p.held || p.cash < BAIL) return null;
      ev.push({ t: 'pay', from: who, to: null, n: BAIL }); cash(who, -BAIL); p.held = false; p.tries = 0;
      ev.push({ t: 'free', p: who });
      log(`${p.name} zahlt ${BAIL}$ Kaution.`);
      return ev;
    case 'imm':
      if (S.phase !== 'roll' || !p.held || !p.imm.length) return null;
      p.imm.shift(); p.held = false; p.tries = 0;
      note(`${p.name} spielt eine Freikarte aus.`); ev.push({ t: 'free', p: who });
      log(`${p.name} spielt Immunität aus.`);
      return ev;
    case 'buy':
      if (!canBuy(S)) return null;
      cash(who, -TILES[p.pos].price);
      S.own[p.pos] = { o: who, h: 0, m: false }; S.offer = null;
      ev.push({ t: 'buy', p: who, id: p.pos });
      log(`${p.name} kauft ${TILES[p.pos].name} für ${TILES[p.pos].price}$.`);
      return ev;
    case 'auction':
      if (S.phase !== 'act' || S.offer === null) return null;
      openAuction(S.offer);
      return ev;
    case 'build':
      if (S.phase === 'debt' || !canBuild(S, who, id)) return null;
      cash(who, -TILES[id].cost); S.own[id].h++;
      ev.push({ t: 'build', p: who, id, h: S.own[id].h });
      log(`${p.name} baut ${S.own[id].h === HQ ? 'ein Command HQ' : `Bunker ${S.own[id].h}`} auf ${TILES[id].name}.`);
      return ev;
    case 'sell': {
      if (!canSell(S, who, id)) return null;
      const n = sellValue(S, id); S.own[id].h = afterSell(S, id); ev.push({ t: 'sell', p: who, id, h: S.own[id].h }); cash(who, n);
      log(`${p.name} baut auf ${TILES[id].name} zurück.`);
      break;
    }
    case 'mortgage':
      if (!canMortgage(S, who, id)) return null;
      S.own[id].m = true; ev.push({ t: 'mortgage', p: who, id, m: true }); cash(who, mortgageValue(id));
      log(`${p.name} verpfändet ${TILES[id].name}.`);
      break;
    case 'redeem':
      if (S.phase === 'debt' || !canRedeem(S, who, id)) return null;
      S.own[id].m = false; ev.push({ t: 'mortgage', p: who, id, m: false }); cash(who, -redeemCost(id));
      log(`${p.name} löst ${TILES[id].name} aus.`);
      break;
    case 'trade':
      if (!canTrade(S) || !tradeValid(S, who, a.deal)) return null;
      S.trade = { from: who, to: a.deal.to, give: a.deal.give, get: a.deal.get, pay: a.deal.pay, ask: a.deal.ask, gc: a.deal.gc ?? 0, rc: a.deal.rc ?? 0 };
      log(`${p.name} bietet ${P(a.deal.to).name} einen Deal an.`);
      ev.push({ t: 'offer', from: who, to: a.deal.to, ids: [...a.deal.give, ...a.deal.get] });
      return ev;
    case 'end':
      if (S.phase !== 'act' || S.again || S.offer !== null) return null;
      nextTurn(); settleEstate();
      return ev;
    case 'bankrupt':
      if (S.phase !== 'debt') return null;
      bankrupt(who, S.debts[0].to); settleEstate();
      return ev;
    default: return null;
  }
  if (S.phase === 'debt') settle();
  return ev;
}
