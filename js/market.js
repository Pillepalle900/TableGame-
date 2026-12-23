// Börse: 20 Werte, deren Kurse nur dem Nachrichtenticker folgen, nie dem Brett. Reine Regeln ohne Browser-Zugriff.
// Alle Meldungen sind erfunden.
export const SECTORS = { tech: 'Tech & KI', defense: 'Rüstung & Industrie', energy: 'Energie & Rohstoffe', finance: 'Finanzen & Konsum', crypto: 'Krypto' };
const as = (sec, s, n, px, vol, div = 0) => ({ s, n, sec, px, vol, div }); // vol: Schwankungsfreude, div: Dividende je Anteil beim Überqueren von GO
export const ASSETS = [
  as('tech', 'AAPL', 'Apple', 190, .5, 10), as('tech', 'MSFT', 'Microsoft', 220, .5), as('tech', 'NVDA', 'Nvidia', 140, 1.3), as('tech', 'TSLA', 'Tesla', 160, 1.7), as('tech', 'META', 'Meta', 180, 1),
  as('defense', 'RHM', 'Rheinmetall', 150, 1), as('defense', 'LMT', 'Lockheed Martin', 170, .7), as('defense', 'SIE', 'Siemens', 120, .5), as('defense', 'BA', 'Boeing', 110, 1),
  as('energy', 'XOM', 'ExxonMobil', 100, .5), as('energy', 'SHEL', 'Shell', 90, .5), as('energy', 'GOLD', 'Gold-ETF', 130, .3),
  as('finance', 'JPM', 'JPMorgan', 140, .5, 8), as('finance', 'BRK', 'Berkshire', 250, .3), as('finance', 'KO', 'Coca-Cola', 60, .3, 5), as('finance', 'LVMH', 'LVMH', 200, 1), as('finance', 'AMZN', 'Amazon', 150, 1),
  as('crypto', 'BTC', 'Bitcoin', 240, 1.7), as('crypto', 'ETH', 'Ethereum', 120, 1.7), as('crypto', 'DOGE', 'Dogecoin', 30, 2.2),
];
const BY = new Map(ASSETS.map(a => [a.s, a]));
export const asset = s => BY.get(s);
const names = f => ASSETS.filter(f).map(a => a.s), of = sec => names(a => a.sec === sec), STOCKS = names(a => a.sec !== 'crypto' && a.s !== 'GOLD');
export const HIST = 24, FEED = 40, MAX_ORDER = 999; // Züge im Kursverlauf, gemerkte Meldungen, größte Order

