# Mossadopoly

Satirisches 3D-Brettspiel aus Tel Aviv im Browser, lokal (2–6 Spieler an einem Gerät) oder online über Raum-Code. Acht Figuren zur Auswahl.

**Spielen:** https://pillepalle900.github.io/monopoly/

- `js/rules.js`: Spielregeln ohne Browser-Abhängigkeit
- `js/data.js`: Felder, Karten, Figurennamen
- `js/world.js`: Brett, Kamera, Würfelphysik (cannon-es), Geld und Besitzkarten (Three.js)
- `js/room.js`, `js/diorama.js`: Wohnzimmer und Tel Aviv vor dem Fenster
- `js/tokens.js`: die acht Spielfiguren
- `js/textures.js`: alle gezeichneten Texturen
- `js/net.js`: Online-Spiel (PeerJS, der Host rechnet)
- `js/main.js`: Oberfläche und Spielfluss

Kein Build nötig. Lokal starten: `python3 -m http.server`, dann http://localhost:8000. Tests: `npm test`.

`tel-aviv.jpg` (© picture alliance / DUMONT Bildarchiv / E. Wrba) wird vom Spiel nicht mehr verwendet.
Bibliotheken: three.js, cannon-es, PeerJS (MIT). Schriften: Jost, Lato (OFL).
