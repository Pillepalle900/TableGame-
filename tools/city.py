# Tel Aviv im echten Maßstab (Meter), gesehen aus dem 40. Stock. Rechnet je Himmelsrichtung ein Bild für die Fenster des Penthouses.
# Aufruf: python city.py <day|dusk> <Breite> <Proben> <Zielordner> [n,w,e,s]
import sys, os, json, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy; from nodes import *
MODE, PX, SPP, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; SIDES = (sys.argv[5] if len(sys.argv) > 5 else 'n,w,e,s').split(','); DUSK = MODE == 'dusk'
bpy.ops.wm.read_factory_settings(use_empty=True); R = random.Random(4711); EYE = 140.; TURN = .1
coast = lambda y: -620 + 55 * sin(y / 760 + .6) + 24 * sin(y / 210) - max(0, -y - 900) * .32
def turn(x, y): return x * cos(TURN) - y * sin(TURN), x * sin(TURN) + y * cos(TURN)

# ---------- Materialien ----------
HAZE = col('#a57f86') if DUSK else col('#b9cede'); FAR = 15000 if DUSK else 11500
def finish(M, sh):
    """Dunst: Je weiter weg, desto mehr Himmelsfarbe"""
    lp = M.n('LightPath'); f = M.math('SUBTRACT', 1., M.math('EXPONENT', M.math('MULTIPLY', lp.outputs['Ray Length'], -1. / FAR))); f = M.math('MULTIPLY', f, lp.outputs['Is Camera Ray']); return M.out(M.shade(f, sh, M.n('Emission', i={0: HAZE, 1: .2 if DUSK else .72}).outputs[0]))
def base(name):
    M = Mat(name); uv = M.n('SeparateXYZ', i={0: M.n('UVMap', uv_map='uv')}); r = M.n('SeparateColor', i={0: M.n('Attribute', attribute_name='rnd').outputs[0]}); return M, uv.outputs[0], uv.outputs[1], r.outputs[0], r.outputs[1], r.outputs[2]
def grid(M, u, v, w, h):
    a, b = M.math('DIVIDE', u, w), M.math('DIVIDE', v, h); return M.math('FLOOR', a), M.math('FLOOR', b), M.math('FRACT', a), M.math('FRACT', b)
def inside(M, x, a, b): return M.math('MULTIPLY', M.step(a, x), M.math('LESS_THAN', x, b))
def lights(M, i, j, r, share):
    """Beleuchtete Fenster, nur am Abend"""
    on = M.step(1 - share, M.rand(i, j, r)); warm = M.mix(M.rand(j, i, r), '#ffb765', '#ffe3b8'); return on, warm, M.math('MULTIPLY', on, M.math('ADD', .5, M.math('MULTIPLY', 2.6, M.rand(i, j, M.math('ADD', r, 5.)))))
def glassy(M, tint, i, j, r, low=.22, rough=.03):
    """Scheibe: dunkler Innenraum hinter spiegelndem Glas, jede Scheibe minimal verkantet"""
    g = M.n('NewGeometry'); w = M.n('CombineXYZ', i={0: M.math('SUBTRACT', M.rand(i, j, r), .5), 1: M.math('SUBTRACT', M.rand(j, i, r), .5), 2: M.math('SUBTRACT', M.rand(r, i, j), .5)})
    no = M.n('VectorMath', operation='NORMALIZE', i={0: M.n('VectorMath', operation='ADD', i={0: g.outputs['Normal'], 1: M.n('VectorMath', operation='SCALE', i={0: w, 'Scale': .022}).outputs[0]}).outputs[0]}).outputs[0]
    f = M.math('MULTIPLY_ADD', M.n('LayerWeight', i={0: .3, 'Normal': no}).outputs[1], .75, low); blind = M.step(.8, M.rand(i, r, j)); dark = M.mix(M.math('MULTIPLY', blind, .55), tint, '#c9ccc9')
    return M.shade(M.n('Clamp', i={0: f}), M.n('BsdfDiffuse', i={0: dark}).outputs[0], M.n('BsdfGlossy', i={0: '#e8f1f6', 1: rough, 'Normal': no}).outputs[0])
def curtain():
    M, u, v, r, st, tn = base('Glasfassade'); w = M.math('MULTIPLY_ADD', st, 1.1, 1.3); i, j, x, y = grid(M, u, v, w, 3.7); mull = M.math('LESS_THAN', x, .07); sp = M.math('LESS_THAN', y, M.math('MULTIPLY_ADD', st, .22, .1))
    tint = M.mix(tn, '#0d2a3f', '#25424c'); tint = M.mix(M.step(.75, st), tint, '#3a3630'); G = glassy(M, tint, i, j, r, .3); fr = M.n('BsdfPrincipled', i={0: M.mix(M.step(.5, tn), '#a9b2b8', '#3b4249'), 'Metallic': .5, 'Roughness': .4}); sh = M.shade(M.math('MAXIMUM', mull, sp), G, fr.outputs[0])
    if DUSK: on, c, p = lights(M, M.math('FLOOR', M.math('DIVIDE', i, 3.)), j, r, .34); sh = M.shade(M.math('MULTIPLY', on, M.math('SUBTRACT', .8, M.math('MAXIMUM', mull, sp))), sh, M.n('Emission', i={0: c, 1: p}).outputs[0])
    return finish(M, sh)