// ---------- Vorlagen: [Ton, Text]; Ton −1 schlecht, 0 neutral, 1 gut; {A} ist der Wert ----------
const ARMS = ['RHM', 'LMT'], MAKERS = ['AAPL', 'NVDA', 'TSLA', 'SIE', 'BA', 'RHM'], SHOPS = ['AAPL', 'AMZN', 'KO', 'LVMH', 'TSLA'], OIL = ['XOM', 'SHEL'], CLOUD = ['MSFT', 'AMZN', 'META', 'NVDA'], BANKS = ['JPM', 'BRK'];
const pack = (to, list) => list.map(([tone, h]) => ({ to, tone, h }));
const ROUTINE = [
  ...pack(STOCKS, [
    [0, 'Analysten bestätigen {A} mit „Halten“'], [0, '{A} pendelt um den Vortageskurs'], [0, 'Vor den Quartalszahlen: Anleger warten bei {A} ab'], [0, '{A} legt den Termin für die Hauptversammlung fest'], [0, 'Ruhiger Handel in {A}, kaum Umsatz'],
    [0, '{A} besetzt einen Posten im Aufsichtsrat neu'], [0, 'Fondsmanager: {A} derzeit „fair bewertet“'], [0, '{A} veröffentlicht den Nachhaltigkeitsbericht'], [0, 'Indexanpassung: Gewicht von {A} bleibt unverändert'], [0, '{A} äußert sich nicht zu Branchengerede'],
    [1, 'Kursziel für {A} leicht angehoben'], [1, '{A} rechnet mit einem soliden Quartal'], [1, 'Kleinanleger greifen bei {A} vorsichtig zu'], [1, '{A} meldet planmäßigen Geschäftsverlauf'], [1, 'Pensionsfonds stockt {A} geringfügig auf'],
    [-1, 'Gewinnmitnahmen drücken {A} leicht'], [-1, 'Analyst senkt das Kursziel für {A} minimal'], [-1, '{A} verschiebt einen Investorentag'], [-1, 'Höhere Transportkosten belasten {A} etwas'], [-1, '{A} tritt nach gutem Lauf auf der Stelle'],
  ]),
  ...pack(CLOUD, [[0, '{A} aktualisiert Nutzungsbedingungen für Cloud-Kunden'], [1, 'Umfrage: Firmen planen stabile Ausgaben bei {A}'], [-1, 'Kurzer Dienstausfall bei {A} nach Minuten behoben']]),
  ...pack(MAKERS, [[0, '{A} hält an der Produktionsplanung fest'], [1, 'Zulieferer von {A} melden normale Auslastung'], [-1, 'Wartungspause in einem Werk von {A}']]),
  ...pack(SHOPS, [[0, '{A} startet die übliche Saisonkampagne'], [1, 'Verbraucherlaune hilft {A} ein wenig'], [-1, 'Schwacher Wochenendverkauf bei {A}']]),
  ...pack(ARMS, [[0, '{A} zeigt bekannte Technik auf einer Fachmesse'], [1, 'Haushaltsausschuss vertagt Kürzungen, {A} etwas fester'], [-1, 'Beschaffungsamt prüft Fristen, {A} etwas leichter']]),
  ...pack(OIL, [[0, 'Ölpreis kaum bewegt, {A} ohne klare Richtung'], [1, 'Lagerbestände sinken leicht, {A} etwas fester'], [-1, 'Milder Winter erwartet, {A} gibt etwas nach']]),
  ...pack(BANKS, [[0, 'Notenbank hält still, {A} unverändert'], [1, 'Zinsausblick stützt {A} leicht'], [-1, 'Kreditnachfrage stagniert, {A} etwas schwächer']]),
  ...pack(['GOLD'], [[0, 'Goldpreis tritt auf der Stelle'], [1, 'Vorsichtige Anleger parken Geld in Gold'], [-1, 'Fester Dollar bremst den Goldpreis']]),
  ...pack(of('crypto'), [[0, '{A} bewegt sich seitwärts, Händler gähnen'], [0, 'Wenig Betrieb auf den Kryptobörsen, {A} stabil'], [1, 'Kleine Käufe schieben {A} etwas an'], [-1, 'Kurzfristige Händler steigen bei {A} aus'], [0, 'Netzwerk-Update von {A} läuft ohne Zwischenfall']]),
  ...pack('tech', [[0, 'Tech-Branche: Fachleute sehen „keinen Handlungsbedarf“'], [1, 'Techwerte freundlich, Umsätze bleiben dünn']]),
  ...pack('defense', [[0, 'Industrieverband bestätigt die Jahresprognose']]), ...pack('energy', [[-1, 'Energiewerte im ruhigen Handel etwas leichter']]), ...pack('finance', [[0, 'Konsumklima unverändert, Handel wartet ab']]), ...pack('crypto', [[-1, 'Kryptomarkt gibt über Nacht leicht nach']]),
  ...pack('all', [[0, 'Börse schließt nahezu unverändert'], [0, 'Feiertag in Übersee: Handel plätschert dahin'], [1, 'Freundlicher Wochenauftakt am Aktienmarkt'], [-1, 'Zurückhaltung vor den Konjunkturdaten']]),
];
const MODERATE = [
  ...pack(STOCKS, [
    [1, '{A} übertrifft die Erwartungen im Quartal'], [1, '{A} hebt die Jahresprognose an'], [1, '{A} kündigt Aktienrückkauf an'], [1, 'Großinvestor steigt bei {A} ein'], [1, '{A} senkt Kosten schneller als geplant'],
    [-1, '{A} verfehlt die Umsatzerwartung'], [-1, 'Aufsicht stellt Fragen zu einer Übernahme von {A}'], [-1, '{A} senkt den Ausblick für das Halbjahr'], [-1, 'Finanzchef von {A} verlässt das Unternehmen'], [-1, 'Großaktionär verkauft ein Paket {A}'],
  ]),
  ...pack(MAKERS, [[1, '{A} gewinnt einen Großkunden'], [-1, 'Lieferengpass bremst die Produktion bei {A}'], [-1, 'Warnstreik in einem Werk von {A}'], [1, 'Neues Produkt von {A} kommt gut an']]),
  ...pack(ARMS, [[1, '{A} erhält einen mehrjährigen Wartungsvertrag'], [-1, 'Auslieferung verzögert sich, {A} unter Druck']]),
  ...pack(CLOUD, [[1, '{A} schließt einen großen KI-Vertrag'], [-1, 'Rechenzentrum von {A} wird teurer als gedacht']]),
  ...pack(OIL, [[1, 'Förderkürzung stützt {A}'], [-1, 'Überangebot am Ölmarkt belastet {A}']]),
  ...pack(['KO', 'JPM', 'AAPL', 'XOM', 'SHEL'], [[1, '{A} stellt eine höhere Dividende in Aussicht'], [-1, '{A} lässt die Dividende unverändert, Anleger enttäuscht']]),
  ...pack(['LVMH', 'AMZN', 'KO'], [[1, 'Starkes Feiertagsgeschäft bei {A}'], [-1, 'Kunden sparen: {A} spürt die Kaufzurückhaltung']]),
  ...pack(['GOLD'], [[1, 'Unsicherheit am Markt: Gold gefragt'], [-1, 'Risikofreude kehrt zurück, Gold verliert']]),
  ...pack(of('crypto'), [[1, 'Zahlungsdienst nimmt {A} ins Angebot auf'], [1, 'Neuer Fonds investiert in {A}'], [-1, 'Behörde prüft Handelsplätze, {A} fällt'], [-1, 'Alte Wallet bewegt große Mengen {A}']]),
  ...pack('tech', [[1, 'Chipnachfrage zieht die Techwerte nach oben'], [-1, 'Neue Exportregeln belasten die Techbranche']]), ...pack('defense', [[1, 'Auftragsbücher voll: Industriewerte gefragt']]), ...pack('energy', [[-1, 'Pipeline wieder offen: Energiepreise geben nach']]), ...pack('finance', [[1, 'Kauflaune steigt, Konsumwerte ziehen an']]),
];
const MAJOR = [
  ...pack('tech', [[1, 'EILMELDUNG: KI-Boom erfasst die gesamte Techbranche'], [-1, 'EILMELDUNG: Ausverkauf bei Techwerten nach Chip-Schock']]),
  ...pack('defense', [[1, 'EILMELDUNG: Regierungen beschließen Milliarden für Rüstung und Industrie'], [-1, 'EILMELDUNG: Großprojekte gestoppt, Industriewerte brechen ein']]),
  ...pack('energy', [[1, 'EILMELDUNG: Ölpreis springt nach Förderstopp'], [-1, 'EILMELDUNG: Ölpreis bricht nach Rekordförderung ein']]),
  ...pack('finance', [[1, 'EILMELDUNG: Notenbank senkt überraschend die Zinsen'], [-1, 'EILMELDUNG: Zinsschock trifft Banken und Konsum']]),
  ...pack('crypto', [[1, 'EILMELDUNG: Großbanken öffnen sich für Kryptowährungen'], [-1, 'EILMELDUNG: Große Kryptobörse stoppt Auszahlungen']]),
];
// Zweiteilige Geschichten: erst das Gerücht, zwei bis drei Runden später die Auflösung
const ARCS = [
  [ARMS, 'Unbestätigte Gerüchte über einen neuen Großauftrag für {A}', 'Bestätigt: {A} sichert sich einen Mehrjahresvertrag', 'Berichte waren verfrüht, {A} gibt nach'],
  [['MSFT', 'AMZN', 'META', 'AAPL'], '{A} soll über eine größere Übernahme verhandeln', 'Übernahme perfekt: {A} überzeugt die Börse', 'Verhandlungen geplatzt, {A} schwächer'],
  [['TSLA', 'AAPL', 'NVDA'], 'Angebliche Bilder eines neuen Produkts von {A} im Umlauf', '{A} stellt das erwartete Produkt vor', '{A} dementiert: kein neues Produkt geplant'],
  [['BA', 'SIE', 'LMT'], 'Insider: {A} steht vor einer wichtigen Zulassung', 'Zulassung erteilt, {A} zieht an', 'Zulassung verschoben, {A} fällt zurück'],
  [OIL, 'Gerüchte über einen großen Fund von {A}', '{A} bestätigt ein ergiebiges neues Feld', 'Probebohrung enttäuscht, {A} gibt nach'],
  [['BTC', 'ETH', 'DOGE'], 'Spekulation: Handelskette will {A} akzeptieren', 'Offiziell: Handelskette akzeptiert {A}', 'Handelskette winkt ab, {A} rutscht'],
  [['JPM', 'BRK'], '{A} soll ein größeres Sparprogramm vorbereiten', '{A} legt Sparprogramm vor, Anleger zufrieden', 'Kein Sparprogramm bei {A}, Enttäuschung am Markt'],
  [['LVMH', 'KO', 'AMZN'], 'Es heißt, {A} plane eine spektakuläre Kooperation', 'Kooperation von {A} offiziell vorgestellt', 'Kooperation von {A} kommt nicht zustande'],
  [['META', 'MSFT', 'NVDA'], 'Aus dem Umfeld: {A} verhandelt über einen Staatsauftrag', '{A} erhält den Zuschlag', 'Zuschlag geht an die Konkurrenz, {A} verliert'],
  [['GOLD'], 'Gerücht: Notenbanken wollen Goldreserven aufstocken', 'Notenbanken bestätigen größere Goldkäufe', 'Notenbanken dementieren Goldkäufe'],
];
export const TEMPLATES = { routine: ROUTINE, moderate: MODERATE, major: MAJOR, arcs: ARCS };
const DETAIL = {
  0: ['Das Volumen bleibt dünn.', 'Händler sprechen von einem Tag ohne Impulse.', 'Der Markt nimmt es gelassen.', 'Kaum jemand passt seine Position an.', 'Die Kaffeemaschine im Handelssaal war beschäftigter.', 'Neue Zahlen gibt es erst später.'],
  1: ['Händler nennen es einen soliden Schritt.', 'Der Umsatz liegt etwas über dem Schnitt.', 'Einige Leerverkäufer decken sich ein.', 'Die Stimmung hellt sich auf.', 'Käufer kommen vor allem aus Europa.', 'Skeptiker warten noch auf Details.'],
  '-1': ['Käufer halten sich zurück.', 'Fachleute raten zur Ruhe.', 'Das Unternehmen gibt sich wortkarg.', 'Einige Anleger sichern Gewinne.', 'Der Druck kommt vor allem aus Übersee.', 'Von Panik ist nichts zu spüren.'],
  rumor: ['Eine Bestätigung steht aus.', 'Die Quelle ist nicht bekannt.', 'Ein Sprecher wollte sich nicht äußern.', 'Händler streiten, was daran stimmt.'],
  major: ['Der Handel läuft auf Hochtouren.', 'Auch erfahrene Händler reiben sich die Augen.', 'Die Telefone stehen nicht mehr still.'],
};

