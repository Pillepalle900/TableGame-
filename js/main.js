import { TILES, COLORS, GROUP_NAMES, PLAYER_COLORS, TOKENS, TOKEN_ICONS, tileInfo } from './data.js';
import * as R from './rules.js';
import * as net from './net.js';
import * as sfx from './audio.js';
import { World } from './world.js';

const $ = id => document.getElementById(id), dlg = $('dlg'), SAVE = 'geopolitik3d-local';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rng = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
let world, mode = null, me = -1, link = null, S = null, view = null; // S: Wahrheit (lokal/Host), view: was gerade gezeigt wird
let queue = [], busy = false, waiting = false, roomCode = '', tab = innerWidth > innerHeight ? 'deeds' : null;

const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* privater Modus */ } }, del(k) { try { localStorage.removeItem(k); } catch { /* s. o. */ } } };
const mine = i => mode === 'local' || i === me;
const dot = i => `<span class="dot" style="background:${PLAYER_COLORS[i]}"></span>`;
const swatch = id => (TILES[id].color ? COLORS[TILES[id].color] : '#54645f');
let toastT; function toast(m) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, 2600); }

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
  else applyAction(mode === 'host' ? me : a.t === 'reply' ? S.trade.to : S.cur, a);
}
function receive(state, ev, full) { waiting = false; if (full) queue = []; queue.push([state, ev]); if (!busy) drain(); }
async function drain() {
  busy = true;
  while (queue.length) {
    const [state, ev] = queue.shift();
    if (view && world.tokens.length && queue.length < 3 && !document.hidden) {
      render(); for (const e of ev) await animate(e, state);
    }
    view = state; world.sync(view);
  }
  busy = false; render();
}
async function animate(e, next) {
  if (e.t === 'roll') { world.active = e.p; await world.rollDice(e.d, e.seed); view.dice = e.d; render(); }
  else if (e.t === 'move') await world.moveToken(e.p, e.from, e.to, e.back);
  else if (e.t === 'jail') await world.jail(e.p);
  else if (e.t === 'card') await world.showCard(e.deck, e.i, mine(e.p) ? 15000 : 4500);
  else if (e.t === 'cash') { view.players[e.p].cash += e.n; sfx.play(e.n > 0 ? 'cash' : 'pay'); render(); }
  else if (e.t === 'buy' || e.t === 'deal') world.ping();
  else if (e.t === 'build') sfx.play('build');
  else if (e.t === 'dome') await world.dome();
  else if (e.t === 'flip') await world.flip(e.slot);
  else if (e.t === 'turn') { view.cur = e.p; world.active = e.p; world.ping(); }
  else if (e.t === 'bankrupt') { sfx.play('jail'); toast(`${next.players[e.p].name} ist bankrott`); }
  else if (e.t === 'win') sfx.play('win');
}
function enterGame() { document.body.classList.remove('in-lobby'); $('lobby-err').hidden = true; if (dlg.open) dlg.close(); setTab(tab); world.resize(); world.setView('overview'); }
function startLocal(state) { mode = 'local'; S = state; view = null; enterGame(); receive(structuredClone(S), []); store.set(SAVE, JSON.stringify(S)); }