def bands():
    M, u, v, r, st, tn = base('Bänderfassade'); i, j, x, y = grid(M, u, v, 3., 3.4); g = M.math('MULTIPLY', inside(M, y, .3, .86), M.step(M.math('MULTIPLY', M.step(.5, st), .3), x)); wall = M.mix(tn, '#d8d2c4', '#e9e8e3'); wall = M.mix(M.step(.8, tn), wall, '#a98f73'); wall = M.mix(M.math('MULTIPLY', M.noise(M.n('NewGeometry').outputs[0], .05), .35), wall, '#8f8a80')
    sh = M.shade(g, M.n('BsdfPrincipled', i={0: wall, 'Roughness': .8}).outputs[0], glassy(M, '#17252e', i, j, r, .16))
    if DUSK: on, c, p = lights(M, i, j, r, .36); sh = M.shade(M.math('MULTIPLY', on, M.math('MULTIPLY', g, .85)), sh, M.n('Emission', i={0: c, 1: p}).outputs[0])
    return finish(M, sh)
def plaster():
    M, u, v, r, st, tn = base('Putzfassade'); w = M.math('MULTIPLY_ADD', st, 1.6, 2.7); i, j, x, y = grid(M, u, v, w, 3.2); wide = M.math('MULTIPLY', M.rand(i, r, 3.), .2); g = M.math('MULTIPLY', inside(M, y, .3, .78), inside(M, x, M.math('SUBTRACT', .34, wide), M.math('ADD', .64, wide)))
    wall = M.n('ValToRGB', i={0: tn}); e = wall.color_ramp.elements; e[0].color, e[1].color = col('#cfc7b5'), col('#dcd9d0'); [setattr(wall.color_ramp.elements.new(p), 'color', col(c)) for p, c in ((.2, '#c2b292'), (.36, '#d6d0c2'), (.5, '#b89b78'), (.6, '#d3c9b4'), (.7, '#a8a49a'), (.8, '#dfd9c9'), (.9, '#b9a58a'))]
    pos = M.n('NewGeometry').outputs[0]; dirt = M.math('MULTIPLY', M.noise(M.n('VectorMath', operation='MULTIPLY', i={0: pos, 1: (.5, .5, .06)}).outputs[0], 1.), .55); c = M.mix(M.ramp(dirt, .2, .5, 0., .45), wall, '#8b8275')
    shut = M.step(.62, M.rand(i, j, M.math('ADD', r, 2.))); win = M.shade(shut, glassy(M, '#141d23', i, j, r, .12), M.n('BsdfDiffuse', i={0: '#d9d8d2'}).outputs[0]); sh = M.shade(g, M.n('BsdfDiffuse', i={0: c}).outputs[0], win)
    if DUSK: on, k, p = lights(M, i, j, r, .3); sh = M.shade(M.math('MULTIPLY', on, M.math('MULTIPLY', g, .9)), sh, M.n('Emission', i={0: k, 1: p}).outputs[0])
    return finish(M, sh)
def flat(name, c, c2=None, scale=.1, rough=.9, metal=0., glow=0.):
    M = Mat(name); q = c if c2 is None else M.mix(M.ramp(M.noise(M.n('NewGeometry').outputs[0], scale, 6.), .35, .65), c, c2); b = M.n('BsdfPrincipled', i={0: q, 'Roughness': rough, 'Metallic': metal})
    if glow: M.put(b.inputs['Emission Color'], '#ffc37a'); M.put(b.inputs['Emission Strength'], glow)
    return finish(M, b.outputs[0])
def roofing():
    M, u, v, r, st, tn = base('Dach'); c = M.mix(tn, '#aaa69b', '#cfccc3'); c = M.mix(M.step(.66, r), c, '#7b7871'); c = M.mix(M.step(.88, r), c, '#a5684a'); c = M.mix(M.ramp(M.noise(M.n('NewGeometry').outputs[0], .25, 5.), .4, .7, 0., .5), c, '#7f7a70'); return finish(M, M.n('BsdfDiffuse', i={0: c}).outputs[0])
