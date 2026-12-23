// Reine Spielregeln ohne Browser-Zugriff. Host (oder lokales Gerät) ruft act() auf;
// zurück kommen Ereignisse für die Animation, oder null, wenn der Zug nicht erlaubt ist.
import { TILES, CARDS, DECKS, SLOT, tileInfo } from './data.js';

export const BAIL = 50, GO_CASH = 200, START_CASH = 1500, HQ = 5;
const BUYABLE = new Set(['street', 'station', 'utility']);

const shuffle = (n, rng) => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export function newGame(names, rng = Math.random, toks = []) {
  return {
    players: names.map((name, i) => ({ id: i, name, tok: toks[i] ?? i, cash: START_CASH, pos: 0, held: false, tries: 0, imm: [], out: false, on: true })),
    own: {}, cur: 0, phase: 'roll', dice: null, doubles: 0, again: false, debts: [], trade: null,
    slot: 'doubt', round: 1, winner: null, log: ['Operation gestartet. Jeder erhält 1500M.'],
    decks: { chest: shuffle(CARDS.chest.length, rng), chance: shuffle(CARDS.chance.length, rng) },
  };
}

export const groupOf = id => TILES.filter(t => (TILES[id].type === 'street' ? t.color === TILES[id].color : t.type === TILES[id].type));
export const ownsGroup = (S, p, id) => groupOf(id).every(t => S.own[t.id]?.o === p);
export const owned = (S, p) => TILES.filter(t => S.own[t.id]?.o === p);
export const mortgageValue = id => TILES[id].price / 2;
export const redeemCost = id => Math.ceil(TILES[id].price * 0.55);
const groupBuilt = (S, id) => TILES[id].type === 'street' && groupOf(id).some(t => S.own[t.id]?.h > 0);

export function rentFor(S, id, sum, special) {
  const o = S.own[id], t = TILES[id];
  if (!o || o.m) return 0;
  if (t.type === 'street') return o.h ? t.rents[o.h] : t.rents[0] * (ownsGroup(S, o.o, id) ? 2 : 1);
  const n = groupOf(id).filter(x => S.own[x.id]?.o === o.o).length;
  if (t.type === 'station') return 25 * 2 ** (n - 1) * (special ? 2 : 1);
  return sum * (n === 2 || special ? 10 : 4);
}

export function canBuild(S, p, id) {
  const t = TILES[id], o = S.own[id];
  if (t.type !== 'street' || o?.o !== p || o.h >= HQ || !ownsGroup(S, p, id)) return false;
  const g = groupOf(id).map(x => S.own[x.id]);
  return !g.some(x => x.m) && o.h === Math.min(...g.map(x => x.h)) && S.players[p].cash >= t.cost;
}
export function canSell(S, p, id) {
  const o = S.own[id];
  return o?.o === p && o.h > 0 && o.h === Math.max(...groupOf(id).map(x => S.own[x.id].h));
}
export const canMortgage = (S, p, id) => S.own[id]?.o === p && !S.own[id].m && !groupBuilt(S, id);
export const canRedeem = (S, p, id) => S.own[id]?.o === p && S.own[id].m && S.players[p].cash >= redeemCost(id);
export const canBuy = S => {
  const p = S.players[S.cur], t = TILES[p.pos];
  return S.phase === 'act' && !p.held && BUYABLE.has(t.type) && !S.own[p.pos] && p.cash >= t.price;
};
export const canTradeTile = (S, p, id) => S.own[id]?.o === p && !groupBuilt(S, id);

export function tradeValid(S, from, d) {
  const uniq = a => Array.isArray(a) && new Set(a).size === a.length;
  const int = n => Number.isInteger(n) && n >= 0;
  return Number.isInteger(d?.to) && d.to !== from && !!S.players[d.to] && !S.players[d.to].out
    && uniq(d.give) && uniq(d.get) && int(d.pay) && int(d.ask)
    && d.give.every(i => canTradeTile(S, from, i)) && d.get.every(i => canTradeTile(S, d.to, i))
    && S.players[from].cash >= d.pay && S.players[d.to].cash >= d.ask
    && d.give.length + d.get.length > 0;
}