// ---------- HUD ----------
function render() {
  if (!view) return;
  const v = view, p = v.players[v.cur], my = mine(v.cur), lock = busy || waiting || !!v.trade, t = tileInfo(p.pos, v.slot), H = $('turn');
  let hint = p.held ? `Asset Holding, Versuch ${p.tries + 1} von 3` : t.name, warn = false; const B = [];
  const btn = (a, label, on = true, cls = '') => B.push(`<button class="btn ${cls}" data-act="${a}" ${on && !lock ? '' : 'disabled'}>${label}</button>`);
  if (v.phase === 'over') { hint = 'Operation abgeschlossen.'; B.push('<button class="btn go full" data-act="lobby">Neues Spiel</button>'); }
  else if (!my) hint = v.players[v.cur].on ? `Am Zug auf ${t.name}` : 'Verbindung unterbrochen. Warten oder vom Host entfernen lassen.';
  else if (v.phase === 'debt') {
    const d = v.debts[0]; hint = `Du schuldest ${d.n}M (${esc(d.why)}). Dir fehlen ${d.n - p.cash}M: Verkaufe Bunker, verpfände Felder oder handle.`; warn = true;
    btn('trade', 'Handeln'); btn('bankrupt', 'Bankrott erklären', true, 'bad');
  } else {
    if (p.held && v.phase === 'roll') { btn('bail', `Kaution ${R.BAIL}M`, p.cash >= R.BAIL); btn('imm', `Immunität (${p.imm.length})`, p.imm.length > 0); }
    if (v.phase === 'roll' || v.again) btn('roll', v.again ? 'Pasch! Nochmal würfeln' : 'Würfeln', true, 'go full');
    if (v.phase === 'act' && !busy && ['street', 'station', 'utility'].includes(t.type) && !v.own[p.pos] && !p.held) btn('buy', `Kaufen für ${t.price}M`, R.canBuy(v), v.again ? 'full' : 'go full');
    btn('trade', 'Handeln', v.players.some(o => R.owned(v, o.id).length)); btn('end', 'Zug beenden', v.phase === 'act' && !v.again);
  }
  if (v.trade && v.phase !== 'over') hint = `Deal an ${v.players[v.trade.to].name} liegt auf dem Tisch …`;
  const name = v.phase === 'over' ? `${v.players[v.winner].name} gewinnt!` : mode !== 'local' && my ? 'Du bist dran' : p.name;
  H.innerHTML = `<h2>${dot(v.phase === 'over' ? v.winner : v.cur)}${esc(name)}<b>${v.dice ? `Wurf ${v.dice[0]} + ${v.dice[1]}` : ''}</b></h2><p class="${warn ? 'warn' : ''}">${warn ? hint : esc(hint)}</p><div class="acts">${B.join('')}</div>`;
  $('players').innerHTML = v.players.map((q, i) => `<div class="pl ${i === v.cur ? 'cur' : ''} ${q.out ? 'out' : ''}">${dot(i)}<span class="n">${TOKEN_ICONS[i]} ${esc(q.name)}${mode !== 'local' && i === me ? ' (du)' : ''}${q.held ? ' 🔒' : ''}</span><small>${TOKENS[i]}, ${R.owned(v, i).length} Felder${q.imm.length ? `, ${q.imm.length}× Immunität` : ''}</small>${!q.on && !q.out ? (mode === 'host' ? `<button class="btn bad kick" data-kick="${i}">Entfernen</button>` : '<small>offline</small>') : ''}<span class="c" title="War Chest">${q.cash}M</span></div>`).join('');
  const who = mode === 'local' ? v.cur : me, list = R.owned(v, who);
  $('deeds').innerHTML = list.length ? list.sort((a, b) => String(a.color ?? a.type).localeCompare(String(b.color ?? b.type))).map(x => { const o = v.own[x.id]; return `<button class="deed ${o.m ? 'm' : ''}" data-tile="${x.id}"><i style="background:${swatch(x.id)}"></i><span>${x.name}</span><span>${o.m ? 'verpfändet' : o.h === 5 ? 'Command HQ' : o.h ? `${o.h} Bunker` : ''}</span></button>`; }).join('') : '<p>Noch kein Besitz. Lande auf einem freien Feld und kaufe es.</p>';
  $('log').innerHTML = v.log.map(l => `<p>${esc(l)}</p>`).join('');
  if (dlg.open && dlg.dataset.k === 'tile') tileDialog(+dlg.dataset.id);
  tradeWatch();
}
function setTab(k) { tab = k; for (const n of ['deeds', 'log']) { $(n).classList.toggle('on', n === k); document.querySelector(`[data-tab=${n}]`).classList.toggle('on', n === k); } }

