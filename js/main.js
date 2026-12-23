import { TILES, COLORS, PLAYER_COLORS, TOKENS, GLOBAL, HOUSES, HOTELS, tileInfo } from './data.js';
import * as R from './rules.js';
import * as net from './net.js';
import { Pacer, valid } from './gags.js';
import * as sfx from './audio.js';
import { World } from './world.js';
import { deedCanvas, deedBack, loadLogo } from './textures.js';
import { Phone } from './phone.js';
import { Mailbox, cleanText, canWrite } from './messages.js';
import * as MK from './market.js';
import { WHY, reason, total } from './purse.js';

const $ = id => document.getElementById(id), dlg = $('dlg'), SAVE = 'operation-telaviv-local';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, sleep = ms => new Promise(r => setTimeout(r, ms));
let world, mode = null, me = -1, link = null, S = null, view = null; // S: Wahrheit (lokal/Host), view: was gerade gezeigt wird
let queue = [], now = null, busy = false, waiting = false, roomCode = '', card = null, asked = '', topView = false;

const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* privater Modus */ } }, del(k) { try { localStorage.removeItem(k); } catch { /* s. o. */ } } };
const mine = i => mode === 'local' || i === me;
const swatch = id => `<i class="sw" style="background:${TILES[id].color ? COLORS[TILES[id].color] : '#eceaf3'}"></i>`;
let toastT; function toast(m, bad, ms = 2600, sound = bad ? 'error' : 'toast') { if (sound) sfx.play(sound); $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, ms); }
const SVG = {
  dice: '<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z M3.5 7 12 11.5 20.5 7 M12 11.5v10"/><path stroke-width="2.6" d="M12 7h.01M7.7 14h.01M16.3 12.6h.01M16.3 16.4h.01"/>',
  hand: '<path d="M7 12V6.2a1.4 1.4 0 0 1 2.8 0V11 M9.8 10.5V4.4a1.4 1.4 0 0 1 2.8 0v6 M12.6 10.5V5.2a1.4 1.4 0 0 1 2.8 0V11.5 M15.4 11.5V7.6a1.4 1.4 0 0 1 2.8 0V15c0 4-2.4 6.5-6 6.5-3 0-4.4-1.4-5.8-3.8L3.9 13.6c-.8-1.6 1.2-2.6 2.2-1.3L7 13.6"/>',
  list: '<rect x="4.5" y="3" width="15" height="18" rx="1.5"/><path d="M8 8h.01M8 12h.01M8 16h.01M11 8h5M11 12h5M11 16h5"/>',
  house: '<path d="M3 11.5 12 4l9 7.5 M5.5 10v10h13V10 M10 20v-5.5h4V20"/>',
  deal: '<path d="m2.5 8 4-2.5 4 1.5h3.5l4-1.5 3.5 2.5-2 7-1.5.6 M6.5 5.5 4.5 15l2 .8 4.2 3.6c.9.7 2 .1 2.2-.8 1 .5 2-.1 2.1-1.1 1.100.2 1.900-.5 1.800-1.600 1 0 1.600-.9 1-1.900L14 10l-2.600 1.900c-1.300.8-2.700-.6-1.800-1.800L12 7"/>',
  check: '<path stroke-width="3" d="m5 12.500 5 5L19.500 7"/>', flag: '<path d="M6 21V4 M6 5c4-2.500 7 2.500 12 0v9c-5 2.500-8-2.500-12 0"/>',
  eye: '<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  phone: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.200"/><path d="M10.500 5h3 M9 15.500l2-2.500 1.800 1.500 2.200-3.500"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z M15.500 9a4 4 0 0 1 0 6 M18 6.500a8 8 0 0 1 0 11"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z M16 9.500l5 5 M21 9.500l-5 5"/>',
};
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${SVG[n]}</svg>`;

// ---------- Spielfluss ----------
function applyAction(who, a) {
  let ev; try { ev = R.act(S, who, a, rng); } catch (e) { console.error(e); return; }
  if (!ev) return false;
  publish(ev); return true;
}
function publish(ev) {
  if (mode === 'host') link.state(S, ev);
  if (mode === 'local') S.phase === 'over' ? store.del(SAVE) : store.set(SAVE, JSON.stringify(S));
  receive(structuredClone(S), ev);
}
function send(a) {
  if (busy || waiting) return;
  if (mode === 'client') { waiting = true; link.act(a); setTimeout(() => { if (waiting) { waiting = false; render(); } }, 4000); render(); }
  else applyAction(mode === 'host' ? me : a.t === 'reply' ? S.trade.to : S.auction ? S.auction.turn : S.cur, a);
}
// Börse und Handys laufen neben dem Brett: Kurse, Meldungen und Aufträge gelten sofort, auch während noch eine Figur zieht.
const QUICK = new Set(['stock', 'news', 'requote']);
function receive(state, ev, full) {
  const fast = ev.filter(e => QUICK.has(e.t)), rest = ev.filter(e => !QUICK.has(e.t)); if (full || rest.length || !fast.length) waiting = false; if (full) queue = [];
  if (view && !full) { const all = new Set([view, now, ...queue.map(q => q[0])].filter(Boolean)); all.forEach(s => { s.market = state.market; }); fast.forEach(e => market(e, all)); world.market(view); phone.update(); }
  queue.push([state, rest]); if (!busy) drain();
}
function market(e, all) {
  if (e.t === 'news') { world.news(e.n); if (e.n.lvl === 'major') toast(e.n.h, false, 5200, ''); badge(); }
  else if (e.t === 'requote') { if (mine(e.p) && phone.who === e.p) { phone.settle(); toast('Der Kurs hat sich gerade geändert. Bitte noch einmal bestätigen.', true); } }
  else if (e.t === 'stock') { // auch in den noch nicht gezeigten Zwischenständen verbuchen
    all.forEach(s => { const q = s.players[e.p]; q.cash += e.c; if (e.own) q.stocks[e.s] = e.own; else delete q.stocks[e.s]; }); world.money(e.p, view.players[e.p].cash);
    if (phone.who === e.p) { phone.settle(); sfx.play(e.n > 0 ? 'bought' : 'sold'); } render(); float(e.p, e.c); if (world.tokens.length && !document.hidden) money([[e.p, e.c]], 'stock', '', false);
  }
}
function order(who, s, n) {
  const a = { t: 'stock', s, n, px: view.market.px[s] };
  if (mode === 'client') { link.act(a); phone.wait(); } else if (!applyAction(mode === 'host' ? me : who, a)) toast('Das geht gerade nicht.', true);
}
// ---------- Private Nachrichten ----------
// Sie laufen am Spielstand vorbei: Der Host reicht sie nur an den Empfänger weiter. Alle anderen erfahren nur, wer wem schreibt.
const mail = new Mailbox(sessionStorageSafe()), lastDm = {}; let dmN = 0;
function sessionStorageSafe() { return { get: k => (mode === 'local' ? store.get(k) : sess(() => sessionStorage.getItem(k))), set: (k, v) => (mode === 'local' ? store.set(k, v) : sess(() => sessionStorage.setItem(k, v))), del: k => (mode === 'local' ? store.del(k) : sess(() => sessionStorage.removeItem(k))) }; }
function sess(f) { try { return f() ?? null; } catch { return null; } }
function sendDm(from, to, text) { const m = cleanText(text); if (!m || !mine(from) || !canWrite(view, from, to)) return false; return mode === 'client' ? link.dm(to, m) : postDm(from, to, m); }
function postDm(from, to, text) {
  const m = cleanText(text), t = Date.now(); if (!m || !canWrite(S, from, to) || t - (lastDm[from] ?? 0) < 300) return false; lastDm[from] = t;
  const msg = { id: `${t}-${dmN++}`, from, to, m, at: t }; if (mode === 'host') { for (const i of [from, to]) if (i !== me) link.dm(i, msg); link.tell(from, to); if (from === me || to === me) gotDm(msg); } else gotDm(msg);
  tell(from, to); return true;
}
function gotDm(m) { if (m && (mode === 'local' || m.from === me || m.to === me) && mail.add(m)) { phone.update(); badge(); } }
function tell(from, to) { if (view && !document.hidden && !document.body.classList.contains('intro')) world.scheme(from, to); }
// Nach jeder Szene zurück: zur lesenden Figur oder zum eigenen Platz
const back = (speed = 3) => (phone.isOpen ? world.look('phone', speed, false, phone.who) : world.look('home', speed));
// Kleine Randszenen in den Pausen: Der Host würfelt sie aus, alle sehen dieselbe. Im Spielstand steht davon nichts.
const pacer = new Pacer(), calm = () => !!view && !busy && !document.hidden && !document.body.classList.contains('intro') && !document.body.classList.contains('in-lobby') && view.phase !== 'over';
function gag(k, who) { if (calm() && valid(k, who, view.players.length)) world.ambient.play(k, who); }
setInterval(() => { if (mode !== 'local' && mode !== 'host' || !world?.tokens.length) return; const g = pacer.tick(.5, calm(), world.ambient.crew()); if (!g) return; if (mode === 'host') link.gag(g.k, g.who); gag(g.k, g.who); }, 500);
async function drain() {
  busy = true; world.ambient.stop();
  while (queue.length) {
    const [state, ev] = queue.shift(); now = state; const show = view && world.tokens.length && queue.length < 3 && !document.hidden;
    if (show) { render(); for (const [j, e] of ev.entries()) await animate(e, ev, j); }
    const first = !view; view = state; now = null;
    if (first && ev.some(e => e.t === 'intro') && !document.hidden) { document.body.classList.add('intro'); world.sync(view, true); render(); try { await world.scenes.intro(); } finally { document.body.classList.remove('intro'); } world.turn(view.cur); render(); await notice(turnText(view.cur), view.cur, 1500, ''); back(); continue; }
    world.sync(view);
    if (first) { world.look('orbit', 1.6); render(); await sleep(2300); if (view.phase !== 'over') { world.look('player', 3.2, false, view.cur); await notice(turnText(view.cur), view.cur, 1500); } back(); }
    else if (show && ev.some(e => !['cash', 'note', 'turn', 'cancel', 'reject', 'pot', 'bid', 'pass'].includes(e.t)) && !queue.length) { back(); render(); await sleep(650); }
  }
  topView = false; busy = false; render();
}
const turnText = i => (mode !== 'local' && i === me ? 'Du bist am Zug.' : `${view.players[i].name} ist am Zug.`);
// Kurzes Hinweisfenster in der Farbe des Spielers; mit blur mittig vor unscharfem Bild, sonst tief, damit die Figuren sichtbar bleiben
async function notice(text, p, ms = 1250, sound = 'note', blur = false) { if (sound) sfx.play(sound); const A = $('alert'); A.style.setProperty('--pc', PLAYER_COLORS[p]); A.querySelector('p').textContent = text; A.hidden = false; A.classList.toggle('low', !blur); document.body.classList.toggle('blur', blur); await sleep(ms); A.hidden = true; document.body.classList.remove('blur'); await sleep(180); }
// Erklärung am unteren Rand, während im Bild die große Animation läuft
async function caption(k, run) { const g = GLOBAL[k], C = $('caption'); C.innerHTML = `<h2>${g.icon} ${g.title}</h2><p>${g.text}</p>`; C.hidden = false; try { await run; } finally { C.hidden = true; } }
// Betrag schwebt neben der Spieleranzeige hoch
function float(i, n) { const el = document.querySelector(`[data-player="${i}"]`); if (!el || !n) return; const b = el.getBoundingClientRect(), f = document.createElement('b'); f.className = `float ${n > 0 ? 'plus' : 'minus'}`; f.textContent = `${n > 0 ? '+' : '−'}${Math.abs(n)}$`; f.style.left = `${b.left + b.width / 2}px`; f.style.top = `${b.bottom}px`; document.body.append(f); setTimeout(() => f.remove(), 1500); }
const peek = async run => { document.body.classList.add('peek'); try { await run; } finally { document.body.classList.remove('peek'); } }; // Fenster tritt zurück, damit man das Brett sieht
const ARRIVE = { station: 'station', tax: 'tax', slot: 'tax', chest: 'mystery', chance: 'mystery', parking: 'parking', jail: 'visit', gotojail: 'gotojail' };
const arrival = e => ARRIVE[e.kind] || (e.kind === 'utility' ? (TILES[e.id].icon === 'water' ? 'water' : 'power') : e.kind === 'street' ? (view.own[e.id] && view.own[e.id].o !== e.p ? 'owned' : 'street') : '');
const cinema = async run => { document.body.classList.add('cine'); try { await run; } finally { document.body.classList.remove('cine'); } }; // ohne Anzeigen, das Handy bleibt benutzbar
// Wie bei den großen Ereignissen, nur kleiner: Anlass und Beträge stehen kurz unten, dazu eine Szene am Platz. Zusammengehörige Buchungen (Zahler und Empfänger) laufen gemeinsam.
let slip; function money(list, k, note, seen = true) {
  const [icon, title, up, down] = WHY[k]; if (seen) { const C = $('purse'); C.innerHTML = `<h2>${icon} ${title}${note ? `<small>${esc(note)}</small>` : ''}</h2><p>${list.map(([i, n]) => `<span style="--c:${PLAYER_COLORS[i]}">${esc(view.players[i].name)} <b class="${n > 0 ? 'plus' : 'minus'}">${n > 0 ? '+' : '−'}${Math.abs(n)}$</b></span>`).join('')}</p>`; C.className = list.some(([, n]) => n > 0) ? 'plus' : 'minus'; C.hidden = true; void C.offsetWidth; C.hidden = false; clearTimeout(slip); slip = setTimeout(() => { C.hidden = true; }, 1900); }
  return world.purse(list, [up, down], icon);
}
async function animate(e, ev = [e], j = 0) {
  if (e.t === 'roll') { world.active = e.p; await world.rollDice(e.d, e.seed); view.dice = e.d; }
  else if (e.t === 'move') { view.players[e.p].pos = e.to; await world.moveToken(e.p, e.from, e.to, e.back); }
  else if (e.t === 'jail') { await world.jail(e.p, e.streak); view.players[e.p].held = true; view.players[e.p].pos = 10; render(); }
  else if (e.t === 'card') { card = e; const p = world.showCard(e.deck, e.i, mine(e.p) ? 20000 : 5000, e.p); await p; card = null; render(); }
  else if (e.t === 'note') await notice(e.m, e.p, 1500, 'note', true);
  else if (e.t === 'pay') { if (e.from !== null) sfx.music(e.to === null ? 'payBank' : 'payPlayer'); await world.pay(e.from, e.to, e.n); }
  else if (e.t === 'cash') { const q = view.players[e.p]; q.cash += e.n; world.money(e.p, q.cash); sfx.play(e.n > 0 ? 'cash' : 'pay'); render(); float(e.p, e.n); if (ev[j + 1]?.t !== 'cash') { let a = j; while (ev[a - 1]?.t === 'cash') a--; const l = total(ev.slice(a, j + 1)), r = reason(ev, a, j); if (l.length) await money(l, r.k, r.note); } }
  else if (e.t === 'dividend') { sfx.play('dividend'); toast(`${view.players[e.p].name}: Dividende von ${e.from.join(', ')}`, false, 2600, ''); }
  else if (e.t === 'land') await world.land(e.id, arrival(e), PLAYER_COLORS[e.p]);
  else if (e.t === 'go') await world.go();
  else if (e.t === 'free') { await world.free(e.p, e.close); view.players[e.p].held = false; }
  else if (e.t === 'saved') await world.saved(e.p);
  else if (e.t === 'scene') await cinema(world.moment(e.k));
  else if (e.t === 'gather') { sfx.music(e.to === 'pot' ? 'payBank' : 'payPlayer'); await world.gather(e.from, e.to); }
  else if (e.t === 'pot') { view.jackpot = e.n; world.pot(e.n); }
  else if (e.t === 'jackpot') { view.jackpot = 0; await world.jackpot(e.p, e.n); }
  else if (e.t === 'buy') { await world.buy(e.p, e.id, view); view.own[e.id] = { o: e.p, h: 0, m: false }; }
  else if (e.t === 'auction') { view.auction = null; if (dlg.open) dlg.close(); await world.auction(e.id); await notice(`${TILES[e.id].name} wird versteigert.`, view.cur, 1300, ''); }
  else if (e.t === 'bid') { if (view.auction) Object.assign(view.auction, { bid: e.n, by: e.p }); await world.bid(e.p); }
  else if (e.t === 'pass') await world.pass(e.p);
  else if (e.t === 'sold') { if (dlg.open) dlg.close(); await world.sold(e.p, e.id, view); view.own[e.id] = { o: e.p, h: 0, m: false }; await notice(`${view.players[e.p].name} ersteigert ${TILES[e.id].name} für ${e.n}$.`, e.p, 1500, ''); }
  else if (e.t === 'unsold') { if (dlg.open) dlg.close(); await world.unsold(); await notice(`Keine Gebote. ${TILES[e.id].name} bleibt bei der Bank.`, view.cur, 1500, ''); }
  else if (e.t === 'offer') await world.offer(e.ids, e.from, e.to);
  else if (e.t === 'deal') await world.deal(e.from, e.to, e.ids, view);
  else if (e.t === 'reject') { world.reject(e.p, view.trade?.from); await notice(`${view.players[e.p].name} lehnt ab.`, e.p, 1100, ''); }
  else if (e.t === 'cancel') sfx.play('cancel');
  else if (e.t === 'build') await peek(world.build(e.id, e.h, view));
  else if (e.t === 'sell') await peek(world.sell(e.id, e.h, view));
  else if (e.t === 'mortgage') await peek(world.mortgage(e.id, e.m, view));
  else if (e.t === 'shabbat') { view.shabbat = true; await caption('shabbat', world.shabbat()); }
  else if (e.t === 'shabbatEnd') { view.shabbat = false; await world.shabbatEnd(); }
  else if (e.t === 'shalom') { await world.shalom(e.p, e.to, e.id); await notice(`${view.players[e.p].name} wünscht ${view.players[e.to].name}: „Shabbat Shalom!“ Keine Miete.`, e.p, 1700, ''); }
  else if (e.t === 'mitzvah') await caption('mitzvah', world.mitzvah());
  else if (e.t === 'luck') { e.who.forEach(i => { view.players[i].luck = true; }); render(); await world.luck(e.who); }
  else if (e.t === 'brit') await caption('brit', world.brit(e.p));
  else if (e.t === 'flip') await world.flip(e.slot);
  else if (e.t === 'turn') { view.cur = e.p; view.phase = 'roll'; view.again = false; world.active = e.p; world.turn(e.p); render(); await notice(turnText(e.p), e.p, 1350, ''); }
  else if (e.t === 'bankrupt') { await cinema(world.bankrupt(e.p, view)); await notice(`${view.players[e.p].name} ist bankrott.`, e.p, 1800, ''); }
  else if (e.t === 'win') { sfx.stopMusic(); await world.win(e.p, view.players[e.p].name); await notice(`${view.players[e.p].name} gewinnt!`, e.p, 2500, ''); }
}
function enterGame() { pacer.reset(); sfx.play('start'); document.body.classList.remove('in-lobby'); $('lobby-err').hidden = true; if (dlg.open) dlg.close(); asked = ''; phone.close(); phone.reset(); world.home = mode === 'local' ? null : me; }
function startLocal(state, fresh) { mode = 'local'; S = R.upgrade(state); view = null; enterGame(); mail.open('operation-telaviv-chat', fresh); receive(structuredClone(S), fresh ? [{ t: 'intro' }] : []); store.set(SAVE, JSON.stringify(S)); }

// ---------- Anzeige ----------
function render() {
  if (!view) return;
  const v = view, p = v.players[v.cur], my = mine(v.cur), lock = busy || waiting || !!v.trade || !!v.auction, over = v.phase === 'over';
  document.body.style.setProperty('--pc', PLAYER_COLORS[mode === 'local' ? v.cur : me]);
  $('players').innerHTML = v.players.map((q, i) => `<button class="pl ${i === v.cur ? 'cur' : ''} ${q.out ? 'out' : ''}" style="--c:${PLAYER_COLORS[i]}" data-player="${i}" aria-label="${esc(q.name)}, ${q.cash}$${q.luck ? ', ein Extrawurf' : ''}, Besitz ansehen"><span class="n">${esc(q.name)}${mode !== 'local' && i === me ? ' (du)' : ''}${q.held ? ' · in Haft' : ''}${q.luck ? ' · 🎲 +1' : ''}${!q.on && !q.out ? ' · offline' : ''}</span><span class="m"><img src="${world.icons[q.tok]}" alt=""><span>${q.cash}$</span></span></button>`).join('');
  v.players.forEach((q, i) => world.cast.label(i, q.name, q.cash, PLAYER_COLORS[i], i === v.cur && !over));
  let hint = ''; const B = [], btn = (a, ic, label, on = true, main) => B.push(`<button data-act="${a}" class="${main ? 'main' : ''}" aria-label="${label}" ${on ? '' : 'disabled'}>${svg(ic)}</button>`);
  if (card) { if (mine(card.p)) btn('card', 'check', 'Verstanden', true, true); }
  else if (over) { hint = `${v.players[v.winner].name} gewinnt das Spiel!`; btn('lobby', 'dice', 'Neues Spiel', true, true); btn('mylist', 'list', 'Besitz'); }
  else if (!busy) {
    if (my) {
      const who = v.cur;
      if (v.phase === 'debt') { hint = `Dir fehlen ${v.debts[0].n - p.cash}$. Verkaufe Bunker oder Aktien, verpfände Felder oder handle.`; btn('debt', 'flag', 'Schulden', !lock, true); }
      else if (v.phase === 'roll' && p.held) btn('jail', 'dice', 'Asset Holding', !lock, true);
      else if (v.offer !== null) { hint = `${TILES[v.offer].name}: kaufen oder versteigern.`; btn('offered', 'flag', 'Kaufen oder versteigern', !lock, true); }
      else if (v.phase === 'roll' || v.again) { if (v.again) hint = v.again === 'luck' ? 'Bar-Mitzvah-Glück! Du hast einen Extrawurf.' : 'Pasch! Du darfst noch einmal würfeln.'; btn('roll', 'dice', 'Würfeln', !lock, true); }
      else btn('end', 'hand', 'Zug beenden', !lock, true);
      btn('mylist', 'list', 'Besitz'); btn('houses', 'house', 'Bauen', !lock && (!v.shabbat || v.phase === 'debt') && TILES.some(x => x.type === 'street' && v.own[x.id]?.o === who && (R.ownsGroup(v, who, x.id) || v.own[x.id].h)));
      btn('trade', 'deal', 'Handeln', !lock && R.canTrade(v) && v.players.some(o => !o.out && (R.owned(v, o.id).length || o.imm.length)));
      if (v.auction) hint = `Versteigerung: ${v.players[v.auction.turn].name} ist mit Bieten dran.`;
      if (v.trade) hint = `Das Angebot liegt bei ${v.players[v.trade.to].name}.`;
    } else { hint = p.on ? `${p.name} ist am Zug.` : `${p.name} ist offline. ${mode === 'host' ? 'Tippe oben auf den Namen, um den Platz zu räumen.' : 'Das Spiel wartet.'}`; if (me >= 0 && !v.players[me].out) btn('mylist', 'list', 'Besitz'); }
  }
  phone.update(); badge();
  $('mood').hidden = !v.shabbat && !v.jackpot; $('mood').textContent = [v.shabbat && '🕯️ Shabbat Rest: keine Miete, kein Kauf', v.jackpot && `Jackpot: ${v.jackpot}$`].filter(Boolean).join(' · ');
  $('hint').textContent = hint; const html = B.join(''), A = $('acts'); if (A.dataset.h !== html) { A.innerHTML = html; A.dataset.h = html; }
  if (dlg.open) { const k = dlg.dataset.k; if (k === 'tile') tileDialog(+dlg.dataset.id); else if (k === 'houses') houses(); else if (k === 'list') playerDialog(+dlg.dataset.id); else if (k === 'auction') { if (v.auction) auctionDialog(); else dlg.close(); } else if (k === 'debt' && v.phase !== 'debt') dlg.close(); }
  tradeWatch(); if (!busy && v.auction && !over && (!dlg.open || dlg.dataset.k === 'tile')) auctionDialog(); if (!busy && my && !lock && !over && !dlg.open) ask();
}
// Fragt von selbst nach, sobald eine Entscheidung ansteht, aber nur einmal pro Zug
function ask() {
  const v = view, p = v.players[v.cur], key = [v.round, v.cur, p.pos, v.phase, v.dice?.join(), p.tries, v.debts.length].join('|'); if (asked === key) return;
  if (v.phase === 'debt') { asked = key; debtDialog(); } else if (v.phase === 'roll' && p.held) { asked = key; jailDialog(); } else if (canOffer(p.pos)) { asked = key; tileDialog(p.pos); }
}
const canOffer = id => { const v = view, p = v.players[v.cur]; return v.phase === 'act' && !v.auction && v.offer === id && p.pos === id; };

// ---------- Fenster ----------
function show(kind, html, color = mode === 'local' ? view.cur : me, wide) { const old = dlg.querySelector('.list')?.scrollTop, same = dlg.dataset.k === kind; dlg.dataset.k = kind; dlg.style.setProperty('--pc', PLAYER_COLORS[color]); dlg.innerHTML = html.startsWith('<div class="pair') ? html : `<div class="panel solo ${wide ? 'big' : ''}">${html}</div>`; if (same && old) dlg.querySelector('.list').scrollTop = old; if (!dlg.open) { sfx.play('open'); dlg.showModal(); } }
const act = (a, l, on = true, id) => `<button class="btn" data-act="${a}" ${id === undefined ? '' : `data-id="${id}"`} ${on ? '' : 'disabled'}>${l}</button>`, close = act('close', 'Schließen');
function tileDialog(id) {
  if (!view) return; const v = view, t = tileInfo(id, v.slot), o = v.own[id], who = v.cur, p = v.players[who], ok = mine(who) && !busy && !waiting && !v.trade && !v.auction && v.phase !== 'over', calm = v.phase !== 'debt'; dlg.dataset.id = id;
  if (!t.price) return show('tile', `<h2>${t.name}</h2><div class="b">${t.sub ? `<p>${t.sub}</p>` : ''}${t.amount ? `<p>Zu zahlen: ${t.amount}$</p>` : ''}${id === R.PARKING ? `<p>Im Jackpot: ${v.jackpot}$</p>` : ''}<p class="note">${t.note}</p><div class="acts">${close}</div></div>`);
  let text, B = ''; const offer = ok && canOffer(id);
  if (offer) { text = `Möchtest du ${t.name} für ${t.price}$ kaufen?`; if (!R.canBuy(v)) text += ` Dir fehlen ${t.price - p.cash}$.`; B = act('buy', 'Kaufen', R.canBuy(v)) + act('auction', 'Versteigern'); }
  else {
    text = o ? `Gehört ${v.players[o.o].name}.${o.m ? ' Verpfändet, keine Miete.' : o.h === 5 ? ' Mit Command HQ.' : o.h ? ` Mit ${o.h} Bunker${o.h > 1 ? 'n' : ''}.` : ''}` : `Noch frei. Kaufpreis ${t.price}$.${v.shabbat ? ' Am Schabbat wird nicht gekauft.' : ''}`;
    if (ok && o?.o === who) { if (calm && R.canBuild(v, who, id)) B += act('build', `${o.h === 4 ? 'HQ' : 'Bunker'} bauen −${t.cost}$`, true, id); if (R.canSell(v, who, id)) B += act('sell', `Abreißen +${R.sellValue(v, id)}$`, true, id); if (R.canMortgage(v, who, id)) B += act('mortgage', `Verpfänden +${R.mortgageValue(id)}$`, true, id); if (calm && o.m) B += act('redeem', `Auslösen −${R.redeemCost(id)}$`, R.canRedeem(v, who, id), id); }
    B += close;
  }
  const n = o && !o.m ? R.groupOf(id).filter(x => v.own[x.id]?.o === o.o).length - 1 : -1, now = !o || o.m ? -1 : t.type === 'street' ? (o.h ? o.h + 1 : R.ownsGroup(v, o.o, id) ? 1 : 0) : n;
  show('tile', `<div class="pair"><div class="panel"><h2>Grundstück</h2><div class="b"><p>${esc(text)}</p><p class="note">${t.note}</p><div class="acts">${B}</div></div></div></div>`, o && !offer ? o.o : undefined);
  const c = o?.m ? deedBack(id) : deedCanvas(id, now); c.setAttribute('role', 'img'); c.setAttribute('aria-label', t.rents ? `Besitzkarte ${t.name}: Miete ${t.rents[0]}$, mit 1 bis 4 Bunkern ${t.rents.slice(1, 5).join(', ')}$, mit Command HQ ${t.rents[5]}$` : `Besitzkarte ${t.name}`); dlg.querySelector('.pair').prepend(c);
}
const state = o => (o.m ? 'verpfändet' : o.h === 5 ? 'Command HQ' : o.h ? `${o.h} Bunker` : '');
const ORDER = Object.keys(COLORS), sorted = l => l.sort((a, b) => (ORDER.indexOf(a.color) + 9) % 9 - (ORDER.indexOf(b.color) + 9) % 9 || a.id - b.id);
function playerDialog(i) {
  const v = view, q = v.players[i], l = sorted(R.owned(v, i)); dlg.dataset.id = i;
  show('list', `<h2>${esc(q.name)}</h2><div class="b"><p>${TOKENS[q.tok]}, ${q.cash}$${q.imm.length ? `, ${q.imm.length}× Freikarte` : ''}</p>${MK.worth(v.market, q) ? `<p>Aktien: ${MK.portfolio(v.market, q).map(x => `${x.n} × ${x.a.s}`).join(', ')}, Wert ${MK.worth(v.market, q)}$</p>` : ''}<div class="list" style="margin-top:12px">${l.map(t => `<button class="deed" data-tile="${t.id}">${swatch(t.id)}<span>${t.name}</span><small>${state(v.own[t.id])}</small></button>`).join('') || '<p>Noch keine Grundstücke.</p>'}</div><details><summary>Spielverlauf</summary><div style="max-height:24dvh;overflow-y:auto">${v.log.map(x => `<p>${esc(x)}</p>`).join('')}</div></details><div class="acts">${mode === 'host' && i !== me && !q.on && !q.out ? `<button class="btn" data-kick="${i}">Aus dem Spiel nehmen</button>` : ''}${close}</div></div>`, i);
}
function houses() {
  const v = view, who = v.cur, bank = R.stock(v), ok = !busy && !waiting && !v.auction && mine(who), l = sorted(R.owned(v, who).filter(t => t.type === 'street' && (R.ownsGroup(v, who, t.id) || v.own[t.id].h)));
  show('houses', `<h2>Bauen</h2><div class="b"><p>Baue gleichmäßig in einer vollständigen Farbgruppe. Nach vier Bunkern folgt das Command HQ. Die Bank hat noch ${bank.houses} von ${HOUSES} Bunkern und ${bank.hotels} von ${HOTELS} HQs. Konto: ${v.players[who].cash}$</p><div class="list" style="margin-top:12px">${l.map(t => `<div class="deed">${swatch(t.id)}<span>${t.name}<br><small>${state(v.own[t.id]) || 'unbebaut'}, je ${t.cost}$</small></span><button class="btn" data-act="sell" data-id="${t.id}" aria-label="Abreißen auf ${t.name}" ${ok && R.canSell(v, who, t.id) ? '' : 'disabled'}>−</button><button class="btn" data-act="build" data-id="${t.id}" aria-label="Bauen auf ${t.name}" ${ok && v.phase !== 'debt' && R.canBuild(v, who, t.id) ? '' : 'disabled'}>+</button></div>`).join('')}</div><div class="acts">${act('close', 'Fertig')}</div></div>`);
}
function jailDialog() { const p = view.players[view.cur]; show('jail', `<h2>Asset Holding</h2><div class="b"><p>Versuch ${p.tries + 1} von 3: Würfle einen Pasch, zahle ${R.BAIL}$ Kaution oder nutze eine Freikarte.</p><div class="acts">${act('roll', 'Würfeln')}${act('bail', `${R.BAIL}$ zahlen`, p.cash >= R.BAIL)}${act('imm', `Freikarte (${p.imm.length})`, p.imm.length > 0)}</div></div>`); }
function debtDialog() { const v = view, d = v.debts[0], p = v.players[v.cur]; show('debt', `<h2>Schulden</h2><div class="b"><p>Du schuldest ${d.to === null ? 'der Bank' : esc(v.players[d.to].name)} ${d.n}$ (${esc(d.why)}). Dir fehlen ${d.n - p.cash}$.</p><div class="acts">${act('mylist', 'Verpfänden')}${MK.worth(v.market, p) ? act('stocks', 'Aktien verkaufen') : ''}${act('trade', 'Handeln')}${act('bankrupt', 'Bankrott')}</div></div>`); }

// ---------- Versteigerung ----------
function auctionDialog() {
  const v = view, A = v.auction, t = TILES[A.id], q = v.players[A.turn], my = mine(A.turn) && !waiting && !busy;
  const bids = [10, 50, 100].map(n => act('bid', `${A.bid + n}$`, my && R.canBid(v, A.turn, A.bid + n), A.bid + n)).join('');
  show('auction', `<h2>Versteigerung</h2><div class="b"><p>${swatch(A.id)} <b>${t.name}</b>, Kaufpreis ${t.price}$</p><p class="bid">${A.by === null ? 'Noch kein Gebot' : `${A.bid}$ von ${esc(v.players[A.by].name)}`}</p><p>${my ? `${esc(q.name)}, dein Gebot? Du hast ${q.cash}$.` : `${esc(q.name)} überlegt …`}</p><p class="note">Noch dabei: ${A.in.map(i => esc(v.players[i].name)).join(', ')}</p>${my ? `<div class="acts">${bids}${act('pass', 'Aussteigen')}</div>` : ''}</div>`, A.turn);
}

// ---------- Handel ----------
let draft = null, seenTrade = false;
function tradeDialog() {
  const from = view.cur, others = view.players.filter(p => !p.out && p.id !== from); draft ??= { to: others[0].id }; if (!others.some(o => o.id === draft.to)) draft.to = others[0].id;
  const col = (p, k, cashK, label) => { const l = sorted(R.owned(view, p).filter(t => R.canTradeTile(view, p, t.id))); return `<div><h4>${label}</h4><div class="list">${l.map(t => `<label><input type="checkbox" data-k="${k}" value="${t.id}">${swatch(t.id)}${t.name}${view.own[t.id].m ? ` (Pfand, ${R.interest(t.id)}$ Zinsen)` : ''}</label>`).join('') + view.players[p].imm.map(() => `<label><input type="checkbox" data-k="${k}Card">Freikarte</label>`).join('') || 'Nichts zum Tauschen'}</div><label class="cashrow">Geld (max. ${view.players[p].cash}$)<input type="number" inputmode="numeric" step="1" min="0" max="${view.players[p].cash}" value="0" data-k="${cashK}"></label></div>`; };
  show('trade', `<h2>Handeln</h2><div class="b"><select id="tr-to" aria-label="Handelspartner">${others.map(o => `<option value="${o.id}" ${o.id === draft.to ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select><div class="tr">${col(from, 'give', 'pay', 'Du gibst')}${col(draft.to, 'get', 'ask', 'Du bekommst')}</div><div class="acts">${act('offer', 'Anbieten')}${act('close', 'Abbrechen')}</div></div>`, undefined, true);
}
function sendOffer() {
  const ids = k => [...dlg.querySelectorAll(`[data-k=${k}]:checked`)].map(x => +x.value), num = k => Math.max(0, Math.floor(+dlg.querySelector(`[data-k=${k}]`).value || 0)), cards = k => dlg.querySelectorAll(`[data-k=${k}Card]:checked`).length;
  const deal = { to: draft.to, give: ids('give'), get: ids('get'), pay: num('pay'), ask: num('ask'), gc: cards('give'), rc: cards('get') };
  if (!R.tradeValid(view, view.cur, deal)) return toast(deal.give.length + deal.get.length + deal.gc + deal.rc ? 'So viel Geld ist nicht da.' : 'Wähle mindestens ein Feld oder eine Freikarte aus.', true);
  dlg.close(); send({ t: 'trade', deal });
}
function tradeWatch() {
  const d = view.trade; if (!d || busy) { if (!d && seenTrade) { seenTrade = false; if (dlg.open && dlg.dataset.k === 'offer') dlg.close(); } return; }
  if (seenTrade) return; const answer = mine(d.to), owner = mine(d.from); if (!answer && !owner) return; seenTrade = true;
  const list = (ids, n, c) => `<ul>${ids.map(i => `<li>${swatch(i)}${TILES[i].name}</li>`).join('')}${c ? `<li>${c}× Freikarte</li>` : ''}${n ? `<li><b>${n}$</b></li>` : ''}${!ids.length && !n && !c ? '<li>nichts</li>' : ''}</ul>`, A = esc(view.players[d.from].name), Z = esc(view.players[d.to].name);
  show('offer', `<h2>${answer ? `Angebot an ${Z}` : 'Angebot gesendet'}</h2><div class="b"><div class="tr" style="margin-top:0"><div><h4>${A} gibt</h4>${list(d.give, d.pay, d.gc)}</div><div><h4>${Z} gibt</h4>${list(d.get, d.ask, d.rc)}</div></div><div class="acts">${answer ? act('yes', 'Annehmen') + act('no', 'Ablehnen') : act('cancel', 'Zurückziehen')}</div></div>`, answer ? d.to : d.from);
}

