# Operation Tel Aviv

Satirisches 3D-Brettspiel aus Tel Aviv im Browser, lokal (2–6 Spieler an einem Gerät) oder online über Raum-Code. Zehn Figuren zur Auswahl.

**Spielen:** https://pillepalle900.github.io/TableGame-/

- `js/rules.js`: Spielregeln ohne Browser-Abhängigkeit
- `js/data.js`: Felder, Karten, Figurennamen
- `js/world.js`: Brett, Kamera, Würfelphysik (cannon-es), Geld und Besitzkarten (Three.js)
- `js/room.js`, `js/interior.js`, `js/reflect.js`: Penthouse mit eingerechnetem Licht, gerechneter Ausblick auf Tel Aviv, spiegelnder weißer Tisch
- `js/places.js`: Lage der sichtbaren Häuser und Straßen im Ausblick (erzeugt), `js/diorama.js`: Stadtmodell, das am Schabbat aufklappt
- `js/purse.js`: Anlass und Art der kleinen Geldszenen
- `tools/`: Blender-Skripte für Stadt und Penthouse (`tools/build.sh`), im Spiel nicht nötig
- `js/effects.js`: Banner, Konfetti, Lichtbögen, Schabbat-Stimmung, Schere, Haftkäfig
- `js/audio.js`: Klänge, live per Web Audio API erzeugt, dazu Musik aus `sounds/` bei Zahlungen (`geld-zu-anderem-spieler.mp3`: an Mitspieler, `geldabzug.mp3`: an Bank oder Jackpot)
- `js/figures.js`: die zehn Figuren (Körper, Gesicht, Skelett, Armhaltung), groß am Tisch und klein auf dem Brett
- `js/cast.js`: Mitspieler am Tisch: Sitzordnung, Gesten, Blicke, Krone für das größte Vermögen, Namensschilder
- `img/`: Porträts der Figuren für Auswahl und Anzeigen, aus denselben Modellen gerendert, dazu das Logo (`logo.webp`)
- `js/textures.js`: alle gezeichneten Texturen
- `js/market.js`: Börse: 20 Werte, Nachrichtenvorlagen, Gerüchte, Kauf und Verkauf (ohne Browser-Abhängigkeit)
- `js/gadgets.js`, `js/phone.js`: Wandmonitor und Smartphones in 3D, Bedienoberfläche des Handys
- `js/moments.js`, `js/scenes.js`: Zeitplan und Ablauf der Szenen: Ankunft und Abgang per Fahrstuhl, Stromausfall, Beben, Jet, Abfangraketen
- `js/gags.js`, `js/ambient.js`, `js/quirks.js`: kleine Randszenen in den Pausen: Liste und Zeitplan, Aufführung, Gesten
- `js/messages.js`: private Nachrichten zwischen zwei Spielern
- `js/net.js`: Online-Spiel (PeerJS, der Host rechnet)
- `js/main.js`: Oberfläche und Spielfluss

**Globale Ereignisse:** Ab Runde 3 beginnt eine neue Runde mit 35 % Wahrscheinlichkeit mit einem Ereignis, danach sind mindestens zwei Runden Pause (`EVENTS` in `js/rules.js`).
- 🕯️ Shabbat Rest: eine Runde ohne Miete, Käufe, Bauen und Handel (Handel nur zum Begleichen von Schulden).
- 🎉 Bar Mitzvah Season: jeder gibt 5 % in den Jackpot auf Free Parking und bekommt einen Extrawurf.
- ✂️ Surprise Brit Mila (Karte): 50$ von jedem Mitspieler.

**Börse:** Jeder kann jederzeit sein Handy aufnehmen (Knopf unten rechts oder Handy auf dem Tisch antippen) und Aktien oder Krypto handeln, auch außerhalb des eigenen Zuges. Kurse folgen nur den erfundenen Meldungen, nie dem Brett: im Schnitt alle zwei bis drei Züge eine Meldung, rund 80 % davon belanglos, höchstens zwei Eilmeldungen je Partie. KO, JPM und AAPL zahlen beim Überqueren von GO 5, 8 und 10 je Anteil. Bei Bankrott wird das Depot zum Tageskurs verkauft.

**Szenen im Raum:** Stromausfall und Beben kommen höchstens zweimal pro Partie, Jet und Abfangraketen ebenso (`PACE` in `js/moments.js`). Sie ändern weder Geld noch Besitz noch Züge.

**Kleine Randszenen:** 40 am Tisch, 18 draußen vor dem Fenster, etwa alle 24 bis 48 beziehungsweise 42 bis 82 Sekunden und nur, wenn gerade nichts passiert (`PACE` in `js/gags.js`). Nichts wiederholt sich, bevor alles Passende einmal dran war. Der Host würfelt aus, alle sehen dieselbe Szene; im Spielstand steht davon nichts.

**Private Nachrichten:** Im Chat des Handys schreibt man genau einem Mitspieler. Der Text steht nie im Spielstand oder Protokoll. Online leitet ihn der Browser des Hosts nur an den Empfänger weiter, die anderen sehen nur, dass jemand tippt.

**Regeln und Preise:** klassische Regeln mit Versteigerung, 32 Bunkern und 12 HQs in der Bank, 10 % Zinsen auf Pfandfelder. Kaufpreise, Mieten, Baukosten, Karten und Startgeld (1.500) sind die klassischen Originalwerte (`js/data.js`).

Kein Build nötig. Lokal starten: `python3 -m http.server`, dann http://localhost:8000. Tests: `npm test`.

Bibliotheken: three.js, cannon-es, PeerJS (MIT). Schriften: Jost, Lato (OFL).
