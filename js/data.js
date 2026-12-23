// Spieldaten: 40 Felder, Karten, Spielerfarben. Feldnamen sind bewusst englisch (Original-Vorgabe).
// Preise sind als klassische Grundwerte notiert; M() rechnet sie mal 1,3 und rundet auf volle 10 (mindestens 10).
export const M = v => Math.max(10, Math.round(v * 13 / 100) * 10);
export const START_CASH = 2000, GO_CASH = M(200), BAIL = M(50), STATION_RENT = [25, 50, 100, 200].map(M), HOUSES = 32, HOTELS = 12;
export const COLORS = {
  brown: '#8a4f3a', lightblue: '#a9dcf5', pink: '#c0318c', orange: '#e8842a',
  red: '#d61f35', yellow: '#f7e81f', green: '#1fa654', darkblue: '#0f6cb6',
};
export const GROUP_NAMES = {
  brown: 'Braun', lightblue: 'Hellblau', pink: 'Pink', orange: 'Orange',
  red: 'Rot', yellow: 'Gelb', green: 'Grün', darkblue: 'Dunkelblau',
};
export const PLAYER_COLORS = ['#f0403c', '#6670c8', '#2f9e62', '#e08a1e', '#a452b8', '#1f98a8'];
export const TOKENS = ['Donald', 'Netanyahu', 'The Agent', 'The Tycoon', 'Rabbi Teichtal', 'Lindner', 'Musk', 'The General', 'Kim Jong Un', 'Epstein']; // Reihenfolge wie in js/figures.js

// Pfandwert ist der halbe Grundwert, erst danach wird umgerechnet
const deed = price => ({ price: M(price), mort: M(price / 2) });
const st = (name, color, price, cost, rents, note) => ({ type: 'street', name, color, ...deed(price), cost: M(cost), refund: M(cost / 2), rents: rents.map(M), note });
const chest = () => ({ type: 'chest', name: 'Need-to-Know Only', note: 'Du musst es nicht wissen. Du ziehst trotzdem eine Karte.' });
const chance = () => ({ type: 'chance', name: 'Mossad Decision', note: 'Die Entscheidung ist längst gefallen. Du erfährst sie nur als Letzter.' });
const station = (name, note) => ({ type: 'station', name, ...deed(200), note });