def road():
    M, u, v, r, st, tn = base('Straße'); c = M.mix(M.ramp(M.noise(M.n('NewGeometry').outputs[0], .06, 5.), .3, .7), '#43464a', '#5a5c5e'); x = M.math('ABSOLUTE', M.math('SUBTRACT', M.math('FRACT', M.math('DIVIDE', u, 3.5)), .5)); dash = M.math('MULTIPLY', M.math('LESS_THAN', x, .035), M.math('LESS_THAN', M.math('FRACT', M.math('DIVIDE', v, 9.)), .45)); c = M.mix(M.math('MULTIPLY', dash, .5), c, '#d9d9d4'); b = M.n('BsdfPrincipled', i={0: c, 'Roughness': .75})
    if DUSK: M.put(b.inputs['Emission Color'], '#ffc48a'); M.put(b.inputs['Emission Strength'], .02)
    return finish(M, b.outputs[0])
def leaves():
    M = Mat('Laub'); oi = M.n('ObjectInfo').outputs['Random']; p = M.n('NewGeometry').outputs[0]; c = M.mix(oi, '#44632a', '#7d9347'); c = M.mix(M.ramp(M.noise(p, .9, 5.), .4, .65), c, '#2c451c'); bu = M.n('Bump', i={'Strength': 1., 'Distance': 1.2, 'Height': M.noise(p, 1.1, 5., .7)}); return finish(M, M.n('BsdfDiffuse', i={0: c, 'Normal': bu}).outputs[0])
def paint():
    M = Mat('Autolack'); r = M.n('ObjectInfo').outputs['Random']; q = M.n('ValToRGB', i={0: r}); q.color_ramp.interpolation = 'CONSTANT'; e = q.color_ramp.elements; e[0].color = col('#f2f2f0'); e[1].position = .34; e[1].color = col('#b7babd'); [setattr(q.color_ramp.elements.new(p), 'color', col(c)) for p, c in ((.52, '#2c2e31'), (.7, '#6d7175'), (.82, '#8c1f1c'), (.89, '#22406e'), (.95, '#d8c9a4'))]; return finish(M, M.n('BsdfPrincipled', i={0: q, 'Roughness': .25, 'Coat Weight': .6}).outputs[0])
def sea():
    M = Mat('Meer'); p = M.n('NewGeometry').outputs[0]; xy = M.n('SeparateXYZ', i={0: p}); yy = xy.outputs[1]
    line = M.math('ADD', M.math('ADD', -620., M.math('MULTIPLY', 55., M.math('SINE', M.math('ADD', M.math('DIVIDE', yy, 760.), .6)))), M.math('MULTIPLY', 24., M.math('SINE', M.math('DIVIDE', yy, 210.)))); line = M.math('SUBTRACT', line, M.math('MULTIPLY', .32, M.math('MAXIMUM', 0., M.math('SUBTRACT', M.math('MULTIPLY', yy, -1.), 900.))))
    d = M.math('SUBTRACT', line, xy.outputs[0]); c = M.n('ValToRGB', i={0: M.ramp(M.math('ADD', d, M.math('MULTIPLY', 90., M.noise(p, .006, 5.))), 20., 900.)}); e = c.color_ramp.elements; e[0].color = col('#5fb3ae'); e[1].color = col('#0c3d58'); q = c.color_ramp.elements.new(.25); q.color = col('#1f7d8c')
    foam = M.math('MULTIPLY', M.ramp(d, 46., 8.), M.ramp(M.math('ADD', M.math('SINE', M.math('ADD', M.math('DIVIDE', d, 4.2), M.math('MULTIPLY', 5., M.noise(p, .02)))), M.noise(p, .12)), .95, 1.35)); far = M.n('LightPath').outputs['Ray Length']
    st = M.ramp(far, 300., 6000., .5, .1); bu = M.n('Bump', i={'Strength': st, 'Distance': 1.3, 'Height': M.math('ADD', M.noise(M.n('VectorMath', operation='MULTIPLY', i={0: p, 1: (1., .45, 1.)}).outputs[0], .09, 7., .62), M.math('MULTIPLY', .8, M.noise(p, .012, 3.)))})
    b = M.n('BsdfPrincipled', i={0: M.mix(foam, c, '#f4f7f6'), 'Roughness': M.ramp(far, 300., 9000., .12, .32), 'IOR': 1.33, 'Normal': bu}); return finish(M, b.outputs[0])
sand = flat('Sand', '#e3cf9f', '#cdb684', .05); walk = flat('Gehweg', '#8f8b80', '#77736a', .12); grass = flat('Rasen', '#5f7a36', '#839149', .04); slab = flat('Beton', '#c6c3bb', '#a5a198', .3); metal = flat('Technik', '#9aa0a4', '#6f7579', .8, .5, .6); yellow = flat('Kran', '#d99a1c', rough=.6); lamp = flat('Laternen', '#d8d8d8', glow=42. if DUSK else 0.); solar = flat('Solar', '#14202e', rough=.15, metal=.2)
MATS = [curtain(), bands(), plaster(), roofing(), slab, walk, road(), grass, metal, solar, sand, lamp, yellow]; CUR, BAN, PLA, ROO, SLA, WAL, ROA, GRA, MET, SOL, SAN, LAM, YEL = range(13)
Q = Quads(); houses = []; trees = []; cars = []; roads = []
rnd = lambda: (R.random(), R.random(), R.random())
def ground(P, z, m, along=None):
    Q.add([(*p, z) for p in P], along or [tuple(p) for p in P], rnd(), m)
