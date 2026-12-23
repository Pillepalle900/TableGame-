# Monopoly: Geopolitik Edition 3D

Satirisches 3D-Brettspiel im Browser, lokal (2–6 Spieler an einem Gerät) oder online über Raum-Code.

**Spielen:** https://pillepalle900.github.io/monopoly/

- `js/rules.js`: Spielregeln ohne Browser-Abhängigkeit
- `js/data.js`: Felder und Karten
- `js/world.js`, `js/diorama.js`, `js/textures.js`: 3D-Welt (Three.js, Würfelphysik mit cannon-es)
- `js/net.js`: Online-Spiel (PeerJS, der Host rechnet)
- `js/main.js`: Oberfläche und Spielfluss

Kein Build nötig. Lokal starten: `python3 -m http.server`, dann http://localhost:8000. Tests: `npm test`.

`tel-aviv.jpg`: © picture alliance / DUMONT Bildarchiv / E. Wrba. Fehlt die Datei, zeichnet das Spiel eine eigene Skyline.
Bibliotheken: three.js, cannon-es, PeerJS (MIT). Schriften: Barlow Condensed (OFL), Special Elite (Apache 2.0).
