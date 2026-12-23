// Online-Spiel über PeerJS (WebRTC). Der Host rechnet, Gäste schicken nur Wünsche.
const PREFIX = 'operation-telaviv-', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const MAX = 6, TOKS = 10;
export const cleanName = n => String(n ?? '').replace(/[<>&"'`]/g, '').trim().slice(0, 14);
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => ABC[b % ABC.length]).join('');
const reason = e => ({ 'peer-unavailable': 'Diesen Raum gibt es nicht. Prüfe den Code, und ob der Host die Seite noch offen hat.', network: 'Keine Verbindung zum Vermittlungsserver. Prüfe dein Internet.', 'server-error': 'Der Vermittlungsserver antwortet gerade nicht. Versuch es gleich noch einmal.', 'browser-incompatible': 'Dieser Browser unterstützt kein Online-Spiel (WebRTC).' }[e?.type] || `Verbindungsfehler (${e?.type || 'unbekannt'}).`);

// cb: open(code), lobby(seats), action(seat, a), dm(seat, an, text), presence(seat, on), error(text)
export function host(name, tok, cb) {
  const seats = [{ name, key: 'host', on: true, tok }]; let peer, started = false, snapshot = null, dead = false;
  const tx = (c, m) => { if (c?.open) c.send(m); };
  const pub = () => seats.map(s => ({ name: s.name, on: s.on, tok: s.tok }));
  const all = m => seats.forEach(s => tx(s.conn, m));
  const lobby = () => { all({ t: 'lobby', seats: pub() }); seats.forEach((s, i) => tx(s.conn, { t: 'seat', i })); cb.lobby(pub()); };
  // Jede Figur gibt es nur einmal: belegte Wünsche werden abgelehnt, neue Gäste bekommen sonst die erste freie.
  const free = t => Number.isInteger(t) && t >= 0 && t < TOKS && !seats.some(s => s.tok === t);
  const pick = (s, t) => { if (s && !started && free(t)) { s.tok = t; lobby(); } };
  const lost = s => { const i = seats.indexOf(s); if (i < 0 || !s.on) return; s.on = false; if (started) cb.presence(i, false); else { seats.splice(i, 1); lobby(); } };
  // Private Nachrichten gehen nur an ihren Empfänger; wer gerade offline ist, bekommt sie beim Wiederkommen.
  const post = s => { if (s.conn?.open && s.on) for (const m of (s.mail ?? []).splice(0)) tx(s.conn, { t: 'dm', m }); };
  function open(tries) {
    const code = newCode(); let up = false; peer = new window.Peer(PREFIX + code);
    peer.on('open', () => { if (!up) { up = true; cb.open(code); lobby(); } });
    peer.on('disconnected', () => { if (!dead) setTimeout(() => { if (!dead && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 1500); });
    peer.on('error', e => { if (e.type === 'unavailable-id' && !up && tries) { peer.destroy(); open(tries - 1); } else if (!up) cb.error(reason(e)); });
    peer.on('connection', c => {
      let me = null;
      c.on('data', m => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'hello' && !me) {
          const key = String(m.key || '').slice(0, 40); me = seats.find(s => s.key === key && key !== 'host');
          if (me) { const old = me.conn; me.conn = c; if (old && old !== c) old.close(); }
          else if (started) return tx(c, { t: 'no', why: 'Das Spiel läuft schon.' });
          else if (seats.length >= MAX) return tx(c, { t: 'no', why: `Der Raum ist voll (${MAX} Spieler).` });
          else if (!key) return;
          else seats.push(me = { name: cleanName(m.name) || `Agent ${seats.length + 1}`, key, conn: c, tok: free(m.tok) ? m.tok : [...Array(TOKS).keys()].find(free) });
          const back = !me.on; me.on = true; me.seen = Date.now(); const i = seats.indexOf(me);
          tx(c, { t: 'seat', i });
          if (started) { if (back) cb.presence(i, true); tx(c, { t: 'state', S: snapshot, ev: [], full: true }); post(me); } else lobby();
        } else if (me && me.conn === c) {
          const back = !me.on; me.seen = Date.now(); if (back) { me.on = true; if (started) cb.presence(seats.indexOf(me), true); }
          if (m.t === 'tok') pick(me, m.tok);
          if (m.t === 'act' && started && m.a && typeof m.a === 'object') cb.action(seats.indexOf(me), m.a);
          if (m.t === 'dm' && started) cb.dm(seats.indexOf(me), m.to, m.m);
          if (back) post(me);
        }
      });
      c.on('close', () => { if (me && me.conn === c) lost(me); });
    });
  }
  open(4);
  const beat = setInterval(() => { all({ t: 'ping' }); seats.forEach(s => { if (s.conn && s.on && Date.now() - s.seen > 20000) lost(s); }); }, 4000);
  return {
    names: () => seats.map(s => s.name), toks: () => seats.map(s => s.tok), pick: t => pick(seats[0], t), start() { started = true; },
    state(S, ev) { snapshot = { ...S, decks: undefined }; all({ t: 'state', S: snapshot, ev }); }, // Kartenreihenfolge bleibt beim Host
    dm(i, m) { const s = seats[i]; if (!s) return; s.mail = [...(s.mail ?? []), m].slice(-50); post(s); },
    gag(k, who) { all({ t: 'gag', k, who }); }, // kleine Randszene, reine Kulisse
    tell(from, to) { all({ t: 'tell', from, to }); }, // für alle sichtbar ist nur, dass jemand schreibt, nie was
    close() { dead = true; clearInterval(beat); peer.destroy(); },
  };
}

// cb: lobby(seats), seat(i), state(S, ev, full), dm(nachricht), tell(von, an), gag(name, figuren), status(online), error(text)
export function join(code, name, tok, cb) {
  let key = sessionStorage.getItem('seat-' + code); if (!key) { key = crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now(); sessionStorage.setItem('seat-' + code, key); }
  let peer, conn, seen = 0, dead = false, joined = false, timer;
  const retry = () => { if (dead || timer) return; cb.status(false); timer = setTimeout(() => { timer = null; connect(); }, 2500); };
  function connect() {
    if (dead) return; peer?.destroy(); const p = peer = new window.Peer();
    p.on('error', e => { if (p !== peer || dead) return; if (joined) retry(); else { dead = true; p.destroy(); cb.error(reason(e)); } });
    p.on('open', () => {
      if (p !== peer) return; const c = conn = p.connect(PREFIX + code, { reliable: true }); seen = Date.now();
      c.on('open', () => c.send({ t: 'hello', key, name, tok }));
      c.on('data', m => {
        if (c !== conn) return; seen = Date.now();
        if (m.t === 'no') { dead = true; p.destroy(); return cb.error(m.why); }
        if (m.t === 'seat') { joined = true; cb.status(true); cb.seat(m.i); }
        else if (m.t === 'lobby') cb.lobby(m.seats); else if (m.t === 'state') cb.state(m.S, m.ev, m.full); else if (m.t === 'dm') cb.dm(m.m); else if (m.t === 'tell') cb.tell(m.from, m.to); else if (m.t === 'gag') cb.gag(m.k, m.who);
      });
      c.on('close', () => { if (c === conn) retry(); });
    });
  }
  connect();
  const beat = setInterval(() => {
    if (dead) return clearInterval(beat); if (conn?.open) conn.send({ t: 'ping' });
    if (seen && Date.now() - seen > 15000) { seen = Date.now(); if (joined) retry(); else { dead = true; peer.destroy(); cb.error('Der Host antwortet nicht. Manche Mobilfunk- oder Firmennetze blockieren Direktverbindungen; versuch es im WLAN.'); } }
  }, 4000);
  return { pick(tok) { if (conn?.open) conn.send({ t: 'tok', tok }); }, act(a) { if (conn?.open) conn.send({ t: 'act', a }); }, dm(to, m) { if (!conn?.open) return false; conn.send({ t: 'dm', to, m }); return true; }, close() { dead = true; clearInterval(beat); clearTimeout(timer); peer?.destroy(); } };
}