export const TILES = [
  { type: 'go', name: 'GO', sub: 'Begin the Operation', note: `Neues Budget, keine Rückfragen. Beim Überqueren gibt es ${GO_CASH}M.` },
  st('Mossad Lane', 'brown', 60, 50, [2, 10, 30, 90, 160, 250], 'Sackgasse. Offiziell existiert sie nicht, das Finanzamt kennt sie trotzdem.'),
  chest(),
  st('Netanyahu Court', 'brown', 60, 50, [4, 20, 60, 180, 320, 450], 'Der nächste Gerichtstermin wurde soeben verschoben. Wieder.'),
  { type: 'tax', name: 'Income Tax', sub: 'Tribute to Israel', amount: M(200), note: 'Der Kassenbeleg ist geschwärzt.' },
  station('South Mossad Station', 'Der Zug fährt pünktlich ab. Niemand verrät, wohin.'),
  st('Bibi Boulevard', 'lightblue', 100, 50, [6, 30, 90, 270, 400, 550], 'Führt seit Jahrzehnten im Kreis und endet immer im Amt.'),
  chance(),
  st('Covert Israel Avenue', 'lightblue', 100, 50, [6, 30, 90, 270, 400, 550], 'So geheim, dass das Straßenschild eine Sonnenbrille trägt.'),
  st('Shadow Ops Street', 'lightblue', 120, 50, [8, 40, 100, 300, 450, 600], 'Straßenlaternen wurden aus Budgetgründen eingespart. Sagen sie.'),
  { type: 'jail', name: 'Asset Holding', sub: 'Jail', note: 'Nur zu Besuch? Das sagen hier alle.' },
  st('Safehouse Road', 'pink', 140, 100, [10, 50, 150, 450, 625, 750], 'Fünf Sterne, eine Bewertung: „Kein WLAN, viele Fragen.“'),
  { type: 'utility', name: 'Power of Israeli Control', icon: 'power', ...deed(150), note: 'Das Umspannwerk. Den Hauptschalter findet seit 1998 niemand mehr.' },
  st('Extraction Way', 'pink', 140, 100, [10, 50, 150, 450, 625, 750], 'Einbahnstraße. Rückwärts, nachts, ohne Licht.'),
  st('Kidon Drive', 'pink', 160, 100, [12, 60, 180, 500, 700, 900], 'Parken verboten. Fragen auch.'),
  station('West Shadow Terminal', 'Gate geändert. Flug geändert. Dein Name auch.'),
  st('Trump-Israel Plaza', 'orange', 180, 100, [14, 70, 200, 550, 750, 950], 'Alles vergoldet, auch die Feuerlöscher. Der größte Platz aller Zeiten, sagen Leute.'),
  chest(),
  st('Intelligence Avenue', 'orange', 180, 100, [14, 70, 200, 550, 750, 950], 'Hier wohnt Intelligenz. Politiker sind nur auf der Durchreise.'),
  st('Command Center Street', 'orange', 200, 100, [16, 80, 220, 600, 800, 1000], 'Vierzig Bildschirme, auf zweien läuft Solitär.'),
  { type: 'parking', name: 'No Questions Zone', sub: 'Free Parking', note: 'Hier wartet der Jackpot. Wer landet, nimmt alles mit, und niemand hat es gesehen.' },
  st('Target Square', 'red', 220, 150, [18, 90, 250, 700, 875, 1050], 'Ein ganz normaler Marktplatz mit auffällig vielen Zeitungslesern.'),
  chance(),
  st('Black Ops Road', 'red', 220, 150, [18, 90, 250, 700, 875, 1050], 'Google Maps zeigt hier nur einen großen Pixel.'),
  st('Precision Strike Boulevard', 'red', 240, 150, [20, 100, 300, 750, 925, 1100], 'Hausbowlingbahn der Einheit. Neun Pins, viele Ausreden.'),
  station('North Ghost Depot', 'Laut Fahrplan stillgelegt. Laut Stromrechnung nicht.'),
  st('Protocol Avenue', 'yellow', 260, 150, [22, 110, 330, 800, 975, 1150], 'Bitte in dreifacher Ausfertigung verbrennen.'),
  st('Dead Drop Lane', 'yellow', 260, 150, [22, 110, 330, 800, 975, 1150], 'Der dritte Mülleimer links. Nicht der zweite. Nie wieder der zweite.'),
  { type: 'utility', name: 'Water of Total Oversight', icon: 'water', ...deed(150), note: 'Das Wasserwerk weiß, wie lange du duschst.' },
  st('Ghost Unit Street', 'yellow', 280, 150, [24, 120, 360, 850, 1025, 1200], 'Die Einheit erscheint nie zur Weihnachtsfeier. Oder doch?'),
  { type: 'gotojail', name: 'Already Known by Mossad', sub: 'Go Directly to Jail', note: 'Sie wussten es schon, bevor du gewürfelt hast.' },
  st('Headquarters Square', 'green', 300, 200, [26, 130, 390, 900, 1100, 1275], 'Drei Drehtüren, zwei davon führen direkt wieder hinaus.'),
  st('Surveillance Road', 'green', 300, 200, [26, 130, 390, 900, 1100, 1275], 'Mehr Kameras als Einwohner. Bitte lächeln.'),
  chest(),
  st('Briefing Boulevard', 'green', 320, 200, [28, 150, 450, 1000, 1200, 1400], '184 Folien. „Nur noch eine letzte.“'),
  station('Bibi Central Station', 'Alle Züge enden hier. Der Amtsinhaber nicht.'),
  chance(),
  st('Promised Land Avenue', 'darkblue', 350, 200, [35, 175, 500, 1100, 1300, 1500], 'Versprochen im Wahlkampf. Lieferzeit: vier bis achtzig Jahre.'),
  { type: 'slot', name: 'Luxury Tax', note: '' },
  st('Netanyahu Forever Drive', 'darkblue', 400, 200, [50, 200, 600, 1400, 1700, 2000], 'Der Name ist kein Scherz, sondern ein Wahlprogramm.'),
].map((t, id) => ({ id, ...t }));

