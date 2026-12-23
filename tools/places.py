# Orte aus city.py ins Spiel übertragen: 0,5 Spieleinheiten je Meter, Blickpunkt auf Höhe -1. Aufruf: python places.py <places.json> <js/places.js>
import json, sys; from math import hypot
d = json.load(open(sys.argv[1])); K = .5; f = lambda v: round(v * K, 1); P = lambda x, y: (f(x), f(-y))
H = sorted(d['houses'], key=lambda h: -h[2] * h[4] / hypot(h[0], h[1]) ** 1.6)[:240]
def run(r): # längstes Stück ohne Lücke
    best, cur = [], [r[0]]
    for a, b in zip(r, r[1:]):
        if hypot(b[0] - a[0], b[1] - a[1]) > 60: best = max(best, cur, key=len); cur = []
        cur.append(b)
    return max(best, cur, key=len)
R = sorted((run(r) for r in d['roads']), key=lambda r: -len(r) / hypot(*r[0]) ** .3); R = [r[:36] for r in R if len(r) > 9 and hypot(*r[0]) < 900][:24]
open(sys.argv[2], 'w').write('// Erzeugt mit tools/places.py: sichtbare Häuser {x, z, w, h, d} und Straßen [x, z] der gerechneten Stadt, dazu die Drehung des Stadtrasters.\nexport const TURN = %s;\nexport const HOUSES = %s.map(([x, z, w, h, d]) => ({ x, z, w, h, d }));\nexport const ROADS = %s;\n' % (d['turn'], json.dumps([[*P(h[0], h[1]), f(h[2]), f(h[4]), f(h[3])] for h in H], separators=(',', ':')), json.dumps([[P(*p) for p in r] for r in R], separators=(',', ':'))))
