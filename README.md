# Mossadopoly

Satirisches 3D-Brettspiel aus Tel Aviv im Browser, lokal (2–6 Spieler an einem Gerät) oder online über Raum-Code. Acht Figuren zur Auswahl.

**Spielen:** https://pillepalle900.github.io/monopoly/

- `js/rules.js`: Spielregeln ohne Browser-Abhängigkeit
- `js/data.js`: Felder, Karten, Figurennamen
- `js/world.js`: Brett, Kamera, Würfelphysik (cannon-es), Geld und Besitzkarten (Three.js)
- `js/room.js`, `js/diorama.js`: Wohnzimmer und Tel Aviv vor dem Fenster
- `js/effects.js`: Banner, Konfetti, Lichtbögen, Schabbat-Stimmung, Schere, Haftkäfig
- `js/audio.js`: alle Klänge, live per Web Audio API erzeugt
- `js/tokens.js`: die acht Spielfiguren
- `js/textures.js`: alle gezeichneten Texturen
- `js/net.js`: Online-Spiel (PeerJS, der Host rechnet)
- `js/main.js`: Oberfläche und Spielfluss

**Globale Ereignisse:** Ab Runde 3 beginnt eine neue Runde mit 35 % Wahrscheinlichkeit mit einem Ereignis, danach sind mindestens zwei Runden Pause (`EVENTS` in `js/rules.js`).
- 🕯️ Shabbat Rest: eine Runde ohne Miete, Käufe, Bauen und Handel (Handel nur zum Begleichen von Schulden).
- 🎉 Bar Mitzvah Season: jeder gibt 5 % in den Jackpot auf Free Parking und bekommt einen Extrawurf.
- ✂️ Surprise Brit Mila (Karte): 50M von jedem Mitspieler.

Kein Build nötig. Lokal starten: `python3 -m http.server`, dann http://localhost:8000. Tests: `npm test`.

`tel-aviv.jpg` (© picture alliance / DUMONT Bildarchiv / E. Wrba) wird vom Spiel nicht mehr verwendet.
Bibliotheken: three.js, cannon-es, PeerJS (MIT). Schriften: Jost, Lato (OFL).