// ---------- Kurse ----------
const cent = x => Math.max(1, Math.round(x * 100) / 100), pick = (l, rng) => l[Math.floor(rng() * l.length)], span = (a, b, rng) => a + rng() * (b - a);
// Züge bis zur nächsten Meldung: im Schnitt knapp zweieinhalb, manchmal länger still
const pause = rng => { const r = rng(); return r < .26 ? 1 : r < .62 ? 2 : r < .86 ? 3 : r < .95 ? 4 : 6; };
const jitter = (a, rng) => (rng() + rng() - 1) * .007 * a.vol; // kaum sichtbares Rauschen zwischen den Meldungen

export function newMarket(rng = Math.random) {
  const px = {}, hist = {};
  for (const a of ASSETS) { const h = [a.px]; while (h.length < HIST) h.unshift(cent(h[0] * (1 + jitter(a, rng) * 1.6))); px[a.s] = a.px; hist[a.s] = h; }
  return { px, hist, turn: 0, wait: 1 + pause(rng), seq: 1, feed: [{ id: 1, r: 1, tone: 'flat', lvl: 'routine', tag: 'Markt', h: 'Die Börse ist geöffnet', d: 'Alle Werte sind ab sofort handelbar.', fx: [] }], used: { routine: [], moderate: [], major: [], arcs: [] }, arcs: [], majors: 0, lastMajor: -99 };
}
export const change = (M, s) => { const h = M.hist[s]; return M.px[s] / h[0] - 1; }; // über die letzten HIST Züge
export const movers = M => ASSETS.map(a => ({ a, c: change(M, a.s) })).sort((x, y) => y.c - x.c);