export function act(S, who, a, rng = Math.random) {
  if (S.phase === 'over') return null;
  const ev = [];
  const P = i => S.players[i];
  const log = m => { S.log.unshift(m); S.log.length = Math.min(S.log.length, 60); };
  const cash = (i, n) => { P(i).cash += n; ev.push({ t: 'cash', p: i, n }); };
  const charge = (to, n, why) => { if (n > 0) S.debts.push({ to, n, why }); };

  const note = m => ev.push({ t: 'note', p: S.cur, m }); // Hinweisfenster im Original-Stil

  function settle() {
    while (S.debts.length && P(S.cur).cash >= S.debts[0].n) {
      const d = S.debts.shift();
      note(`${P(S.cur).name} zahlt ${d.n}M${d.to !== null ? ` an ${P(d.to).name}` : ''}: ${d.why}`);
      ev.push({ t: 'pay', from: S.cur, to: d.to, n: d.n });
      cash(S.cur, -d.n);
      if (d.to !== null) cash(d.to, d.n);
      log(`${P(S.cur).name} zahlt ${d.n}M${d.to !== null ? ` an ${P(d.to).name}` : ''} (${d.why}).`);
    }
    S.phase = S.debts.length ? 'debt' : 'act';
  }
  function hold(why) {
    const p = P(S.cur);
    note(`${p.name} muss ins Asset Holding.`);
    ev.push({ t: 'jail', p: S.cur, from: p.pos });
    Object.assign(p, { pos: 10, held: true, tries: 0 });
    S.again = false; S.doubles = 0;
    log(`${p.name} kommt ins Asset Holding (${why}).`);
  }
  function go(to, back, special) {
    const p = P(S.cur), from = p.pos;
    ev.push({ t: 'move', p: S.cur, from, to, back: !!back });
    p.pos = to;
    if (!back && to < from) { note(`${p.name} erhält ${GO_CASH}M beim Überqueren von GO.`); ev.push({ t: 'pay', from: null, to: S.cur, n: GO_CASH }); cash(S.cur, GO_CASH); log(`${p.name} zieht über GO: +${GO_CASH}M.`); }
    land(special);
  }
  const buildings = i => owned(S, i).reduce((r, t) => { const h = S.own[t.id].h; h === HQ ? r[1]++ : r[0] += h; return r; }, [0, 0]);

  function land(special) {
    const p = P(S.cur), t = tileInfo(p.pos, S.slot);
    if (t.type === 'gotojail') return hold(t.name);
    if (t.type === 'tax') return charge(null, t.amount, t.sub);
    if (t.type === 'slot') {
      if (S.slot === 'war') {
        const [b, h] = buildings(S.cur);
        return charge(null, t.amount + b * 25 + h * 100, t.sub);
      }
      return charge(null, t.amount, t.sub);
    }
    if (t.type === 'chest' || t.type === 'chance') return draw(t.type);
    const o = S.own[p.pos];
    if (o && o.o !== S.cur) {
      if (o.m) log(`${t.name} ist verpfändet, ${p.name} zahlt nichts.`);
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
    else if (k === 'fromEach') S.players.forEach(o => {
      if (o.out || o.id === S.cur) return;
      const n = Math.min(v, o.cash); // Niemand geht außerhalb seines Zuges pleite.
      if (n) { cash(o.id, -n); cash(S.cur, n); }
    });
  }
  function nextTurn() {
    let n = S.cur;
    do {
      n = (n + 1) % S.players.length;
      if (n === 0) { S.round++; S.slot = S.slot === 'doubt' ? 'war' : 'doubt'; ev.push({ t: 'flip', slot: S.slot }); }
    } while (P(n).out);
    Object.assign(S, { cur: n, phase: 'roll', again: false, doubles: 0, trade: null, debts: [] });
    ev.push({ t: 'turn', p: n });
  }
  function bankrupt(i, to) {
    const p = P(i);
    owned(S, i).forEach(t => {
      const o = S.own[t.id];
      p.cash += o.h * t.cost / 2;
      if (to !== null) S.own[t.id] = { o: to, h: 0, m: o.m }; else delete S.own[t.id];
    });
    if (to !== null) { if (p.cash > 0) cash(to, p.cash); P(to).imm.push(...p.imm); }
    Object.assign(p, { cash: 0, out: true, imm: [], held: false });
    ev.push({ t: 'bankrupt', p: i });
    log(`${p.name} ist bankrott${to !== null ? `, ${P(to).name} übernimmt alles` : ''}.`);
    if (S.trade && (S.trade.to === i || S.trade.from === i)) S.trade = null;
    const alive = S.players.filter(x => !x.out);
    if (alive.length === 1) {
      S.phase = 'over'; S.winner = alive[0].id; S.debts = [];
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
    return ev;
  }
  if (a.t === 'reply') {
    const d = S.trade;
    if (!d || d.to !== who) return null;
    S.trade = null;
    if (!a.yes) { log(`${P(who).name} lehnt den Deal ab.`); return ev; }
    if (!tradeValid(S, d.from, d)) return ev;
    d.give.forEach(i => { S.own[i].o = d.to; });
    d.get.forEach(i => { S.own[i].o = d.from; });
    if (d.pay !== d.ask) { cash(d.from, d.ask - d.pay); cash(d.to, d.pay - d.ask); }
    log(`Deal! ${P(d.from).name} und ${P(d.to).name} tauschen.`);
    ev.push({ t: 'deal' });
    if (S.phase === 'debt') settle();
    return ev;
  }
  if (who !== S.cur) return null;
  const p = P(who), id = a.id;
  if (S.trade) { if (a.t !== 'cancel') return null; S.trade = null; return ev; }
  if (id !== undefined && !(Number.isInteger(id) && TILES[id])) return null;

  switch (a.t) {
    case 'roll': {
      if (!(S.phase === 'roll' || (S.phase === 'act' && S.again))) return null;
      const d = [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)], dbl = d[0] === d[1];
      S.dice = d; S.again = false;
      ev.push({ t: 'roll', p: who, d, seed: Math.floor(rng() * 1e9) });
      log(`${p.name} würfelt ${d[0]} + ${d[1]}${dbl ? ' (Pasch)' : ''}.`);
      const to = (p.pos + d[0] + d[1]) % 40;
      if (p.held) {
        if (!dbl && ++p.tries < 3) { note(`Kein Pasch. ${p.name} bleibt im Asset Holding.`); S.phase = 'act'; return ev; }
        if (!dbl) charge(null, BAIL, 'Kaution');
        p.held = false; p.tries = 0;
        go(to);
      } else if (dbl && ++S.doubles === 3) hold('3× Pasch');
      else { S.again = dbl; go(to); }
      settle();
      return ev;
    }
    case 'bail':
      if (S.phase !== 'roll' || !p.held || p.cash < BAIL) return null;
      cash(who, -BAIL); p.held = false; p.tries = 0;
      log(`${p.name} zahlt ${BAIL}M Kaution.`);
      return ev;
    case 'imm':
      if (S.phase !== 'roll' || !p.held || !p.imm.length) return null;
      p.imm.shift(); p.held = false; p.tries = 0;
      log(`${p.name} spielt Immunität aus.`);
      return ev;
    case 'buy':
      if (!canBuy(S)) return null;
      cash(who, -TILES[p.pos].price);
      S.own[p.pos] = { o: who, h: 0, m: false };
      ev.push({ t: 'buy', p: who, id: p.pos });
      log(`${p.name} kauft ${TILES[p.pos].name} für ${TILES[p.pos].price}M.`);
      return ev;
    case 'build':
      if (S.phase === 'debt' || !canBuild(S, who, id)) return null;
      cash(who, -TILES[id].cost); S.own[id].h++;
      ev.push({ t: 'build', id });
      log(`${p.name} baut ${S.own[id].h === HQ ? 'ein Command HQ' : `Bunker ${S.own[id].h}`} auf ${TILES[id].name}.`);
      return ev;
    case 'sell':
      if (!canSell(S, who, id)) return null;
      S.own[id].h--; cash(who, TILES[id].cost / 2);
      log(`${p.name} baut auf ${TILES[id].name} zurück.`);
      break;
    case 'mortgage':
      if (!canMortgage(S, who, id)) return null;
      S.own[id].m = true; cash(who, mortgageValue(id));
      log(`${p.name} verpfändet ${TILES[id].name}.`);
      break;
    case 'redeem':
      if (S.phase === 'debt' || !canRedeem(S, who, id)) return null;
      S.own[id].m = false; cash(who, -redeemCost(id));
      log(`${p.name} löst ${TILES[id].name} aus.`);
      break;
    case 'trade':
      if (!tradeValid(S, who, a.deal)) return null;
      S.trade = { from: who, to: a.deal.to, give: a.deal.give, get: a.deal.get, pay: a.deal.pay, ask: a.deal.ask };
      log(`${p.name} bietet ${P(a.deal.to).name} einen Deal an.`);
      return ev;
    case 'end':
      if (S.phase !== 'act' || S.again) return null;
      nextTurn();
      return ev;
    case 'bankrupt':
      if (S.phase !== 'debt') return null;
      bankrupt(who, S.debts[0].to);
      return ev;
    default: return null;
  }
  if (S.phase === 'debt') settle();
  return ev;
}