// ---------- Dossier eines Felds ----------
function show(kind, html) { dlg.dataset.k = kind; dlg.innerHTML = `<div class="dos">${html}</div>`; if (!dlg.open) dlg.showModal(); }
function tileDialog(id) {
  if (!view) return;
  const t = tileInfo(id, view.slot), o = view.own[id], who = view.cur, ok = mine(who) && !busy && !waiting && !view.trade && view.phase !== 'over', calm = view.phase !== 'debt';
  const rows = [], row = (a, b, now) => rows.push(`<tr class="${now ? 'now' : ''}"><td>${a}</td><td>${b}</td></tr>`);
  if (t.price) row('Kaufpreis', `${t.price}M`);
  if (t.price) row('Besitzer', o ? `${esc(view.players[o.o].name)}${o.m ? ' (verpfändet)' : ''}` : 'frei');
  if (t.type === 'street') {
    const full = o && R.ownsGroup(view, o.o, id); row('Miete', `${t.rents[0]}M`, o && !o.m && !o.h && !full); row('mit ganzer Farbgruppe', `${t.rents[0] * 2}M`, o && !o.m && !o.h && full);
    for (let h = 1; h <= 5; h++) row(h === 5 ? 'Command HQ' : `${h} Bunker`, `${t.rents[h]}M`, o?.h === h); row('Ausbau je Stufe', `${t.cost}M`);
  } else if (t.type === 'station') [25, 50, 100, 200].forEach((r, i) => row(`${i + 1} ${i ? 'Stationen' : 'Station'}`, `${r}M`));
  else if (t.type === 'utility') { row('1 Werk', '4 × Wurf'); row('2 Werke', '10 × Wurf'); } else if (t.amount) row('Zu zahlen', `${t.amount}M`);
  if (t.price) row('Pfandwert', `${R.mortgageValue(id)}M`);
  const B = [], b = (a, l, c = '') => B.push(`<button class="btn ${c}" data-act="${a}" data-id="${id}">${l}</button>`);
  if (ok && o?.o === who) {
    if (calm && R.canBuild(view, who, id)) b('build', `${o.h === 4 ? 'Command HQ' : 'Bunker'} bauen, ${t.cost}M`, 'go');
    if (R.canSell(view, who, id)) b('sell', `Zurückbauen, +${t.cost / 2}M`);
    if (R.canMortgage(view, who, id)) b('mortgage', `Verpfänden, +${R.mortgageValue(id)}M`);
    if (calm && R.canRedeem(view, who, id)) b('redeem', `Auslösen, ${R.redeemCost(id)}M`);
  }
  const c = t.color ? COLORS[t.color] : ''; dlg.dataset.id = id;
  show('tile', `<header class="${['yellow', 'lightblue', 'orange'].includes(t.color) ? 'lite' : ''}" style="${c ? `background:${c}` : ''}"><h3>${t.name}</h3>${t.sub ? t.sub : t.color ? `Gruppe ${GROUP_NAMES[t.color]}` : ''}</header><div class="b"><p class="note">${t.note}</p><table>${rows.join('')}</table><div class="acts">${B.join('')}<button class="btn full" data-act="close">Schließen</button></div></div>`);
}

