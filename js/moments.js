// Seltene Raum- und Himmelsereignisse: reine Kulisse, ohne Wirkung auf Regeln, Geld oder Kurse.
// Der Host legt fest, wann etwas passiert, damit es alle Geräte gleichzeitig zeigen.
export const ROOM = ['blackout', 'tremor'], SKY = ['jet', 'dome'];
export const PACE = { room: { first: [10, 16], gap: [30, 20], max: 2 }, sky: { first: [22, 30], gap: [40, 30], max: 2 }, apart: 6 }; // in Zügen: Grundwert und Streuung

const span = ([a, b], rng) => a + Math.floor(rng() * b);
export const newShow = (rng = Math.random) => ({ turn: 0, last: -PACE.apart, room: { at: span(PACE.room.first, rng), n: 0, kind: null }, sky: { at: span(PACE.sky.first, rng), n: 0, kind: null } });
// Einmal je Zugwechsel; calm ist falsch, wenn gerade ein großes Spielereignis läuft. Ergebnis: Art des Ereignisses oder null.
export function stepShow(W, rng = Math.random, calm = true) {
  W.turn++; if (!calm || W.turn - W.last < PACE.apart) return null;
  for (const [k, kinds] of [['room', ROOM], ['sky', SKY]]) {
    const q = W[k]; if (q.n >= PACE[k].max || W.turn < q.at) continue;
    q.kind = q.kind ? kinds.find(x => x !== q.kind) : kinds[Math.floor(rng() * kinds.length)]; q.n++; q.at = W.turn + span(PACE[k].gap, rng); W.last = W.turn; return q.kind;
  }
  return null;
}