def box(cx, cy, w, d, z0, z1, m, c=None, r=TURN, roof=None): Q.prism(rect(cx, cy, w, d, r), z0, z1, c or rnd(), m, m if roof is None else roof)

# ---------- Häuser ----------
def clutter(cx, cy, w, d, z, near, c):
    """Dachaufbauten: Brüstung, Treppenhaus, Boiler, Klimageräte"""
    for sx, sy, a, b in ((0, 1, w, .35), (0, -1, w, .35), (1, 0, .35, d), (-1, 0, .35, d)): x, y = turn(sx * (w - .35) / 2, sy * (d - .35) / 2); box(cx + x, cy + y, a, b, z, z + 1.1, SLA, c)
    x, y = turn(R.uniform(-.25, .25) * w, R.uniform(-.25, .25) * d); box(cx + x, cy + y, 4.5, 5.5, z, z + 3, SLA, c, roof=ROO)
    if not near: return
    for _ in range(R.randint(3, 9)):
        x, y = turn(R.uniform(-.42, .42) * w, R.uniform(-.42, .42) * d); k = R.random()
        if k < .45: box(cx + x, cy + y, 1.7, 1.1, z + .5, z + .75, SOL); box(cx + x, cy + y + .9, 1.3, .6, z + .4, z + 1.2, SLA)
        else: s = R.uniform(.9, 2.2); box(cx + x, cy + y, s, s * .8, z, z + R.uniform(.8, 1.8), MET)
def low(cx, cy, w, d, fl, near):
    h, c = fl * 3.2 + .8, rnd(); m = PLA if R.random() < .86 else BAN; box(cx, cy, w, d, 0, h, m, c, roof=ROO); clutter(cx, cy, w, d, h, near, c); houses.append((cx, cy, w, d, h)); near and fl > 4 and SHOW.append((cx, cy, w, d, h))
    if near: # Balkone als echte Platten
        side = R.choice((-1, 1)); n = R.randint(1, 2)
        for ax in (0, 1):
            for q in range(n):
                L = w if ax == 0 else d; bw = R.uniform(.28, .5) * L / n * 1.3; t = (q + .5) / n * L - L / 2
                for f in range(1, fl):
                    x, y = turn(*((t, side * (d / 2 + .7)) if ax == 0 else (side * (w / 2 + .7), t))); a, b = (bw, 1.5) if ax == 0 else (1.5, bw); box(cx + x, cy + y, a, b, f * 3.2 - .1, f * 3.2 + .12, SLA, c); x2, y2 = turn(*((t, side * (d / 2 + 1.4)) if ax == 0 else (side * (w / 2 + 1.4), t))); a, b = (bw, .12) if ax == 0 else (.12, bw); box(cx + x2, cy + y2, a, b, f * 3.2 + .1, f * 3.2 + 1.1, SLA, c)
def shape(kind, cx, cy, w, d, r):
    if kind == 'round': return [(cx + cos(a) * w / 2, cy + sin(a) * w / 2) for a in np.linspace(0, 2 * pi, 40)[:-1]]
    if kind == 'tri':
        P = []
        for k in range(3):
            for s in np.linspace(-.42, .42, 7): a = r + k * 2 * pi / 3 + s; P.append((cx + cos(k * 2 * pi / 3 + r) * w * .3 + cos(a) * w * .26, cy + sin(k * 2 * pi / 3 + r) * w * .3 + sin(a) * w * .26))
        return P
    if kind == 'cham': k = .2; c, s = cos(r), sin(r); return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in [(-w / 2 + k * w, -d / 2), (w / 2 - k * w, -d / 2), (w / 2, -d / 2 + k * d), (w / 2, d / 2 - k * d), (w / 2 - k * w, d / 2), (-w / 2 + k * w, d / 2), (-w / 2, d / 2 - k * d), (-w / 2, -d / 2 + k * d)]]
    return rect(cx, cy, w, d, r)
