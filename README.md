# Operation Tel Aviv

Satirisches 3D-Brettspiel aus Tel Aviv im Browser, lokal (2–6 Spieler an einem Gerät) oder online über Raum-Code. Zehn Figuren zur Auswahl.

**Spielen:** https://pillepalle900.github.io/monopoly/

- `js/rules.js`: Spielregeln ohne Browser-Abhängigkeit
- `js/data.js`: Felder, Karten, Figurennamen
- `js/world.js`: Brett, Kamera, Würfelphysik (cannon-es), Geld und Besitzkarten (Three.js)
- `js/room.js`, `js/diorama.js`, `js/reflect.js`: Penthouse, Skyline und spiegelnder weißer Tisch
- `js/effects.js`: Banner, Konfetti, Lichtbögen, Schabbat-Stimmung, Schere, Haftkäfig
- `js/audio.js`: Klänge, live per Web Audio API erzeugt, dazu Musik aus `sounds/` bei Zahlungen (`geld-zu-anderem-spieler.mp3`: an Mitspieler, `geldabzug.mp3`: an Bank oder Jackpot)
- `js/figures.js`: die zehn Figuren (Körper, Gesicht, Skelett, Armhaltung), groß am Tisch und klein auf dem Brett
- `js/cast.js`: Mitspieler am Tisch: Sitzordnung, Gesten, Blicke, Krone für das größte Vermögen, Namensschilder
- `img/`: Porträts der Figuren für Auswahl und Anzeigen, aus denselben Modellen gerendert
- `js/textures.js`: alle gezeichneten Texturen
- `js/net.js`: Online-Spiel (PeerJS, der Host rechnet)
- `js/main.js`: Oberfläche und Spielfluss

**Globale Ereignisse:** Ab Runde 3 beginnt eine neue Runde mit 35 % Wahrscheinlichkeit mit einem Ereignis, danach sind mindestens zwei Runden Pause (`EVENTS` in `js/rules.js`).
- 🕯️ Shabbat Rest: eine Runde ohne Miete, Käufe, Bauen und Handel (Handel nur zum Begleichen von Schulden).
- 🎉 Bar Mitzvah Season: jeder gibt 5 % in den Jackpot auf Free Parking und bekommt einen Extrawurf.
- ✂️ Surprise Brit Mila (Karte): 70M von jedem Mitspieler.

**Regeln und Preise:** klassische Regeln mit Versteigerung, 32 Bunkern und 12 HQs in der Bank, 10 % Zinsen auf Pfandfelder. Alle Beträge sind klassische Werte × 1,3, auf volle 10 gerundet, mindestens 10 (`M()` in `js/data.js`). Ausnahme ist das Startgeld mit glatten 2.000 (`START_CASH`).

Kein Build nötig. Lokal starten: `python3 -m http.server`, dann http://localhost:8000. Tests: `npm test`.

Bibliotheken: three.js, cannon-es, PeerJS (MIT). Schriften: Jost, Lato (OFL).