// Jede Vorlage kommt nur einmal vor; erst wenn alle verbraucht sind, beginnt der Stapel von vorn.
function draw(M, lvl, rng, ok = () => true) {
  const all = TEMPLATES[lvl], left = () => [...all.keys()].filter(i => !M.used[lvl].includes(i) && ok(all[i]));
  let l = left(); if (!l.length) { M.used[lvl] = []; l = left(); } const i = pick(l, rng); M.used[lvl].push(i); return i;
}
function move(M, s, k) { M.px[s] = cent(M.px[s] * (1 + k)); return [s, k]; }
function post(M, round, item) { item = { id: ++M.seq, r: round, ...item }; M.feed.unshift(item); M.feed.length = Math.min(M.feed.length, FEED); return item; }
const recent = M => M.feed.slice(0, 2).map(n => n.tag);
// Lebhafte Werte stehen öfter in den Nachrichten
const lively = (l, rng) => { const w = l.map(s => .3 + asset(s).vol); let r = rng() * w.reduce((a, b) => a + b); return l.find((_, i) => (r -= w[i]) < 0) ?? l[0]; };
const TONE = { 0: 'flat', 1: 'up', '-1': 'down' };

function story(M, round, lvl, rng) {
  const T = TEMPLATES[lvl][draw(M, lvl, rng)], fx = [];
  // Größe innerhalb der Spanne: ruhige Werte bleiben am unteren Rand, lebhafte schlagen stärker aus
  const size = a => { const lean = Math.min(1, .3 + a.vol * .4), r = span(0, 1, rng) ** (1 / lean); return lvl === 'major' ? .08 + .04 * r : lvl === 'moderate' ? .015 + (T.tone > 0 ? .035 : .025) * r : .015 * (.2 + .8 * r) * lean; };
  let tag, A = null;
  if (Array.isArray(T.to)) { const l = T.to.filter(s => !recent(M).includes(s)); A = asset(lively(l.length ? l : T.to, rng)); tag = A.s; fx.push(move(M, A.s, T.tone ? T.tone * size(A) : span(-.002, .002, rng))); }
  else { tag = T.to === 'all' ? 'Markt' : SECTORS[T.to]; for (const a of ASSETS) if (T.to === 'all' ? a.sec !== 'crypto' && a.s !== 'GOLD' : a.sec === T.to && (a.s !== 'GOLD' || lvl !== 'major')) fx.push(move(M, a.s, T.tone ? T.tone * size(a) : span(-.002, .002, rng))); }
  // Bei großen Erschütterungen ist Gold der ruhige Hafen
  if (lvl === 'major') { M.majors++; M.lastMajor = M.turn; if (T.tone < 0) fx.push(move(M, 'GOLD', span(.01, .02, rng))); }
  return post(M, round, { tone: TONE[T.tone], lvl, tag, h: T.h.replaceAll('{A}', A?.n), d: pick(DETAIL[lvl === 'major' ? 'major' : T.tone], rng), fx });
}
function rumor(M, round, players, rng) {
  const i = draw(M, 'arcs', rng), s = pick(ARCS[i][0], rng); M.arcs.push({ i, s, due: M.turn + Math.round(span(2, 3, rng) * players) });
  return post(M, round, { tone: 'rumor', lvl: 'routine', tag: s, h: ARCS[i][1].replaceAll('{A}', asset(s).n), d: pick(DETAIL.rumor, rng), fx: [move(M, s, span(.002, .012, rng))] });
}
function outcome(M, round, arc, rng) {
  M.arcs.splice(M.arcs.indexOf(arc), 1); const yes = rng() < .42, k = yes ? span(.04, .05, rng) : -span(.025, .035, rng);
  return post(M, round, { tone: yes ? 'up' : 'down', lvl: 'moderate', arc: true, tag: arc.s, h: ARCS[arc.i][yes ? 2 : 3].replaceAll('{A}', asset(arc.s).n), d: pick(DETAIL[yes ? 1 : -1], rng), fx: [move(M, arc.s, k)] });
}
// Ein Spielzug vergeht. Liefert die neue Meldung oder null.
export function step(M, round, players, rng = Math.random) {
  M.turn++; for (const a of ASSETS) M.px[a.s] = cent(M.px[a.s] * (1 + jitter(a, rng)));
  let n = null; M.wait--; const due = M.arcs.find(a => a.due <= M.turn);
  if (due) n = outcome(M, round, due, rng);
  else if (M.wait <= 0) {
    const r = rng();
    if (r < .06 && M.majors < 2 && M.turn > 8 && M.turn - M.lastMajor > 24) n = story(M, round, 'major', rng);
    else if (r < .165) n = story(M, round, 'moderate', rng);
    else if (r < .24 && !M.arcs.length) n = rumor(M, round, players, rng);
    else n = story(M, round, 'routine', rng);
  }
  if (n) M.wait = pause(rng);
  for (const a of ASSETS) { const h = M.hist[a.s]; h.push(M.px[a.s]); h.splice(0, h.length - HIST); }
  return n;
}