SHOW = []
def tower(cx, cy, w, d, h, kind='box', m=CUR, r=TURN, pod=True, c=None):
    c = c or rnd(); houses.append((cx, cy, w, d, h))
    if pod: box(cx, cy, w * 1.6, d * 1.5, 0, 14, BAN, r=r, roof=ROO)
    cuts = [(0, 1.)] if kind in ('round', 'tri') or R.random() < .5 else [(0, 1.), (R.uniform(.62, .86), .8)]
    for k, (a, s) in enumerate(cuts):
        top = h * (cuts[k + 1][0] if k + 1 < len(cuts) else 1.); P = shape(kind, cx, cy, w * s, d * s, r); Q.prism(P, h * a, top, c, m, ROO); Q.prism(shape(kind, cx, cy, w * s * 1.012, d * s * 1.012, r), top, top + 1.6, c, SLA, None)
    s = cuts[-1][1]; (kind == 'box' and r == TURN) and SHOW.append((cx, cy, w * s, d * s, h)); Q.prism(shape(kind, cx, cy, w * s * .6, d * s * .6, r), h, h + R.uniform(4, 9), c, MET, ROO)
    if m == BAN and kind == 'box':
        for f in range(5, int(h / 3.4)):
            for q in (-1, 1): x, y = q * (d / 2 + .8) * -sin(r), q * (d / 2 + .8) * cos(r); box(cx + x, cy + y, w * .8, 1.7, f * 3.4 - .15, f * 3.4 + .1, SLA, c, r); x, y = x * (d / 2 + 1.6) / (d / 2 + .8), y * (d / 2 + 1.6) / (d / 2 + .8); box(cx + x, cy + y, w * .8, .1, f * 3.4 + .1, f * 3.4 + 1.1, SLA, c, r)
    if R.random() < .3: box(cx, cy, .7, .7, h + 5, h + R.uniform(16, 32), MET)
# Wahrzeichen und die Türme, die man aus den Fenstern zuerst sieht: x nach Osten, y nach Norden
HERO = [(-95, 235, 30, 26, 128, 'box', BAN), (62, 205, 28, 28, 176, 'cham', CUR), (150, 330, 34, 24, 152, 'box', CUR), (-210, 420, 26, 26, 118, 'box', BAN), (30, 470, 32, 32, 190, 'round', CUR), (235, 235, 30, 30, 122, 'box', BAN), (-330, 640, 40, 20, 96, 'box', BAN), (120, 640, 36, 30, 205, 'box', CUR), (-60, 760, 30, 30, 140, 'cham', CUR), (290, 520, 34, 34, 168, 'box', CUR),
        (215, 60, 30, 34, 158, 'box', CUR), (310, -70, 30, 30, 134, 'cham', BAN), (420, 40, 36, 28, 186, 'box', CUR), (560, -140, 46, 46, 187, 'round', BAN), (660, -70, 52, 52, 169, 'tri', BAN), (600, 30, 40, 40, 154, 'box', BAN), (480, 190, 30, 30, 120, 'box', BAN), (820, 120, 34, 40, 235, 'cham', CUR), (900, -190, 38, 30, 200, 'box', CUR), (700, 300, 32, 32, 176, 'box', CUR), (250, -230, 28, 34, 126, 'box', CUR), (430, -330, 34, 34, 160, 'round', CUR),
        (-420, 60, 60, 18, 58, 'box', BAN), (-455, -230, 70, 18, 64, 'box', BAN), (-440, 330, 64, 18, 72, 'box', BAN), (-430, 640, 58, 20, 66, 'box', BAN), (-465, -560, 60, 18, 70, 'box', BAN), (-180, -160, 26, 26, 98, 'box', CUR), (-255, 120, 22, 26, 78, 'box', BAN), (60, -240, 32, 28, 150, 'box', CUR), (-90, -330, 30, 30, 120, 'cham', BAN)]
for x, y, w, d, h, k, m in HERO: tower(x, y, w, d, h, k, m, R.choice((TURN, TURN, TURN + .3, TURN - .25)))
for _ in range(520):
    z = R.random(); x, y = (R.gauss(900, 260), R.uniform(-3800, 4600)) if z < .5 else (R.uniform(-380, 6500), R.uniform(-5200, 6500)); D = hypot(x, y)
    if D < 330 or x < coast(y) + 200 or any(hypot(x - q[0], y - q[1]) < 62 for q in houses): continue
    s = R.uniform(22, 38); tower(x, y, s, s * R.uniform(.7, 1.1), R.choice((60, 75, 90, 110, 130, 160, 190)) * R.uniform(.85, 1.15), R.choice(('box', 'box', 'box', 'cham', 'round')), R.choice((CUR, BAN, BAN)))
TOW = [(x, y, max(w, d)) for x, y, w, d, h in houses]
near_tower = lambda x, y, m: hypot(x, y) < 48 or any(abs(x - a) < s * .8 + m and abs(y - b) < s * .8 + m for a, b, s in TOW)

# ---------- Straßennetz und Blöcke ----------
def lanes(lo, hi, a, b, wide, every): # Mittelpunkte und Breiten der Straßen
    L, p, k = [], lo, 0
    while p < hi: w = wide if k % every == every - 1 else 12.; L.append((p, w)); p += R.uniform(a, b) + w; k += 1
    return L