// ---------- Eingaben ----------
document.addEventListener('pointerdown', sfx.unlock); document.addEventListener('keydown', sfx.unlock); document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target === dlg && !['offer', 'auction'].includes(dlg.dataset.k)) dlg.close(); if (!b || !view) return;
  const a = b.dataset.act, id = b.dataset.id !== undefined ? +b.dataset.id : undefined;
  if (b.dataset.tile) tileDialog(+b.dataset.tile); else if (b.dataset.player) playerDialog(+b.dataset.player);
  else if (b.dataset.kick) { const i = +b.dataset.kick; confirmDlg(`${view.players[i].name} aus dem Spiel nehmen? Der Besitz geht an die Bank.`, 'Entfernen', () => applyAction(-1, { t: 'retire', p: i })); }
  else if (a === 'card') world.cardDone?.(); else if (a === 'close') dlg.close(); else if (a === 'trade') tradeDialog(); else if (a === 'offer') sendOffer();
  else if (a === 'stocks') { dlg.close(); phone.open(view.cur, 'depot'); }
  else if (a === 'mylist') playerDialog(mode === 'local' ? view.cur : me); else if (a === 'houses') houses(); else if (a === 'jail') jailDialog(); else if (a === 'debt') debtDialog(); else if (a === 'offered') tileDialog(view.offer); else if (a === 'bid') send({ t: 'bid', n: id }); else if (a === 'pass') send({ t: 'pass' });
  else if (a === 'yes' || a === 'no') { dlg.close(); send({ t: 'reply', yes: a === 'yes' }); } else if (a === 'lobby') location.href = location.pathname;
  else if (a === 'bankrupt') confirmDlg('Wirklich Bankrott erklären? Damit scheidest du aus.', 'Bankrott erklären', () => send({ t: 'bankrupt' }));
  else if (a === 'confirm') { const f = pending; pending = null; dlg.close(); f?.(); }
  else if (a) { if (!['build', 'sell', 'mortgage', 'redeem'].includes(a) && dlg.open) dlg.close(); send(id === undefined ? { t: a } : { t: a, id }); }
});
document.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !dlg.open && view && !e.target.closest('button,input,select')) { e.preventDefault(); $('acts').querySelector('.main:not(:disabled)')?.click(); } });
let pending = null; function confirmDlg(text, label, fn) { pending = fn; show('confirm', `<h2>Sicher?</h2><div class="b"><p>${esc(text)}</p><div class="acts">${act('confirm', label)}${act('close', 'Abbrechen')}</div></div>`); }
// Jeder Knopf klingt; was schon einen eigenen Klang auslöst, bekommt keinen zweiten
document.addEventListener('click', e => { const b = e.target.closest('button, summary'); if (b && !b.disabled && !b.dataset.fig && b.id !== 'b-top') sfx.play('click'); }, true);
document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('button:not(:disabled)'); if (b && !b.contains(e.relatedTarget)) sfx.play('hover'); });
document.addEventListener('change', e => { if (e.target.matches('select, input[type=checkbox]')) sfx.play('select'); });
dlg.addEventListener('close', () => sfx.play('close'));
dlg.addEventListener('cancel', e => { if (['offer', 'auction'].includes(dlg.dataset.k)) e.preventDefault(); });
dlg.addEventListener('change', e => { if (e.target.id === 'tr-to') { draft.to = +e.target.value; tradeDialog(); } });
const tool = (el, ic, l) => { el.innerHTML = svg(ic); el.setAttribute('aria-label', l); el.title = l; };
const soundUi = () => { const off = sfx.isMuted(); tool($('sound'), off ? 'mute' : 'sound', 'Ton und Lautstärke'); $('mute').textContent = off ? 'Ton an' : 'Ton aus'; $('mute').setAttribute('aria-pressed', off); $('vol').value = off ? 0 : Math.round(sfx.volume() * 100); }, soundBox = on => { $('soundbox').hidden = !on; $('sound').setAttribute('aria-expanded', on); };
const mute = () => { sfx.setMuted(!sfx.isMuted()); soundUi(); sfx.play('select'); };
$('sound').onclick = () => soundBox($('soundbox').hidden); $('mute').onclick = mute; $('vol').oninput = e => { sfx.setVolume(e.target.value / 100); soundUi(); }; $('vol').onchange = () => sfx.play('select');
document.addEventListener('pointerdown', e => { if (!e.target.closest('#tools')) soundBox(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') soundBox(false); if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input:not([type=range]):not([type=checkbox]), select')) mute(); }); soundUi(); tool($('b-top'), 'eye', 'Ansicht wechseln');