// Feld 38 ist ein Wendefeld: jede volle Runde wechselt es die Seite. So bleiben es exakt 40 Felder.
export const SLOT = 38;
export const SLOT_FACES = {
  doubt: { type: 'slot', name: 'Luxury Tax', sub: 'Doubt Tax (Bibi & Trump)', amount: M(100), note: 'Fällig für jeden, der kurz gezweifelt hat. Wechselt jede Runde mit „War Damage“.' },
  war: { type: 'slot', name: 'War Damage', sub: 'Iron Dome Maintenance Fee', amount: M(75), house: M(25), hotel: M(100), note: `${M(75)}M Grundgebühr, dazu ${M(25)}M je Bunker und ${M(100)}M je Command HQ. Wechselt jede Runde mit der „Doubt Tax“.` },
};
export const tileInfo = (id, slot) => (id === SLOT ? { id, ...SLOT_FACES[slot || 'doubt'] } : TILES[id]);

export const DECKS = {
  chest: { name: 'Need-to-Know Only' },
  chance: { name: 'Mossad Decision' },
};

// Kurzfassung der Wirkung, steht unten auf der Karte
export function fxText([k, v, w]) {
  if (k === 'cash') return v > 0 ? `Du erhältst ${v}M` : `Du zahlst ${-v}M`;
  if (k === 'goto') return v ? `Ziehe vor bis ${TILES[v].name}` : `Ziehe vor bis GO, +${GO_CASH}M`;
  return { imm: 'Freikarte: behalten', jail: 'Direkt ins Asset Holding', back: `${v} Felder zurück`, near: v === 'station' ? 'Zur nächsten Station' : 'Zum nächsten Werk', repairs: `${v}M je Bunker, ${w}M je HQ`, toEach: `Zahle jedem ${v}M`, fromEach: `Jeder zahlt dir ${v}M`, brit: `Jeder schenkt dir ${v}M` }[k];
}