XS, YS = lanes(-900, 7000, 62, 96, 26., 5), lanes(-6000, 7500, 74, 128, 25., 4)
for p, w in XS: roads.append(('y', p, w))
for p, w in YS: roads.append(('x', p, w))
for (x0, w0), (x1, w1) in zip(XS, XS[1:]):
    for (y0, v0), (y1, v1) in zip(YS, YS[1:]):
        ax, bx, ay, by = x0 + w0 / 2, x1 - w1 / 2, y0 + v0 / 2, y1 - v1 / 2; cx, cy = turn((ax + bx) / 2, (ay + by) / 2); D = hypot(cx, cy)
        if D > 6800 or cx < coast(cy) + 112: continue
        W, H = bx - ax, by - ay; near = D < 1100; park = R.random() < (.09 if D > 130 else 1); P = [turn(*p) for p in ((ax, ay), (bx, ay), (bx, by), (ax, by))]; ground(P, .16, GRA if park else WAL)
        def spot(u, v): return turn(ax + u, ay + v)
        if D < 2600:
            for _ in range(int((W * H / 70) if park else (W + H) / 3.4)):
                u, v = (R.uniform(3, W - 3), R.uniform(3, H - 3)) if park else R.choice(((R.uniform(1, W - 1), R.choice((1.6, H - 1.6))), (R.choice((1.6, W - 1.6)), R.uniform(1, H - 1)), (R.uniform(4, W - 4), R.uniform(4, H - 4)))); q = spot(u, v)
                if not near_tower(*q, 0): trees.append((*q, R.uniform(1.9, 4.6)))
        if park: continue
        nx, ny = max(1, round(W / R.uniform(22, 27))), max(1, round(H / R.uniform(20, 25))); lw, lh = W / nx, H / ny
        for i in range(nx):
            for j in range(ny):
                if nx > 2 and 0 < i < nx - 1 and R.random() < .3: continue
                x, y = spot((i + .5) * lw + R.uniform(-1, 1), (j + .5) * lh + R.uniform(-1, 1))
                if near_tower(x, y, 13) or R.random() < .05: continue
                f = R.choice((3, 4, 4, 5, 5, 6, 7)) if R.random() < .85 else R.randint(7, 13); low(x, y, lw - R.uniform(4.5, 7.5), lh - R.uniform(4.5, 7.5), f, near)
# Asphalt darunter, Fahrbahnen mit Markierung, Strand, Promenade
for ax, p, w in roads:
    L = np.arange(-6000, 7001, 200.)
    for a, b in zip(L, L[1:]):
        P = [turn(*q) for q in (((p - w / 2, a), (p + w / 2, a), (p + w / 2, b), (p - w / 2, b)) if ax == 'y' else ((a, p + w / 2), (a, p - w / 2), (b, p - w / 2), (b, p + w / 2)))]; mx, my = sum(q[0] for q in P) / 4, sum(q[1] for q in P) / 4
        if hypot(mx, my) > 7200 or mx < coast(my) + 20: continue
        ground(P, .06 if ax == 'y' else .08, ROA, [(0, a), (w, a), (w, b), (0, b)])
        if hypot(mx, my) > 1700: continue
        for _ in range(int(w / 1.5)):
            t, side = R.uniform(a, b), R.choice((-1, 1)); off = side * R.choice((w / 2 - 1.3, w / 2 - 1.3, w / 2 - 4.6) if w < 20 else (w / 2 - 1.3, 2.2, 5.7, 9.2)); q = turn(p + off, t) if ax == 'y' else turn(t, p + off)
            if q[0] > coast(q[1]) + 100: cars.append((*q, TURN + (0 if ax == 'y' else pi / 2) + (pi if side > 0 else 0)))
        if DUSK or hypot(mx, my) < 700:
            for t in np.arange(a, b, 32.):
                for s in (-1, 1): q = turn(p + s * (w / 2 + .6), t) if ax == 'y' else turn(t, p + s * (w / 2 + .6)); box(*q, .18, .18, 0, 8, MET); box(*q, 1.1, .5, 8, 8.3, LAM)
ys = np.arange(-8000, 9001, 25.)
for a, b in zip(ys, ys[1:]):
    ground([(coast(a) + 70, a), (12000, a), (12000, b), (coast(b) + 70, b)], 0, WAL)
    for o0, o1, z, m in ((-6, 74, .22, SAN), (74, 88, .4, SLA), (88, 106, .3, ROA)): ground([(coast(a) + o0, a), (coast(a) + o1, a), (coast(b) + o1, b), (coast(b) + o0, b)], z, m, [(0, a), (o1 - o0, a), (o1 - o0, b), (0, b)])
    if abs(a) < 1700:
        for _ in range(3): cars.append((coast(a) + R.choice((90, 93.5, 100.5, 104)), a + R.uniform(0, 25), .03))
        for k in range(5): x = coast(a) + R.uniform(18, 62); box(x, a + R.uniform(0, 25), 2.6, 2.6, 2.1, 2.35, R.choice((SLA, SLA, YEL)))
        trees.append((coast(a) + 81, a + 4, 2.6))