// ---------- Smartphone ----------
const phone = new Phone($('phone'), {
  get: () => ({ S: view, local: mode === 'local', icon: t => world.icons[t] }), order, mail, dm: sendDm, keys: i => { const p = world.phones[i]; if (p) p.keys = 1.4; }, seen: () => badge(),
  opened(i) { world.lift(i, true); if (!busy) world.look('phone', 3.6, false, i); },
  closed() { world.lift(null, false); topView = false; if (!busy && !document.body.classList.contains('in-lobby')) setTimeout(() => { if (!busy && !phone.isOpen && world.mode === 'phone') world.look('home', 2.6); }, 900); },
});
const myPhone = () => (mode === 'local' ? view.cur : me);
$('b-phone').innerHTML = `${svg('phone')}<i hidden></i>`; $('b-phone').title = 'Handy: News, Börse und private Nachrichten';
function badge() { const n = view ? phone.unread(view) + mail.unread(myPhone()) : 0, i = $('b-phone').querySelector('i'); i.hidden = !n; i.textContent = n; $('b-phone').setAttribute('aria-label', `Handy: News, Börse und private Nachrichten${n ? `, ${n} ungelesen` : ''}`); $('b-phone').hidden = !view || view.phase === 'over' || !!view.players[myPhone()]?.out; }
$('b-phone').onclick = () => { if (!document.body.classList.contains('intro')) phone.open(myPhone()); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open) phone.close(); });
$('b-top').onclick = () => { if (busy) return; if (world.mode === 'wall') return world.look('home'); topView = !topView; sfx.play('view'); world.look(topView ? 'top' : 'home'); };

