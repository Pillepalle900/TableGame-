#!/bin/sh
# Stadt und Penthouse neu rechnen. Braucht Python mit bpy (Blender), numpy und Pillow, etwa 8 GB freien Speicher und einige Stunden Rechenzeit.
# Aufruf aus dem Projektordner: PY=python sh tools/build.sh
set -e
PY=${PY:-python3}; T=${T:-/tmp/telaviv}; mkdir -p "$T" img/city img/room
"$PY" tools/oak.py img/room/oak.webp
"$PY" tools/city.py day 2560 12 "$T"
"$PY" tools/city.py dusk 2560 12 "$T"
"$PY" tools/places.py "$T/places.json" js/places.js
"$PY" tools/shrink.py "$T" img/city
"$PY" tools/penthouse.py bake 16 img/room 2048
