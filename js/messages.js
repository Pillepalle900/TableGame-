// Private Nachrichten zwischen zwei Spielern. Sie stehen nie im Spielstand: Der geht an alle Geräte.
export const MAX_TEXT = 240, KEEP = 200;
export const cleanText = s => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
export const canWrite = (S, from, to) => !!S && S.phase !== 'over' && Number.isInteger(to) && from !== to && [from, to].every(i => S.players[i] && !S.players[i].out);

// Postfach dieses Geräts: online nur die eigenen Nachrichten, an einem Gerät die aller Spieler.
export class Mailbox {
  constructor(store) { this.store = store; this.key = null; this.list = []; this.read = {}; }
  open(key, fresh) { this.key = key; this.list = []; this.read = {}; if (fresh) return this.store.del(key); try { const d = JSON.parse(this.store.get(key)); if (Array.isArray(d?.list)) { this.list = d.list; this.read = d.read ?? {}; } } catch { /* leeres Postfach */ } }
  #save() { if (this.key) this.store.set(this.key, JSON.stringify({ list: this.list, read: this.read })); }
  add(m) { if (this.list.some(x => x.id === m.id)) return false; this.list.push({ id: m.id, from: m.from, to: m.to, m: cleanText(m.m), at: m.at }); if (this.list.length > KEEP) this.list.splice(0, this.list.length - KEEP); this.#save(); return true; }
  // Nur Sender und Empfänger bekommen ein Gespräch zu sehen
  thread(me, other) { return this.list.filter(x => (x.from === me && x.to === other) || (x.from === other && x.to === me)); }
  unread(me, other) { return this.list.filter(x => x.to === me && (other === undefined || x.from === other) && !(this.read[x.id])).length; }
  seen(me, other) { let n = 0; for (const x of this.list) if (x.to === me && x.from === other && !this.read[x.id]) { this.read[x.id] = 1; n++; } if (n) { const ids = new Set(this.list.map(x => String(x.id))); for (const k in this.read) if (!ids.has(k)) delete this.read[k]; this.#save(); } return n; }
}