// ---------- Depot: p.stocks = { RHM: [Anteile, gezahlter Betrag] } ----------
// Gerechnet wird in ganzen Beträgen: Kauf aufgerundet, Verkauf abgerundet.
export const cost = (M, s, n) => Math.ceil(M.px[s] * n - 1e-6), proceeds = (M, s, n) => Math.floor(M.px[s] * n + 1e-6);
export const held = (p, s) => p.stocks?.[s]?.[0] ?? 0;
export const portfolio = (M, p) => ASSETS.filter(a => held(p, a.s)).map(a => { const [n, paid] = p.stocks[a.s], now = proceeds(M, a.s, n); return { a, n, avg: paid / n, now, gain: now - paid }; });
export const worth = (M, p) => portfolio(M, p).reduce((t, x) => t + x.now, 0);
export const gain = (M, p) => portfolio(M, p).reduce((t, x) => t + x.gain, 0);
export const dividends = p => ASSETS.filter(a => a.div && held(p, a.s)).map(a => [a.s, a.div * held(p, a.s)]);
// Kauf (n > 0) oder Verkauf (n < 0); liefert die Geldbewegung
export function trade(M, p, s, n) {
  const own = p.stocks[s] ?? [0, 0];
  if (n > 0) { const c = cost(M, s, n); p.stocks[s] = [own[0] + n, own[1] + c]; return -c; }
  const c = proceeds(M, s, -n), left = own[0] + n; if (left) p.stocks[s] = [left, Math.round(own[1] * left / own[0])]; else delete p.stocks[s]; return c;
}