// fx: [Art, Wert]. Beide Stapel haben die 16 klassischen Kartenwirkungen, dazu kommt die Brit Mila.
export const CARDS = {
  chest: [
    { x: 'Spesenabrechnung ging durch. Niemand fragte nach den drei Jetskis.', fx: ['cash', M(200)] },
    { x: 'Du hast dein eigenes Passwort geknackt. Fortbildungsprämie.', fx: ['cash', M(45)] },
    { x: 'Zahnarztrechnung: Im Backenzahn steckte ein Mikrofon. Vom Zahnarzt.', fx: ['cash', -M(50)] },
    { x: 'Der Aktenvernichter hat die Gehaltsliste gefressen. Du profitierst.', fx: ['cash', M(100)] },
    { x: 'Tarnung aufgeflogen: Du hast als „Tourist“ Socken in Sandalen vergessen.', fx: ['cash', -M(100)] },
    { x: 'Immunität! Ein Abgeordneter hat dich aus Versehen mit eingetragen.', fx: ['imm'] },
    { x: 'Deine Akte wurde gefunden. Sie lag offen auf dem Kopierer.', fx: ['jail'] },
    { x: 'Zurück auf Anfang. Die Operation hieß von Beginn an „Probelauf“.', fx: ['goto', 0] },
    { x: `Geburtstag! Alle kennen dein echtes Datum. Jeder zahlt dir ${M(10)}M.`, fx: ['fromEach', M(10)] },
    { x: `Bunker-TÜV: ${M(40)}M je Bunker, ${M(115)}M je Command HQ.`, fx: ['repairs', M(40), M(115)] },
    { x: 'Zweiter Platz beim Trenchcoat-Wettbewerb.', fx: ['cash', M(10)] },
    { x: 'Beraterhonorar. Der Rat lautete: „Kommt drauf an.“', fx: ['cash', M(25)] },
    { x: 'Schulgeld für die Agentenakademie. Das Zeugnis ist geheim, auch für dich.', fx: ['cash', -M(150)] },
    { x: 'Steuerbescheid geschwärzt zurückgeschickt. Es hat funktioniert.', fx: ['cash', M(20)] },
    { x: 'Deine Tarnidentität wird pensioniert. Ihre Lebensversicherung zahlt an dich.', fx: ['cash', M(100)] },
    { x: 'Du erbst von einem Onkel, den es laut Akte nie gab.', fx: ['cash', M(100)] },
  ],
  chance: [
    { x: 'Bibi ruft Neuwahlen aus. Zum Spaß. Alle Kandidaten heißen Bibi.', fx: ['goto', 39] },
    { x: 'Trump verkauft dir einen Deal. Den besten. Du zahlst.', fx: ['cash', -M(15)] },
    { x: 'Trump verklagt dich, vergisst warum und überweist den Vergleich.', fx: ['cash', M(150)] },
    { x: 'Mitternachts-Post in Großbuchstaben. Dein Aktienkurs springt.', fx: ['cash', M(50)] },
    { x: 'Abfahrt zur nächsten Station. Gehört sie jemandem, zahlst du doppelt.', fx: ['near', 'station'] },
    { x: 'Zählerablesung! Zum nächsten Werk. Gehört es jemandem: 13-facher Wurf.', fx: ['near', 'utility'] },
    { x: 'Falsches Gebäude gestürmt. Drei Felder zurück, leise.', fx: ['back', 3] },
    { x: 'Sie wussten, dass du diese Karte ziehst.', fx: ['jail'] },
    { x: 'Präsidiale Begnadigung, vordatiert und blanko.', fx: ['imm'] },
    { x: 'Schlüsselübergabe in der Safehouse Road. Der Schlüssel passt nirgends.', fx: ['goto', 11] },
    { x: `Du wurdest zum Pressesprecher ernannt. Beruhige alle mit je ${M(50)}M.`, fx: ['toEach', M(50)] },
    { x: 'Codename gewechselt. Beginne die Operation von vorn.', fx: ['goto', 0] },
    { x: `Koalitionskrise! Renovierung: ${M(25)}M je Bunker, ${M(100)}M je Command HQ.`, fx: ['repairs', M(25), M(100)] },
    { x: 'Bowlingabend am Precision Strike Boulevard. Anwesenheit ist Pflicht.', fx: ['goto', 24] },
    { x: `Mazel Tov – Surprise Brit Mila! Du gehörst jetzt offiziell dazu. Die ganze Familie legt zusammen.`, fx: ['brit', M(50)], art: 'scissors' },
    { x: 'Treffpunkt South Mossad Station, Gleis zwei. Es gibt kein Gleis zwei.', fx: ['goto', 5] },
    { x: 'Dein Kontaktmann sitzt im falschen Zug. Ab zur nächsten Station. Gehört sie jemandem, zahlst du doppelt.', fx: ['near', 'station'] },
  ],
};

// Globale Ereignisse: Banner und Erklärung
export const GLOBAL = {
  shabbat: { icon: '🕯️', title: 'Shabbat Rest', text: 'Eine Runde lang zahlt niemand Miete und niemand kauft oder baut. Alle würfeln und ziehen einfach weiter.' },
  mitzvah: { icon: '🎉', title: 'Bar Mitzvah Season', text: 'Alle feiern! Jeder schenkt 5 % seines Geldes in den Jackpot auf Free Parking und bekommt im nächsten Zug einen Extrawurf.' },
  brit: { icon: '✂️', title: 'Surprise Brit Mila!', text: `Willkommen im Club! Jeder Mitspieler schenkt ${M(50)}M.` },
};