for y in range(-1500, 2400, 330): box(coast(y) - 78, y, 9, 130, -1, 1.6, SLA, r=0) # Wellenbrecher
for x, y, z, r in ((-150, 330, 0, .8), (205, 400, 0, 2.4), (480, -40, 0, -.6)): # Baukräne
    H = 95 + z; box(x, y, 1.6, 1.6, 0, H, YEL); c, s = cos(r), sin(r); box(x + c * 20, y + s * 20, 62, 1.2, H, H + 1.3, YEL, r=r); box(x - c * 14, y - s * 14, 5, 2.4, H - 3, H, SLA, r=r); box(x, y, 1, 1, H, H + 9, YEL)
for _ in range(26): # Segelboote
    y = R.uniform(-1500, 2600); x = coast(y) - R.uniform(130, 1300); r = R.uniform(0, 6); c, s = cos(r), sin(r); box(x, y, 9, 2.4, -.3, .9, SLA, r=r); P = lambda a, z: (x + c * a, y + s * a, z); Q.add([P(-3.6, 1.6), P(.3, 1.6), P(.3, 13), P(.2, 13)], [(0, 0)] * 4, rnd(), SLA); Q.add([P(.6, 1.6), P(3.8, 1.4), P(.6, 11), P(.6, 11)], [(0, 0)] * 4, rnd(), SLA)
Q.build('Stadt', MATS)
def plane(name, m, x0, x1, z): me = bpy.data.meshes.new(name); me.from_pydata([(x0, -40000, z), (x1, -40000, z), (x1, 40000, z), (x0, 40000, z)], [], [(0, 1, 2, 3)]); me.materials.append(m); bpy.context.collection.objects.link(bpy.data.objects.new(name, me))
plane('Meer', sea(), -45000, -300, -.3); plane('Land', flat('Umland', '#a29c86', '#78805e', .002), -1500, 45000, -1.6)

# ---------- Bäume, Autos ----------
def spread(me, L, f):
    for k, p in enumerate(L): o = bpy.data.objects.new('i', me); loc, rot, sc = f(p); o.location, o.rotation_euler, o.scale = loc, rot, sc; bpy.context.collection.objects.link(o)
LV = leaves(); kinds = []
for k in range(4):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1); o = bpy.context.object; me = o.data; V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); g = np.random.default_rng(k); c = g.normal(size=(14, 3)); c /= np.linalg.norm(c, axis=1)[:, None]; d = V @ c.T; V *= (.72 + .4 * np.clip(d, 0, 1).max(1) ** 5 + g.uniform(-.05, .05, len(V)))[:, None]; me.vertices.foreach_set('co', V.ravel()); me.materials.append(LV); kinds.append(me); bpy.data.objects.remove(o)
for k in range(4): spread(kinds[k], trees[k::4], lambda p: ((p[0], p[1], p[2] * 1.15), (0, 0, p[0]), (p[2], p[2], p[2] * .85)))
cq = Quads(); pq = [(-.9, -2.2), (.9, -2.2), (.9, 2.2), (-.9, 2.2)]; cq.prism(pq, .3, .95, (0, 0, 0), 0, 0); cq.prism([(-.8, -1.7), (.8, -1.7), (.8, .8), (-.8, .8)], .95, 1.5, (0, 0, 0), 1, 0); cm = cq.build('Auto', [paint(), solar]).data; bpy.data.objects.remove(bpy.data.objects['Auto']); spread(cm, cars, lambda p: ((p[0], p[1], .1), (0, 0, p[2]), (1.05, 1, 1.05)))
print('Häuser', len(houses), 'Bäume', len(trees), 'Autos', len(cars), 'Flächen', len(Q.v), flush=True)

