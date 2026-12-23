// Kleine Geldszenen: Woher kommt das Geld, wohin geht es? Aus der Ereignisliste wird Anlass, Symbol und Effekt für Gewinner und Verlierer.
import { TILES } from './data.js';

// Anlass: [Symbol, Titel, Effekt bei Plus, Effekt bei Minus]
export const WHY = {
  salary: ['🏁', 'Gehalt über GO', 'coins', 'fly'], rent: ['🏠', 'Miete', 'rain', 'fly'], tax: ['🧾', 'Abgabe', 'rain', 'stamp'], card: ['🃏', 'Karte', 'rain', 'burn'], dividend: ['📈', 'Dividende', 'chart', 'chart'], stock: ['📊', 'Börse', 'coins', 'chart'],
  jackpot: ['🎰', 'Jackpot', 'coins', 'fly'], gift: ['🎁', 'Alle legen zusammen', 'rain', 'fly'], buy: ['🔑', 'Gekauft', 'coins', 'spend'], sold: ['🔨', 'Ersteigert', 'coins', 'spend'], build: ['🏗️', 'Gebaut', 'coins', 'spend'], sell: ['🧱', 'Abgerissen', 'coins', 'spend'],
  pawn: ['🏦', 'Verpfändet', 'rain', 'stamp'], redeem: ['🏦', 'Ausgelöst', 'rain', 'stamp'], bail: ['⚖️', 'Kaution', 'rain', 'stamp'], trade: ['🤝', 'Handel', 'rain', 'spend'], bust: ['💼', 'Restvermögen', 'rain', 'fly'], cash: ['💵', 'Geld', 'rain', 'fly'],
};
// ev: Ereignisse eines Zugs, a..b: zusammengehörige Buchungen. Liefert { k, note }
export function reason(ev, a, b = a) {
  const p = ev[a - 1], q = ev[b + 1], at = e => TILES[e?.id]?.name ?? '';
  if (p?.t === 'pay') {
    if (p.from === null) return { k: 'salary', note: '' }; if (q?.t === 'free') return { k: 'bail', note: '' };
    const n = ev[a - 2], why = n?.t === 'note' && n.m.includes(': ') ? n.m.slice(n.m.lastIndexOf(': ') + 2) : ''; if (!why) return { k: 'trade', note: '' };
    return why.startsWith('Miete ') ? { k: 'rent', note: why.slice(6) } : { k: ev.slice(0, a).some(e => e.t === 'card') ? 'card' : 'tax', note: why };
  }
  if (q && ['buy', 'sold', 'build'].includes(q.t)) return { k: q.t, note: at(q) }; if (q?.t === 'bankrupt') return { k: 'bust', note: '' }; if (q?.t === 'deal') return { k: 'trade', note: '' };
  if (p?.t === 'gather') return { k: 'gift', note: '' }; if (p?.t === 'mortgage') return { k: p.m ? 'pawn' : 'redeem', note: at(p) }; if (p?.t === 'sell') return { k: 'sell', note: at(p) }; if (p?.t === 'dividend') return { k: 'dividend', note: p.from.join(', ') };
  return p && WHY[p.t] ? { k: p.t, note: '' } : { k: 'cash', note: '' };
}
// Buchungen je Spieler zusammenzählen
export const total = l => [...l.reduce((m, { p, n }) => m.set(p, (m.get(p) ?? 0) + n), new Map())].filter(([, n]) => n);
