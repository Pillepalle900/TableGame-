// Kleine Randszenen, damit der Tisch auch zwischen den Zügen lebt: 40 am Tisch, 18 draußen vor dem Fenster.
// Reine Kulisse, ohne Wirkung auf Regeln, Geld oder Kurse. Hier steht nur, was es gibt, wer mitspielen kann und wann etwas kommt.

// n: so viele Mitspieler braucht es, need: was am Platz der ersten Figur liegen muss
const T = (k, n = 1, need) => ({ k, n, need }), O = k => ({ k, n: 0 });
export const TABLE = [
  T('catch', 1, 'glass'), T('squeak'), T('pen', 2), T('fly', 2), T('espresso', 1, 'cup'), T('napkin'), T('bowl', 1, 'bowl'), T('dust', 1, 'cash'),
  T('charger'), T('torch', 1, 'phone'), T('hum3', 1, 'phone'), T('selfie', 1, 'phone'), T('blast', 1, 'phone'), T('testcard'), T('nosy', 2, 'phone'),
  T('yawn', 2), T('watch'), T('sneeze', 2), T('loosen'), T('siren'), T('draft', 1, 'deed'), T('ghostlift'), T('birdshadow'), T('drum'),
  T('billtap', 1, 'cash'), T('overreach', 2), T('fidget'), T('emptyglass', 1, 'glass'), T('headshake', 1, 'phone'), T('fan', 1, 'deed'), T('sleeves'), T('glasses'),
  T('footbump'), T('ledflicker'), T('phantom', 2, 'phone'), T('airliner', 0), T('shaft'), T('stifle'), T('penroll'), T('neck'),
];
export const OUTSIDE = [
  'cloud', 'crane', 'beam', 'satellite', 'balloon', 'sunset', 'bass', 'taillights', 'bus', 'strobes', 'tram', 'rain', 'floors', 'balcony', 'birds', 'ship', 'billboard', 'vent',
].map(O);
export const GAGS = Object.fromEntries([...TABLE, ...OUTSIDE].map(g => [g.k, g]));

export const PACE = { table: [24, 24], outside: [42, 40], calm: 1.6, apart: 6 }; // Sekunden: Grundwert und Streuung, nötige Ruhe davor, Abstand zueinander
const shuffle = (l, rng) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Zieht wie aus einem Beutel: Nichts wiederholt sich, solange noch etwas anderes Passendes übrig ist.
export class Pacer {
  constructor(rng = Math.random) { this.rng = rng; this.bags = { table: [], outside: [] }; this.reset(); }
  reset() { this.quiet = 0; this.wait = { table: this.#span('table') * .6, outside: this.#span('outside') * .6 }; this.since = 99; }
  #span(k) { const [a, b] = PACE[k]; return a + this.rng() * b; }
  // idle: gerade läuft keine Spielszene. room: { free: Figuren mit freien Händen, shy: Figuren nur für Nebenrollen, can(i, need) }
  tick(dt, idle, room) {
    for (const k in this.wait) this.wait[k] -= dt; this.since += dt; this.quiet = idle ? this.quiet + dt : 0; if (this.quiet < PACE.calm || this.since < PACE.apart) return null;
    for (const k of ['table', 'outside']) if (this.wait[k] <= 0) { const g = this.#draw(k, room); this.wait[k] = g ? this.#span(k) : 5; if (g) { this.since = 0; return g; } }
    return null;
  }
  #draw(kind, room) {
    const all = kind === 'table' ? TABLE : OUTSIDE, bag = this.bags[kind];
    for (const fresh of [false, true]) { if (fresh) { if (bag.length === all.length) break; bag.splice(0, bag.length, ...shuffle(all, this.rng)); } for (let i = 0; i < bag.length; i++) { const who = cast(bag[i], room, this.rng); if (who) return { k: bag.splice(i, 1)[0].k, who }; } }
    return null;
  }
}
// Besetzung: erst die Hauptfigur, dahinter alle übrigen in zufälliger Reihenfolge. null, wenn es gerade nicht passt.
export function cast(g, { free, shy = [], can = () => true }, rng = Math.random) {
  if (!g.n) return []; if (free.length + shy.length < g.n) return null;
  const lead = shuffle(free, rng).find(i => !g.need || can(i, g.need)); if (lead === undefined) return null;
  return [lead, ...shuffle(free.filter(i => i !== lead), rng), ...shuffle(shy, rng)];
}
// Was übers Netz kommt, wird geprüft, bevor es jemand spielt
export const valid = (k, who, count) => Object.hasOwn(GAGS, k) && Array.isArray(who) && who.length <= count && who.length >= GAGS[k].n && new Set(who).size === who.length && who.every(i => Number.isInteger(i) && i >= 0 && i < count);