# ---------- Licht und Himmel ----------
W = bpy.data.worlds.new('Himmel'); bpy.context.scene.world = W; W.use_nodes = True; M = Mat.__new__(Mat); M.t = W.node_tree; M.t.nodes.clear()
sky = M.n('TexSky'); sky.sky_type = 'MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in {e.identifier for e in sky.bl_rna.properties['sky_type'].enum_items} else 'NISHITA'; AZ = radians(262 if DUSK else 250); EL = radians(1.2 if DUSK else 33); sky.sun_disc = False; sky.sun_elevation = EL; sky.sun_rotation = AZ
tc = M.n('TexCoord').outputs['Generated']; d = M.n('SeparateXYZ', i={0: M.n('NewGeometry').outputs['Incoming']}); up = M.math('MAXIMUM', M.math('MULTIPLY', d.outputs[2], -1.), .015); den = M.math('ADD', up, .11); P = M.n('CombineXYZ', i={0: M.math('DIVIDE', d.outputs[0], den), 1: M.math('DIVIDE', d.outputs[1], den)})
warp = M.n('VectorMath', operation='ADD', i={0: P, 1: M.n('VectorMath', operation='SCALE', i={0: M.n('TexNoise', i={'Vector': P, 'Scale': 1.1, 'Detail': 3.}).outputs[1], 'Scale': .7}).outputs[0]}).outputs[0]
puff = M.ramp(M.noise(warp, .85, 9., .58), .5, .68); wisp = M.math('MULTIPLY', .5, M.ramp(M.noise(M.n('VectorMath', operation='MULTIPLY', i={0: warp, 1: (.35, 1.5, 1.)}).outputs[0], .8, 8., .6), .5, .85)); cl = M.math('MULTIPLY', M.math('MAXIMUM', puff, wisp), M.ramp(up, .02, .1))
light = M.mix(M.noise(warp, 2.6, 6.), '#7c5a62' if DUSK else '#b4bfca', '#ffab78' if DUSK else '#ffffff'); sk = M.n('VectorMath', operation='SCALE', i={0: sky, 'Scale': .62 if DUSK else .095}).outputs[0]; low_ = M.ramp(up, 0., .16, .75, 0.); sk = M.mix(low_, sk, M.n('VectorMath', operation='SCALE', i={0: HAZE[:3], 'Scale': .2 if DUSK else .72}).outputs[0])
c = M.mix(M.math('MULTIPLY', cl, .85), sk, M.n('VectorMath', operation='SCALE', i={0: light, 'Scale': .3 if DUSK else .95}).outputs[0]); M.put(M.n('OutputWorld').inputs[0], M.n('Background', i={0: c, 1: 1.}).outputs[0])
su = bpy.data.lights.new('Sonne', 'SUN'); su.energy = .5 if DUSK else 4.6; su.angle = .009; su.color = col('#ff8a4a')[:3] if DUSK else col('#fff0d8')[:3]; so = bpy.data.objects.new('Sonne', su); so.rotation_euler = (pi / 2 - max(EL, .06), 0, -AZ + pi); bpy.context.collection.objects.link(so)

# ---------- Ortsangaben fürs Spiel: sichtbare Häuser und Straßen, Koordinaten vor der Drehung um TURN ----------
if MODE == 'day' and not os.path.exists(f'{OUT}/places.json'):
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    VV = np.array(Q.v, np.float32); size = np.linalg.norm(VV[:, 2] - VV[:, 0], axis=1); VV = VV[(np.hypot(VV[:, 0, 0], VV[:, 0, 1]) < 2000) & (size > 9)]; tr = BVHTree.FromPolygons(VV.reshape(-1, 3).tolist(), np.arange(len(VV) * 4).reshape(-1, 4).tolist()); E = Vector((0, 0, EYE))
    def sees(p, slack): d = Vector(p) - E; at, *_ = tr.ray_cast(E, d.normalized(), d.length + 50); return at is None or (at - E).length > d.length - slack
    back = lambda x, y: (x * cos(TURN) + y * sin(TURN), -x * sin(TURN) + y * cos(TURN)); H = []; L = []
    for x, y, w, d, h in SHOW:
        D = hypot(x, y)
        if 90 < D < 1500 and all(sees((x * (1 - k), y * (1 - k), h - q), max(w, d)) for k, q in ((.35 * min(w, d) / D, 2), (.35 * min(w, d) / D, min(14, h * .4)))): H.append([round(v, 1) for v in (*back(x, y), w, d, h)])
    for ax, p, w in roads:
        if w < 20: continue
        for g in (1, -1):
            run = [t * g for t in range(100, 1900, 26)]; P = [[round(v, 1) for v in ((p, t) if ax == 'y' else (t, p))] for t in run if sees((*(turn(p, t) if ax == 'y' else turn(t, p)), .3), 12)]
            if len(P) > 9: L.append(P)
    json.dump({'eye': EYE, 'turn': TURN, 'houses': H, 'roads': L}, open(f'{OUT}/places.json', 'w')); print('Orte', len(H), [len(l) for l in L], flush=True)

# ---------- Bilder ----------
import gc, ctypes; Q.v.clear(); Q.uv.clear(); Q.c.clear(); Q.m.clear(); trees.clear(); cars.clear(); VV = tr = None; gc.collect(); ctypes.CDLL('libc.so.6').malloc_trim(0) # Speicher für das Rechnen freigeben
S = cycles(SPP, PX, PX * 4 // 5, exposure=-.1 if DUSK else 0., noise=.035); S.render.use_persistent_data = False; S.cycles.use_auto_tile = True; S.cycles.tile_size = 1024; cam = bpy.data.cameras.new('K'); cam.angle = pi / 2; cam.shift_y = -.1; cam.clip_end = 60000; ko = bpy.data.objects.new('K', cam); bpy.context.collection.objects.link(ko); S.camera = ko; ko.location = (0, 0, EYE)
for k, a in (('n', 0), ('w', pi / 2), ('s', pi), ('e', -pi / 2)):
    if k in SIDES: ko.rotation_euler = (pi / 2, 0, a); S.render.filepath = f'{OUT}/{MODE}-{k}.png'; bpy.ops.render.render(write_still=True); print('fertig', k, flush=True)
