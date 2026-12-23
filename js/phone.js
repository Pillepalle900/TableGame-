// Bedienoberfläche des Smartphones: News, Markt, Portfolio und private Nachrichten. Zeigt nur an und meldet Aufträge weiter.
import { ASSETS, SECTORS, HIST, change, cost, proceeds, held, portfolio, worth, gain } from './market.js';
import { TONES, de, pct, tint } from './gadgets.js';
import { spendable, canOrder } from './rules.js';
import { MAX_TEXT } from './messages.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), int = n => n.toLocaleString('de-DE'), signed = n => `${n > 0 ? '▲ +' : n < 0 ? '▼ −' : ''}${int(Math.abs(n))}`;
const ICON = { news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z M17 9h3v8a2 2 0 0 1-2 2 M7.500 9h6 M7.500 12.500h6 M7.500 16h4"/>', market: '<path d="m3 17 5.500-6 4 3.500L21 6 M15.500 6H21v5.500"/>', depot: '<path d="M3.500 8h17v11.500h-17z M9 8V5h6v3 M3.500 13h17"/>', dm: '<path d="M4 5h16v11.500h-8.500L7 20.500v-4H4z M8.500 10.800h.01M12 10.800h.01M15.500 10.800h.01"/>', lock: '<rect x="5" y="10.500" width="14" height="10" rx="2"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/>' };
const TABS = [['news', 'News'], ['market', 'Markt'], ['depot', 'Portfolio'], ['dm', 'Chat']];
const glyph = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`, clock = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const points = (h, w, ht, p = 2) => { const a = Math.min(...h), k = Math.max(...h) - a || 1; return h.map((v, i) => [p + i / (h.length - 1) * (w - 2 * p), ht - p - (v - a) / k * (ht - 2 * p)]); };
const spark = (h, c) => `<svg class="spark" viewBox="0 0 72 26" aria-hidden="true"><polyline points="${points(h, 72, 26).map(p => p.map(x => x.toFixed(1)).join()).join(' ')}" stroke="${tint(c)}"/></svg>`;

export class Phone {
  // get() → { S, local, icon(tok) }; order(wer, Wert, Anteile); opened(wer), closed(), seen()
  constructor(el, on) { Object.assign(this, { el, on, who: null, tab: 'news', sel: null, qty: 1, seenId: 1, freshId: 1, pending: 0, peer: null, trust: null });
    el.addEventListener('submit', e => { e.preventDefault(); this.#send(); }); el.addEventListener('input', () => this.on.keys(this.who));
    window.visualViewport?.addEventListener('resize', () => { const v = window.visualViewport; el.style.setProperty('--kb', `${Math.max(0, innerHeight - v.height - v.offsetTop)}px`); });
    el.addEventListener('click', e => this.#click(e)); el.addEventListener('pointermove', e => this.#hover(e)); el.addEventListener('pointerout', e => { if (e.target.closest('.plot')) this.#hover(null); }); }
  get isOpen() { return this.who !== null; }
  unread(S) { return S.market.feed.filter(n => n.id > this.seenId).length; }
  reset() { this.seenId = this.freshId = 1; this.sel = this.peer = this.trust = null; this.tab = 'news'; }
  open(who, tab) { const S = this.on.get().S; if (!S || !S.players[who] || S.players[who].out) return; if (tab) this.tab = tab; else if (this.on.mail.unread(who)) this.tab = 'dm'; else if (this.unread(S)) this.tab = 'news'; if (this.who === who) return this.update(); this.peer = this.trust = null; this.freshId = this.seenId; const was = this.isOpen; this.who = who; this.el.hidden = false; document.body.classList.add('phone-open'); this.el.innerHTML = ''; this.update(); if (!was) this.el.focus({ preventScroll: true }); this.on.opened(who); }
  close() { if (!this.isOpen) return; this.who = this.peer = this.trust = null; this.el.innerHTML = ''; this.el.hidden = true; document.body.classList.remove('phone-open'); this.on.closed(); }
  settle() { clearTimeout(this.pending); this.pending = 0; }
  wait() { this.settle(); this.pending = setTimeout(() => { this.pending = 0; this.update(); }, 4000); this.update(); }
  update() {
    if (!this.isOpen) return; const { S, local, icon } = this.on.get(), p = S.players[this.who]; if (p.out || S.phase === 'over') return this.close(); const M = S.market;
    if (this.tab === 'news') { this.seenId = M.seq; this.on.seen(); }
    const fresh = this.tab !== 'news' ? this.unread(S) : 0, mail = this.on.mail, body = this.tab === 'dm' ? this.#chat(S, local, icon) : this.tab === 'news' ? this.#news(M) : this.tab === 'market' ? this.#market(S, p) : this.#depot(S, p);
    if (!this.el.firstChild) this.el.innerHTML = '<header></header><section tabindex="-1"></section><nav aria-label="Bereiche"></nav>'; const [H, B, N] = this.el.children, put = (e, h) => { if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } };
    put(H, `<div class="top"><b>${esc(p.name)}</b><span>Guthaben ${int(p.cash)}</span><button data-ph="close" aria-label="Handy weglegen">✕</button></div>${local ? `<div class="who-row">${S.players.map((q, i) => (q.out ? '' : `<button data-ph="who" data-v="${i}" class="${i === this.who ? 'on' : ''}" aria-label="Handy von ${esc(q.name)}${mail.unread(i) ? ', neue private Nachricht' : ''}">${mail.unread(i) ? '<i></i>' : ''}<img src="${icon(q.tok)}" alt=""></button>`)).join('')}</div>` : ''}`);
    const at = B.dataset.tab === this.tab ? B.scrollTop : 0, focus = this.el.contains(document.activeElement) && document.activeElement.dataset.ph ? [document.activeElement.dataset.ph, document.activeElement.dataset.v] : null; B.dataset.tab = this.tab; put(B, body); B.scrollTop = at; if (this.tab === 'dm') this.#fill();
    put(N, TABS.map(([k, l]) => `<button data-ph="tab" data-v="${k}" class="${k === this.tab ? 'on' : ''}" aria-pressed="${k === this.tab}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${l}${k === 'news' && fresh ? `<i>${fresh}</i>` : k === 'dm' && mail.unread(this.who) ? `<i>${mail.unread(this.who)}</i>` : ''}</button>`).join(''));
    if (focus && !this.el.contains(document.activeElement)) (this.el.querySelector(`[data-ph="${focus[0]}"]${focus[1] ? `[data-v="${focus[1]}"]` : ''}:not(:disabled)`) ?? this.el).focus({ preventScroll: true });
  }
  // Private Nachrichten. An einem gemeinsamen Gerät muss der Besitzer des Handys den Inhalt erst freigeben.
  #chat(S, local, icon) {
    const me = this.who, p = S.players[me], mail = this.on.mail; if (local && this.trust !== me) return `<div class="none lock">${glyph('lock')}<p><b>Private Nachrichten von ${esc(p.name)}</b></p><p>Alle anderen schauen kurz weg.</p><button data-ph="trust">Ich bin ${esc(p.name)}</button></div>`;
    if (this.peer !== null && S.players[this.peer]?.out) this.peer = null; const face = q => `<img src="${icon(q.tok)}" alt="">`;
    if (this.peer === null) return `<ul class="people">${S.players.filter(q => !q.out && q.id !== me).map(q => { const l = mail.thread(me, q.id).at(-1), n = mail.unread(me, q.id); return `<li><button data-ph="peer" data-v="${q.id}" aria-label="Chat mit ${esc(q.name)}${n ? `, ${n} ungelesen` : ''}">${face(q)}<span><b>${esc(q.name)}</b><small>${l ? `${l.from === me ? 'Du: ' : ''}${esc(l.m)}` : 'Schreib die erste Nachricht'}</small></span>${n ? `<i>${n}</i>` : ''}</button></li>`; }).join('')}</ul><p class="legal">Nur ihr zwei könnt den Text lesen. Am Tisch sieht man aber, dass du tippst.</p>`;
    const q = S.players[this.peer]; return `<div class="talk"><div class="head"><button data-ph="peer" data-v="" aria-label="Zurück zur Liste">‹</button>${face(q)}<b>${esc(q.name)}</b>${q.on ? '' : '<small>offline</small>'}</div><div class="chat" role="log" aria-label="Verlauf mit ${esc(q.name)}"></div><form><input name="m" maxlength="${MAX_TEXT}" autocomplete="off" enterkeyhint="send" placeholder="Nachricht an ${esc(q.name)}" aria-label="Nachricht an ${esc(q.name)}"><button data-ph="send" aria-label="Senden"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20.500 4.500 15 20l-3.500-6.500z M11.500 13.500 20.500 4.500"/></svg></button></form></div>`;
  }
  // Der Verlauf wird getrennt vom Eingabefeld erneuert, damit beim Tippen nichts verloren geht
  #fill() {
    const box = this.el.querySelector('.chat'); if (!box || this.peer === null) return; const l = this.on.mail.thread(this.who, this.peer), h = l.map(x => `<p class="${x.from === this.who ? 'me' : ''}">${esc(x.m)}<small>${clock(x.at)}</small></p>`).join('') || '<div class="none"><p>Noch keine Nachrichten.</p></div>';
    if (box.dataset.h !== h) { box.innerHTML = h; box.dataset.h = h; box.scrollTop = box.scrollHeight; } if (this.on.mail.seen(this.who, this.peer)) { this.on.seen(); this.update(); }
  }
  #send() { const f = this.el.querySelector('.talk input'); if (!f || this.peer === null || !f.value.trim()) return; if (this.on.dm(this.who, this.peer, f.value)) f.value = ''; f.focus(); }
  #news(M) {
    return `<ol class="feed">${M.feed.map(n => { const one = n.fx.length === 1, fx = n.lvl === 'major' ? n.fx.filter(f => f[0] !== 'GOLD') : n.fx, big = fx.length ? fx.reduce((a, [, k]) => a + k, 0) / fx.length : 0; return `<li class="${n.lvl} ${n.id > this.freshId ? 'fresh' : ''}"><u style="background:${TONES[n.tone]}"></u><div><b>${esc(n.h)}</b><p>${esc(n.d)}</p><small>Runde ${n.r} · ${n.tone === 'rumor' ? 'Gerücht · ' : ''}${one ? `<a role="button" tabindex="0" data-ph="go" data-v="${n.tag}">${n.tag}</a>` : esc(n.tag)}${n.fx.length ? ` <em style="color:${tint(big)}">${pct(big)}</em>` : ''}</small></div></li>`; }).join('')}</ol><p class="legal">Alle Meldungen sind erfunden. Keine Anlageberatung.</p>`;
  }
  #row(S, p, a, right) {
    const M = S.market, c = change(M, a.s), on = this.sel === a.s;
    return `<li class="${on ? 'on' : ''}"><button class="asset" data-ph="sel" data-v="${a.s}" aria-expanded="${on}"><span><b>${a.s}</b><small>${esc(a.n)}</small></span>${spark(M.hist[a.s], c)}${right ?? `<span class="r"><b>${de(M.px[a.s])}</b><small style="color:${tint(c)}">${pct(c)}</small></span>`}</button>${on ? this.#ticket(S, p, a) : ''}</li>`;
  }
  // Aufgeklappter Wert: Verlauf, Bestand, Kauf und Verkauf
  #ticket(S, p, a) {
    const M = S.market, h = M.hist[a.s], c = change(M, a.s), n = this.qty, own = held(p, a.s), buy = cost(M, a.s, n), free = spendable(S, this.who), P = points(h, 300, 84, 6), wait = !!this.pending, x = own ? portfolio(M, p).find(o => o.a === a) : null;
    const why = S.phase === 'debt' && S.cur === this.who ? 'Erst Schulden begleichen, dann kaufen.' : buy > free ? `Für ${n} Anteil${n > 1 ? 'e' : ''} fehlen dir ${int(buy - free)}.` : '';
    return `<div class="ticket"><div class="plot" data-s="${a.s}"><svg viewBox="0 0 300 84" preserveAspectRatio="none" role="img" aria-label="Kursverlauf ${a.n}: von ${de(h[0])} auf ${de(M.px[a.s])}"><polyline points="${P.map(q => q.map(v => v.toFixed(1)).join()).join(' ')}" stroke="${tint(c)}"/><line y1="0" y2="84" hidden/></svg><p><span>Tief ${de(Math.min(...h))}</span><output>Letzte ${HIST} Züge</output><span>Hoch ${de(Math.max(...h))}</span></p></div>
      <p class="own">${x ? `${own} Anteil${own > 1 ? 'e' : ''}, Ø ${de(x.avg)} · <em style="color:${tint(x.gain)}">${signed(x.gain)}</em>` : 'Noch nicht im Portfolio'}${a.div ? ` · Dividende ${a.div} je Anteil bei GO` : ''}</p>
      <div class="qty"><button data-ph="qty" data-v="-1" aria-label="Weniger" ${n > 1 ? '' : 'disabled'}>−</button><output aria-label="Anzahl">${n}</output><button data-ph="qty" data-v="1" aria-label="Mehr">+</button><button data-ph="qty" data-v="5" aria-label="Fünf mehr">+5</button><button data-ph="max" data-v="${this.tab === 'depot' ? 'sell' : 'buy'}">${this.tab === 'depot' ? 'Alle' : 'Max'}</button></div>
      <div class="go"><button class="buy" data-ph="buy" ${!wait && canOrder(S, this.who, a.s, n) ? '' : 'disabled'}>Kaufen<small>${int(buy)}</small></button><button class="sell" data-ph="sell" ${!wait && canOrder(S, this.who, a.s, -n) ? '' : 'disabled'}>Verkaufen<small>${int(proceeds(M, a.s, n))}</small></button></div>${why ? `<p class="why">${why}</p>` : ''}</div>`;
  }
  #market(S, p) { return Object.entries(SECTORS).map(([k, l]) => `<h3>${esc(l)}</h3><ul>${ASSETS.filter(a => a.sec === k).map(a => this.#row(S, p, a)).join('')}</ul>`).join('') + `<p class="legal">Veränderung über die letzten ${HIST} Züge.</p>`; }
  #depot(S, p) {
    const l = portfolio(S.market, p), g = gain(S.market, p); if (!l.length) return '<div class="none"><p>Noch keine Anteile.</p><button data-ph="tab" data-v="market">Zum Markt</button></div>';
    return `<div class="sum"><small>Portfoliowert</small><b>${int(worth(S.market, p))}</b><em style="color:${tint(g)}">${signed(g)} Gewinn/Verlust</em></div><ul>${l.map(x => this.#row(S, p, x.a, `<span class="r"><b>${int(x.now)}</b><small style="color:${tint(x.gain)}">${signed(x.gain)}</small></span>`)).join('')}</ul>`;
  }
  #click(e) {
    const b = e.target.closest('[data-ph]'); if (!b || b.disabled) return; const k = b.dataset.ph, v = b.dataset.v, S = this.on.get().S, p = S.players[this.who];
    if (k === 'close') return this.close(); if (k === 'who') return this.open(+v, this.tab);
    if (k === 'send') return; if (k === 'trust') this.trust = this.who; else if (k === 'peer') { this.peer = v === '' ? null : +v; this.update(); if (this.peer !== null && matchMedia('(pointer: fine)').matches) this.el.querySelector('.talk input')?.focus(); return; }
    if (k === 'tab') { this.tab = v; this.sel = this.peer = null; this.freshId = v === 'news' ? this.seenId : this.freshId; }
    else if (k === 'sel') { this.sel = this.sel === v ? null : v; this.qty = 1; } else if (k === 'go') { this.tab = 'market'; this.sel = v; this.qty = 1; }
    else if (k === 'qty') this.qty = Math.min(999, Math.max(1, this.qty + +v));
    else if (k === 'max') { if (v === 'sell') this.qty = Math.max(1, held(p, this.sel)); else { let n = Math.min(999, Math.floor(spendable(S, this.who) / S.market.px[this.sel])); while (n > 1 && !canOrder(S, this.who, this.sel, n)) n--; this.qty = Math.max(1, n); } }
    else if (k === 'buy' || k === 'sell') return this.on.order(this.who, this.sel, k === 'buy' ? this.qty : -this.qty);
    this.update(); if (k === 'go') this.el.querySelector('li.on')?.scrollIntoView({ block: 'center' }); else if (k === 'sel') this.el.querySelector('li.on')?.scrollIntoView({ block: 'nearest' });
  }
  // Kurs an der Zeigerstelle ablesen
  #hover(e) {
    const p = e?.target.closest('.plot') ?? (e ? null : this.el.querySelector('.plot')); if (!p) return; const L = p.querySelector('line'), O = p.querySelector('output'); if (!e) { L.setAttribute('hidden', ''); O.textContent = `Letzte ${HIST} Züge`; return; }
    const h = this.on.get().S.market.hist[p.dataset.s], r = p.getBoundingClientRect(), i = Math.max(0, Math.min(h.length - 1, Math.round((e.clientX - r.left) / r.width * (h.length - 1)))), x = 6 + i / (h.length - 1) * 288, ago = h.length - 1 - i; L.removeAttribute('hidden'); L.setAttribute('x1', x); L.setAttribute('x2', x); O.textContent = `${ago ? `vor ${ago} Z${ago > 1 ? 'ügen' : 'ug'}` : 'jetzt'}: ${de(h[i])}`;
  }
}