// ---------- Handel ----------
let draft = null, seenTrade = false;
function tradeDialog() {
  const from = view.cur, others = view.players.filter(p => !p.out && p.id !== from); draft ??= { to: others[0].id }; if (!others.some(o => o.id === draft.to)) draft.to = others[0].id;
  const col = (p, k, cashK, label) => { const l = R.owned(view, p).filter(t => R.canTradeTile(view, p, t.id)); return `<div><h4>${label}</h4><div class="list">${l.map(t => `<label><input type="checkbox" data-k="${k}" value="${t.id}"><i style="background:${swatch(t.id)}"></i>${t.name}${view.own[t.id].m ? ' (Pfand)' : ''}</label>`).join('') || 'Keine tauschbaren Felder'}</div><label class="cashrow">Geld (max. ${view.players[p].cash}M)<input type="number" inputmode="numeric" min="0" max="${view.players[p].cash}" value="0" data-k="${cashK}"></label></div>`; };
  show('trade', `<header><h3>Deal anbieten</h3></header><div class="b"><select id="tr-to" aria-label="Handelspartner">${others.map(o => `<option value="${o.id}" ${o.id === draft.to ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select><div class="tr">${col(from, 'give', 'pay', 'Du gibst')}${col(draft.to, 'get', 'ask', 'Du bekommst')}</div><div class="acts"><button class="btn" data-act="close">Abbrechen</button><button class="btn go" data-act="offer">Anbieten</button></div></div>`);
}
function sendOffer() {
  const ids = k => [...dlg.querySelectorAll(`[data-k=${k}]:checked`)].map(x => +x.value), num = k => Math.max(0, Math.floor(+dlg.querySelector(`[data-k=${k}]`).value || 0));
  const deal = { to: draft.to, give: ids('give'), get: ids('get'), pay: num('pay'), ask: num('ask') };
  if (!R.tradeValid(view, view.cur, deal)) return toast(deal.give.length + deal.get.length ? 'So viel Geld ist nicht da.' : 'Wähle mindestens ein Feld aus.');
  dlg.close(); send({ t: 'trade', deal });
}
function tradeWatch() {
  const d = view.trade; if (!d || busy) { if (!d && seenTrade) { seenTrade = false; if (dlg.open && dlg.dataset.k === 'offer') dlg.close(); } return; }
  if (seenTrade) return; const answer = mine(d.to), owner = mine(d.from); if (!answer && !owner) return; seenTrade = true;
  const list = (ids, n) => `<ul>${ids.map(i => `<li><i style="background:${swatch(i)}"></i>${TILES[i].name}</li>`).join('')}${n ? `<li><b>${n}M</b></li>` : ''}${!ids.length && !n ? '<li>nichts</li>' : ''}</ul>`, A = esc(view.players[d.from].name), Z = esc(view.players[d.to].name);
  show('offer', `<header><h3>${answer ? `Angebot an ${Z}` : 'Angebot gesendet'}</h3></header><div class="b"><div class="tr"><div><h4>${A} gibt</h4>${list(d.give, d.pay)}</div><div><h4>${Z} gibt</h4>${list(d.get, d.ask)}</div></div><div class="acts">${answer ? `<button class="btn" data-act="no">Ablehnen</button><button class="btn go" data-act="yes">Annehmen</button>` : '<button class="btn full" data-act="cancel">Zurückziehen</button>'}</div></div>`);
}

// ---------- Eingaben ----------
document.addEventListener('pointerdown', sfx.unlock); document.addEventListener('keydown', sfx.unlock); document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target === dlg && dlg.dataset.k !== 'offer') dlg.close(); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id !== undefined ? +b.dataset.id : undefined;
  if (b.dataset.view) world.setView(b.dataset.view);
  else if (b.dataset.tab) { setTab(tab === b.dataset.tab && matchMedia('(orientation: portrait)').matches ? null : b.dataset.tab); }
  else if (b.dataset.tile) tileDialog(+b.dataset.tile);
  else if (b.dataset.kick) confirmDlg(`${view.players[+b.dataset.kick].name} aus dem Spiel nehmen? Der Besitz geht an die Bank.`, 'Entfernen', () => applyAction(-1, { t: 'retire', p: +b.dataset.kick }));
  else if (a === 'close') dlg.close(); else if (a === 'trade') tradeDialog(); else if (a === 'offer') sendOffer();
  else if (a === 'yes' || a === 'no') send({ t: 'reply', yes: a === 'yes' }); else if (a === 'lobby') location.href = location.pathname;
  else if (a === 'bankrupt') confirmDlg('Wirklich Bankrott erklären? Damit scheidest du aus.', 'Bankrott erklären', () => send({ t: 'bankrupt' }));
  else if (a === 'confirm') { const f = pending; pending = null; dlg.close(); f?.(); }
  else if (a) send(id === undefined ? { t: a } : { t: a, id });
});
let pending = null; function confirmDlg(text, label, fn) { pending = fn; show('confirm', `<div class="b"><p class="note">${esc(text)}</p><div class="acts"><button class="btn" data-act="close">Abbrechen</button><button class="btn bad" data-act="confirm">${label}</button></div></div>`); }
dlg.addEventListener('cancel', e => { if (dlg.dataset.k === 'offer') e.preventDefault(); });
dlg.addEventListener('change', e => { if (e.target.id === 'tr-to') { draft.to = +e.target.value; tradeDialog(); } });
const muteLabel = () => { $('mute').textContent = sfx.isMuted() ? 'Ton aus' : 'Ton an'; $('mute').setAttribute('aria-pressed', !sfx.isMuted()); }; $('mute').onclick = () => { sfx.setMuted(!sfx.isMuted()); muteLabel(); }; muteLabel();

// ---------- Lobby ----------
const fail = m => { $('lobby-err').textContent = m; $('lobby-err').hidden = false; $('lobby-main').hidden = false; $('lobby-room').hidden = true; link?.close(); link = null; mode = null; busyLobby(false); };
const busyLobby = on => { $('b-host').disabled = on; $('f-online').querySelector('.btn:not(#b-host)').disabled = on; $('b-host').textContent = on ? 'Verbinde …' : 'Raum erstellen'; };
function room(code) { roomCode = code; $('roomcode').textContent = code; $('lobby-main').hidden = true; $('lobby-room').hidden = false; $('b-start').hidden = mode !== 'host'; $('waiting').hidden = mode === 'host'; busyLobby(false); }
function seats(list) { $('seats').innerHTML = list.map((s, i) => `<li>${dot(i)}${TOKEN_ICONS[i]} ${esc(s.name)}</li>`).join(''); $('b-start').disabled = list.length < 2; $('b-start').textContent = list.length < 2 ? 'Warte auf Mitspieler …' : `Mit ${list.length} Spielern starten`; }
const myName = () => { const n = net.cleanName($('name').value) || 'Agent'; store.set('name', n); return n; };
function begin(kind) { $('lobby-err').hidden = true; if (!window.Peer) { fail('Das Online-Modul konnte nicht geladen werden. Lade die Seite neu.'); return false; } mode = kind; busyLobby(true); return true; }
$('b-host').onclick = () => {
  if (!begin('host')) return; me = 0;
  link = net.host(myName(), { open: room, lobby: seats, action: applyAction, error: fail, presence(i, on) { if (S?.players[i]) { S.players[i].on = on; S.log.unshift(`${S.players[i].name} ${on ? 'ist wieder da' : 'hat die Verbindung verloren'}.`); publish([]); } } });
};
$('f-online').onsubmit = e => {
  e.preventDefault(); const code = $('code').value.trim().toUpperCase(); if (!/^[A-Z0-9]{4}$/.test(code)) { $('lobby-err').textContent = 'Der Raum-Code hat 4 Zeichen.'; $('lobby-err').hidden = false; return; }
  if (!begin('client')) return;
  link = net.join(code, myName(), {
    lobby: seats, error: m => { if (view) { $('net').textContent = m; $('net').hidden = false; } else fail(m); },
    seat(i) { me = i; if (!view) room(code); else render(); }, status(on) { $('net').hidden = on; $('net').textContent = 'Verbindung zum Host verloren. Verbinde neu …'; },
    state(s, ev, full) { if (document.body.classList.contains('in-lobby')) enterGame(); receive(s, ev, full); },
  });
};
$('b-start').onclick = () => { const n = link.names(); if (n.length < 2) return; link.start(); S = R.newGame(n, rng); enterGame(); publish([]); };
$('b-leave').onclick = () => { location.href = location.pathname; };
$('b-share').onclick = async () => { const url = `${location.origin}${location.pathname}?room=${roomCode}`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'Monopoly: Geopolitik Edition', url }); else { await navigator.clipboard.writeText(url); toast('Einladungslink kopiert'); } } catch (e) { if (e.name !== 'AbortError') prompt('Einladungslink:', url); } };
const defaults = ['Anna', 'Ben', 'Clara', 'David', 'Ella', 'Finn'];
const nameInputs = () => { const old = [...$('names').querySelectorAll('input')].map(i => i.value); $('names').innerHTML = defaults.slice(0, +$('count').value).map((n, i) => `<label>${dot(i)}<input maxlength="14" aria-label="Name Spieler ${i + 1}" value="${esc(old[i] ?? n)}"></label>`).join(''); };
$('count').onchange = nameInputs; nameInputs();
$('f-local').onsubmit = e => { e.preventDefault(); startLocal(R.newGame([...$('names').querySelectorAll('input')].map((x, i) => net.cleanName(x.value) || `Agent ${i + 1}`), rng)); };
$('name').value = store.get('name') || ''; const inv = new URLSearchParams(location.search).get('room'); if (inv) { $('code').value = inv.slice(0, 4).toUpperCase(); $('name').focus(); }
const saved = store.get(SAVE); if (saved) { $('resume').hidden = false; $('resume').onclick = () => { try { startLocal(JSON.parse(saved)); } catch { store.del(SAVE); $('resume').hidden = true; } }; }
addEventListener('beforeunload', e => { if ((mode === 'host' || mode === 'client') && view && view.phase !== 'over') e.preventDefault(); });

// ---------- Start ----------
const photo = new Image(); photo.src = 'tel-aviv.jpg';
await Promise.all([photo.decode().catch(() => {}), ...['500 20px "Barlow Condensed"', '700 20px "Barlow Condensed"', '20px "Special Elite"'].map(f => document.fonts.load(f).catch(() => {}))]);
try {
  world = new World($('stage'), { photo: photo.naturalWidth ? photo : null, onTile: tileDialog });
  world.onView = v => document.querySelectorAll('#cams [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v)); world.onView('overview');
  world.onCard = on => { $('cardhint').hidden = !on; };
  window.__game = { world, get S() { return S; }, get view() { return view; }, get busy() { return busy; }, load(s) { startLocal(s); } };
  $('loading').remove();
} catch (e) { console.error(e); $('loading').textContent = 'Dein Browser kann keine 3D-Grafik (WebGL) anzeigen. Aktualisiere ihn oder schalte die Hardwarebeschleunigung ein.'; }