// ---------- Startbildschirm ----------
let slot = 0, toks = [0, 1, 2, 3, 4, 5], lobbySeats = [], myTok = Math.min(TOKENS.length - 1, Math.max(0, +(store.get('tok') ?? 0) || 0));
const defaults = ['Anna', 'Ben', 'Clara', 'David', 'Ella', 'Finn'], local = () => !$('lobby-main').hidden;
const fail = m => { sfx.play('error'); $('lobby-err').textContent = m; $('lobby-err').hidden = false; $('lobby-main').hidden = false; $('lobby-room').hidden = true; link?.close(); link = null; mode = null; busyLobby(false); picker(); };
const busyLobby = on => { $('b-host').disabled = on; $('f-online').querySelector('.btn:not(#b-host)').disabled = on; $('b-host').textContent = on ? 'Verbinde …' : 'Raum erstellen'; };
// Figurenwahl: lokal für den angetippten Spieler, im Raum für einen selbst
function picker() {
  if (!world) return; const L = local(), n = +$('count').value, cur = L ? toks[slot] : lobbySeats[me]?.tok, used = L ? toks.slice(0, n) : lobbySeats.map(s => s.tok);
  $('figs-for').textContent = L ? `Figur für ${$('names').querySelectorAll('input')[slot]?.value || `Spieler ${slot + 1}`}` : 'Wähle deine Figur';
  $('picker').innerHTML = TOKENS.map((t, i) => `<button type="button" class="fig ${i === cur ? 'on' : ''}" data-fig="${i}" aria-pressed="${i === cur}" ${i !== cur && used.includes(i) ? 'disabled' : ''}><img src="${world.fulls[i]}" alt=""><span>${t}</span></button>`).join('');
  world.lobby(used);
}
$('picker').onclick = e => { const b = e.target.closest('[data-fig]'); if (!b) return; const i = +b.dataset.fig; sfx.play('token'); if (local()) { toks[slot] = i; if (slot === 0) { myTok = i; store.set('tok', i); } nameInputs(); } else { store.set('tok', i); link?.pick(i); } };
function nameInputs() {
  const n = +$('count').value, old = [...$('names').querySelectorAll('input')].map(i => i.value); slot = Math.min(slot, n - 1); for (let i = 0; i < n; i++) if (toks.slice(0, i).includes(toks[i])) toks[i] = TOKENS.findIndex((_, k) => !toks.slice(0, n).includes(k));
  $('names').innerHTML = defaults.slice(0, n).map((d, i) => `<label><button type="button" class="who ${i === slot ? 'on' : ''}" style="--c:${PLAYER_COLORS[i]}" data-who="${i}" aria-label="Figur für Spieler ${i + 1} wählen: ${TOKENS[toks[i]]}">${world ? `<img src="${world.icons[toks[i]]}" alt="">` : ''}</button><input maxlength="14" data-n="${i}" aria-label="Name Spieler ${i + 1}" value="${esc(old[i] ?? d)}"></label>`).join(''); picker();
}
const choose = i => { if (i === slot) return; slot = i; $('names').querySelectorAll('.who').forEach((b, k) => b.classList.toggle('on', k === i)); picker(); };
$('names').addEventListener('click', e => { const b = e.target.closest('[data-who]'); if (b) { choose(+b.dataset.who); $('figs').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }); $('names').addEventListener('focusin', e => { if (e.target.dataset.n) choose(+e.target.dataset.n); }); $('names').addEventListener('input', picker);
$('count').onchange = nameInputs;
$('f-local').onsubmit = e => { e.preventDefault(); const n = [...$('names').querySelectorAll('input')].map((x, i) => net.cleanName(x.value) || `Agent ${i + 1}`); startLocal(R.newGame(n, rng, toks.slice(0, n.length)), true); };

function room(code) { roomCode = code; $('roomcode').textContent = code; $('lobby-main').hidden = true; $('lobby-room').hidden = false; $('b-start').hidden = mode !== 'host'; $('waiting').hidden = mode === 'host'; busyLobby(false); picker(); }
function seats(list) { if (list.length !== lobbySeats.length) sfx.play(list.length > lobbySeats.length ? 'join' : 'leave'); lobbySeats = list; $('seats').innerHTML = list.map((s, i) => `<li><span class="who" style="--c:${PLAYER_COLORS[i]}"><img src="${world.icons[s.tok]}" alt=""></span>${esc(s.name)}<small>${TOKENS[s.tok]}</small></li>`).join(''); $('b-start').disabled = list.length < 2; $('b-start').textContent = list.length < 2 ? 'Warte auf Mitspieler …' : `Mit ${list.length} Spielern starten`; picker(); }
const myName = () => { const n = net.cleanName($('name').value) || 'Agent'; store.set('name', n); return n; };
function begin(kind) { $('lobby-err').hidden = true; if (!window.Peer) { fail('Das Online-Modul konnte nicht geladen werden. Lade die Seite neu.'); return false; } mode = kind; busyLobby(true); return true; }
$('b-host').onclick = () => {
  if (!begin('host')) return; me = 0;
  link = net.host(myName(), myTok, { open: room, lobby: seats, action: applyAction, dm: postDm, error: fail, presence(i, on) { if (S?.players[i]) { sfx.play(on ? 'join' : 'leave'); S.players[i].on = on; S.log.unshift(`${S.players[i].name} ${on ? 'ist wieder da' : 'hat die Verbindung verloren'}.`); publish([]); } } });
};
$('f-online').onsubmit = e => {
  e.preventDefault(); const code = $('code').value.trim().toUpperCase(); if (!/^[A-Z0-9]{4}$/.test(code)) { sfx.play('error'); $('lobby-err').textContent = 'Der Raum-Code hat 4 Zeichen.'; $('lobby-err').hidden = false; return; }
  if (!begin('client')) return;
  link = net.join(code, myName(), myTok, {
    lobby: seats, error: m => { if (view) { $('net').textContent = m; $('net').hidden = false; } else fail(m); },
    dm: gotDm, tell, gag,
    seat(i) { me = i; if (!view) room(code); else render(); }, status(on) { if ($('net').hidden !== on) sfx.play(on ? 'join' : 'leave'); $('net').hidden = on; $('net').textContent = 'Verbindung zum Host verloren. Verbinde neu …'; },
    state(s, ev, full) { if (document.body.classList.contains('in-lobby')) { enterGame(); mail.open('chat-' + roomCode, !full); } receive(s, ev, full); },
  });
};
$('b-start').onclick = () => { const n = link.names(); if (n.length < 2) return; link.start(); S = R.newGame(n, rng, link.toks()); enterGame(); mail.open('chat-' + roomCode, true); publish([{ t: 'intro' }]); };
$('b-leave').onclick = () => { location.href = location.pathname; };
$('b-share').onclick = async () => { const url = `${location.origin}${location.pathname}?room=${roomCode}`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Operation Tel Aviv', url }); else { await navigator.clipboard.writeText(url); toast('Einladungslink kopiert'); } } catch (e) { if (e.name !== 'AbortError') prompt('Einladungslink:', url); } };
$('name').value = store.get('name') || ''; const inv = new URLSearchParams(location.search).get('room'); if (inv) { $('code').value = inv.slice(0, 4).toUpperCase(); $('name').focus(); }
const saved = store.get(SAVE); if (saved) { $('resume').hidden = false; $('resume').onclick = () => { try { startLocal(JSON.parse(saved)); } catch { store.del(SAVE); $('resume').hidden = true; } }; }
addEventListener('beforeunload', e => { if ((mode === 'host' || mode === 'client') && view && view.phase !== 'over') e.preventDefault(); });

// ---------- Start ----------
await Promise.all([loadLogo(), ...['400 20px Jost', '500 20px Jost', '600 20px Jost', '300 20px Lato', '400 20px Lato'].map(f => document.fonts.load(f).catch(() => {}))]);
try {
  world = new World($('stage'), { tags: $('tags'), mine: i => !!view && mine(i), onTile: id => { if (view && !busy) tileDialog(id); }, onPhone: i => { if (view && !document.body.classList.contains('intro')) phone.open(i); }, onWall: () => { if (view && !busy && !phone.isOpen) world.look(world.mode === 'wall' ? 'home' : 'wall', 3); } });
  world.onCard = () => render(); if (toks.indexOf(myTok) > 0) toks[toks.indexOf(myTok)] = toks[0]; toks[0] = myTok; nameInputs();
  window.__game = { world, get S() { return S; }, get view() { return view; }, get busy() { return busy; }, load(s, fresh) { startLocal(s, fresh); } };
  $('loading').remove();
} catch (e) { console.error(e); $('loading').textContent = 'Dein Browser kann keine 3D-Grafik (WebGL) anzeigen. Aktualisiere ihn oder schalte die Hardwarebeschleunigung ein.'; }
