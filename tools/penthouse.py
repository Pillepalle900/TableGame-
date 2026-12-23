# Penthouse: Möbel, Wände und Decke modellieren, Licht einrechnen (einmal Tageslicht, einmal Lampen) und als Netz plus Texturen ausgeben.
# Einheiten und Achsen wie im Spiel (x, y nach oben, z zur Rückwand), y = 0 ist hier der Boden. Aufruf: python penthouse.py <preview|bake> <Proben> <Zielordner> [Texturgröße] [Gruppen]
import sys, os, json, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy; from nodes import *
MODE, SPP, OUT = sys.argv[1], int(sys.argv[2]), sys.argv[3]; SIZE = int(sys.argv[4]) if len(sys.argv) > 4 and MODE == 'bake' else 1024; ONLY = sys.argv[5].split(',') if len(sys.argv) > 5 else ['floor', 'wall', 'furn', 'fine']
bpy.ops.wm.read_factory_settings(use_empty=True); R = random.Random(77); W, N, S_, H = 88., -88., 70., 88.   # halbe Breite, Fensterfront, Rückwand, Höhe
LIFT = dict(x=40., w=17., h=36.5); tau = 2 * pi

# ---------- Materialien (alles matt gerechnet, Glanz kommt im Spiel dazu) ----------
def mat(name, make):
    M = Mat(name); p = M.n('NewGeometry').outputs[0]; r = make(M, p); c, no = r if isinstance(r, tuple) else (r, None); b = M.n('BsdfDiffuse', i={0: c}); no is not None and M.put(b.inputs['Normal'], no); return M.out(b.outputs[0])
def bump(M, h, s=.4, d=.1): return M.n('Bump', i={'Strength': s, 'Distance': d, 'Height': h}).outputs[0]
def stretch(M, p, s): return M.n('VectorMath', operation='MULTIPLY', i={0: p, 1: s}).outputs[0]
def wood(a, b, s=(3., 3., .12)):
    def f(M, p): q = stretch(M, p, s); g = M.math('ADD', M.math('MULTIPLY', M.noise(q, .8, 6., .6), .7), M.math('MULTIPLY', M.noise(q, 6., 3.), .3)); return M.mix(M.ramp(g, .3, .7), a, b)
    return f
def marble(a, b, sc=.09):
    def f(M, p):
        w = M.n('VectorMath', operation='ADD', i={0: p, 1: M.n('VectorMath', operation='SCALE', i={0: M.n('TexNoise', i={'Vector': p, 'Scale': sc, 'Detail': 5.}).outputs[1], 'Scale': 9.}).outputs[0]}).outputs[0]
        v = M.ramp(M.math('ABSOLUTE', M.math('SUBTRACT', M.noise(w, sc * .8, 7., .6), .5)), 0., .045, 1., 0.); return M.mix(M.math('MULTIPLY', v, .8), M.mix(M.ramp(M.noise(p, sc * 1.6, 5.), .35, .7), a, '#e2e0dc' if a == '#f1efeb' else a), b)
    return f
def cloth(a, b, sc=7.): return lambda M, p: (M.mix(M.ramp(M.noise(p, sc, 4., .7), .3, .7), a, b), bump(M, M.noise(p, sc * 1.4, 4., .75), .5, .12))
def plain(c): return lambda M, p: M.mix(0., c, c)
def travertine(M, p): q = stretch(M, p, (.35, .35, 2.2)); return M.mix(M.ramp(M.noise(q, .35, 7., .62), .3, .72), '#cbbca3', '#e6dbc7'), bump(M, M.noise(q, 1.6, 5.), .25, .1)
T = {k: mat(k, f) for k, f in dict(plaster=plain('#ebe9e4'), ceil=plain('#f2f1ee'), walnut=wood('#5a4433', '#86684f'), oak=wood('#a58d6e', '#c4b193'), marble=marble('#f1efeb', '#8d8a88'), nero=marble('#1c1d1f', '#8f8a80', .12), stone=travertine, linen=cloth('#cfc8bb', '#e3ddd2'), sage=cloth('#6f7a6a', '#8b9583'), rust=cloth('#a65f3c', '#c07a52'), navy=cloth('#2d3c50', '#43546b'), cream=cloth('#e6e0d3', '#f5f1e8', 9.), cognac=cloth('#7b4527', '#9a5c36', 2.5),
    black=plain('#17181a'), dark=plain('#2b2d30'), brass=plain('#b08a4c'), steel=plain('#aeb3b7'), white=plain('#eeeeec'), soil=plain('#3a2c21'), pot=cloth('#b7afa3', '#cfc8bd', 3.), sheer=plain('#f3f0ea'), leaf=plain('#4c6b35'), bark=wood('#6b5641', '#8c755a'), cabinet=plain('#3b4043'), rug=cloth('#bdb4a4', '#d8d1c3', 5.)).items()}
def books():
    M = Mat('books'); c = M.n('Attribute', attribute_name='tint').outputs[0]; return M.out(M.n('BsdfDiffuse', i={0: c}).outputs[0])
T['books'] = books()
def glow(name, c, k):
    M = Mat(name); return M.out(M.n('Emission', i={0: c, 1: k}).outputs[0])
LAMPS = [('cove', '#ffd9a8', 16.), ('spot', '#ffdcae', 34.), ('shade', '#ffd29a', 13.), ('strip', '#ffcf96', 20.)]; T |= {n: glow(n, c, 0.) for n, c, _ in LAMPS}
GLOSS = dict(marble=.5, nero=.8, brass=.9, steel=.9, black=.7, cabinet=.3, walnut=.18, oak=.15, cognac=.2, white=.5, leaf=.18)

# ---------- Netze ----------
G = {'wall': [], 'furn': [], 'fine': []}
def mesh(V, F, m, group='furn', at=(0, 0, 0), yaw=0., tint=None, smooth=True, gloss=None):
    """V in Spielachsen; Drehung um y, dann verschieben"""
    c, s = cos(yaw), sin(yaw); P = [(at[0] + x * c + z * s, -(at[2] - x * s + z * c), at[1] + y) for x, y, z in V]; me = bpy.data.meshes.new(m); me.from_pydata(P, [], [tuple(f) for f in F]); me.materials.append(T[m]); n = len(me.vertices)
    me.attributes.new('gloss', 'FLOAT', 'POINT').data.foreach_set('value', [GLOSS.get(m, 0.) if gloss is None else gloss] * n); a = me.attributes.new('tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', list(col(tint) if tint else (1, 1, 1, 1)) * n)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(m, me); bpy.context.collection.objects.link(o); G[group].append(o); return o
def pillow(w, h, d, r=.4, puff=0., n=0):
    """Quader mit runden Kanten; puff wölbt die Flächen wie ein Kissen"""
    H3 = (w / 2, h / 2, d / 2); r = min(r, min(H3) * .99); V, F = [], []
    def ts(a): e = r / a; return np.linspace(-1, 1, n + 1) if n else np.array([-1, -1 + e * .45, -1 + e, 1 - e, 1 - e * .45, 1])
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        for sg in (-1, 1):
            A, B = ts(H3[u]), ts(H3[v]); b0 = len(V)
            for a in A:
                for b in B:
                    p = np.zeros(3); p[ax], p[u], p[v] = sg * H3[ax], a * H3[u], b * H3[v]; core = np.clip(p, [-(q - r) for q in H3], [q - r for q in H3]); k = p - core; L = np.linalg.norm(k); p = core + k / L * r if L > 1e-9 else p; p[ax] += sg * puff * (1 - a * a) * (1 - b * b); V.append(tuple(p))
            nb = len(B)
            for i in range(len(A) - 1):
                for j in range(nb - 1): q = [b0 + i * nb + j, b0 + (i + 1) * nb + j, b0 + (i + 1) * nb + j + 1, b0 + i * nb + j + 1]; F.append(q if sg > 0 else q[::-1])
    return V, F
def soft(x, y, z, w, h, d, m, r=.4, puff=0., n=0, yaw=0., tilt=0., at=(0, 0), g='furn', **k):
    """Mittelpunkt x, z; y = Unterkante; at/yaw = Möbelursprung und Drehung"""
    V, F = pillow(w, h, d, r, puff, n); c, s = cos(tilt), sin(tilt); return mesh([(x + a, y + h / 2 + b * c - e * s, z + b * s + e * c) for a, b, e in V], F, m, g, (at[0], 0, at[1]), yaw, **k)
def cube(x0, x1, y0, y1, z0, z1, m, g='wall', **k): return mesh([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, g, smooth=False, **k)
def quad(P, m, g='wall', nu=1, nv=1, **k):
    A = [np.array(p, float) for p in P]; V = [tuple((A[0] * (1 - u) + A[1] * u) * (1 - v) + (A[3] * (1 - u) + A[2] * u) * v) for v in np.linspace(0, 1, nv + 1) for u in np.linspace(0, 1, nu + 1)]; return mesh(V, [(i + j * (nu + 1), i + 1 + j * (nu + 1), i + 1 + (j + 1) * (nu + 1), i + (j + 1) * (nu + 1)) for j in range(nv) for i in range(nu)], m, g, smooth=False, **k)
def lathe(P, m, at, n=28, g='furn', **k):
    V = [(r * cos(a), y, r * sin(a)) for r, y in P for a in np.linspace(0, tau, n, endpoint=False)]; return mesh(V, [(i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n) for i in range(len(P) - 1) for j in range(n)], m, g, at, **k)
def tube(P, r, m, n=8, g='furn', **k):
    P = [np.array(p, float) for p in P]; V, F = [], []
    for i, p in enumerate(P):
        d = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; d /= np.linalg.norm(d); a = np.cross(d, (0, 1, 0) if abs(d[1]) < .9 else (1, 0, 0)); a /= np.linalg.norm(a); b = np.cross(d, a); q = r[i] if isinstance(r, (list, tuple)) else r; V += [tuple(p + q * (cos(t) * a + sin(t) * b)) for t in np.linspace(0, tau, n, endpoint=False)]
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)] + [tuple(range(n))[::-1], tuple(range(n * (len(P) - 1), n * len(P)))]; return mesh(V, F, m, g, **k)

# ---------- Hülle ----------
FL = quad([(-W, 0, S_), (W, 0, S_), (W, 0, N), (-W, 0, N)], 'oak', 'wall'); G['wall'].remove(FL)
tx, tz0, tz1, up = 58., -58., 42., 3.4   # vertieftes Deckenfeld mit Lichtvoute
for P in ([(-W, N), (W, N), (W, tz0), (-W, tz0)], [(-W, tz1), (W, tz1), (W, S_), (-W, S_)], [(-W, tz0), (-tx, tz0), (-tx, tz1), (-W, tz1)], [(tx, tz0), (W, tz0), (W, tz1), (tx, tz1)]): quad([(x, H, z) for x, z in P], 'ceil')
quad([(x, H + up, z) for x, z in ((-tx - 3, tz0 - 3), (tx + 3, tz0 - 3), (tx + 3, tz1 + 3), (-tx - 3, tz1 + 3))], 'ceil')
for a, b, c, d in ((-tx, tz0, tx, tz0), (tx, tz0, tx, tz1), (tx, tz1, -tx, tz1), (-tx, tz1, -tx, tz0)): quad([(a, H, b), (c, H, d), (c, H + 1.1, d), (a, H + 1.1, b)], 'ceil'); ox, oz = (0, -1.6 if b == tz0 else 1.6) if b == d else (1.6 if a > 0 else -1.6, 0); quad([(a + ox * .4, H + 1.0, b + oz * .4), (c + ox * .4, H + 1., d + oz * .4), (c + ox, H + 1., d + oz), (a + ox, H + 1., b + oz)][::-1 if b == tz0 or a == c > 0 else 1], 'cove')
SPOTS = [(x, z) for x in np.arange(-77, 78, 22) for z in (-73, 56)] + [(s * 73, z) for s in (-1, 1) for z in np.arange(-51, 40, 22)]
for x, z in SPOTS: lathe([(1.5, 0), (1.25, 0), (1.2, .5)], 'white', (x, H - .04, z), 20, 'fine'); mesh([(1.2 * cos(a), H - .02, 1.2 * sin(a)) for a in np.linspace(0, tau, 20, endpoint=False)], [tuple(range(20))], 'spot', 'fine', (x, 0, z))
def wall(x0, x1, y0, y1, m, z=S_): quad([(x1, y0, z), (x0, y0, z), (x0, y1, z), (x1, y1, z)], m)
o, X = LIFT['w'] / 2, LIFT['x']
wall(-W, -56, 0, H, 'plaster'); wall(-56, 19, 0, H, 'black'); wall(61, W, 0, H, 'plaster')
for x0, x1, y0, y1 in ((19, X - o, 0, LIFT['h']), (X + o, 61, 0, LIFT['h']), (19, 61, LIFT['h'], H)): wall(x0, x1, y0, y1, 'stone')
for y in (18.2, 36.5, 54.7, 72.9): [cube(a, b, y - .08, y + .08, S_ - .05, S_, 'dark') for a, b in (((19, X - o), (X + o, 61)) if y < LIFT['h'] else ((19, 61),))]
for x in np.arange(-55.2, 18.8, 2.3): # Lamellen aus Nussbaum
    ys = np.linspace(0, H, 13); V = [(x + a, y, S_ - b) for y in ys for a, b in ((-.62, 0), (-.62, 1.5), (.62, 1.5), (.62, 0))]; mesh(V, [(i * 4 + j, i * 4 + 4 + j, i * 4 + 5 + j, i * 4 + 1 + j) for i in range(12) for j in range(3)], 'walnut', 'fine', smooth=False)
# Fensterprofile
def bar(x0, x1, y0, y1, z0, z1): cube(x0, x1, y0, y1, z0, z1, 'dark', 'fine', gloss=.35)
bar(-W, W, 0, 1.1, N, N + 1.6); bar(-W, W, H - 2.4, H, N, N + 1.8)
for s in (-1, 1): a, b = sorted((s * W, s * (W - 1.6))); bar(a, b, 0, 1.1, N, S_); bar(a, b, H - 2.4, H, N, S_)
for i in range(9):
    x = -W + i * 22; w = .45 if 0 < i < 8 else 1.6
    for y0, y1 in ((0, 26), (26, 52), (52, H)): bar(x - w, x + w, y0, y1, N, N + 1.9)
for s in (-1, 1):
    for i in range(1, 8):
        z = N + i * 22; a, b = sorted((s * W, s * (W - 1.9)))
        if z < S_ - 3:
            for y0, y1 in ((0, 26), (26, 52), (52, H)): bar(a, b, y0, y1, z - .45, z + .45)
def curtain(x0, z0, x1, z1):
    L = hypot(x1 - x0, z1 - z0); n = int(L * 3.2); nx, nz = (z1 - z0) / L, -(x1 - x0) / L; ys = [.3, 8, 20, 36, 54, 71, H - 1.2]; V = []
    for y in ys:
        for i in range(n + 1): t = i / n; k = (.55 + .35 * (1 - y / H)) * sin(t * L * 1.75 + .4 * sin(t * 9)); V.append((x0 + (x1 - x0) * t + nx * k, y, z0 + (z1 - z0) * t + nz * k))
    mesh(V, [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(len(ys) - 1) for i in range(n)], 'sheer', 'fine')
for s in (-1, 1): curtain(s * (W - 3.4), S_ - 1, s * (W - 3.4), S_ - 13); curtain(s * (W - 3.4), N + 3, s * (W - 3.4), N + 13); curtain(s * (W - 3), N + 3.4, s * (W - 13), N + 3.4)

# ---------- Einbauten an der Rückwand ----------
def shelf():
    x0, x1, y1, z0 = -84.6, -58., 58., S_ - 6.5; n = 3; w = (x1 - x0) / n; ys = [0, 9, 18.5, 28, 37.5, 47, 57.2]
    quad([(x1, 0, S_ - .3), (x0, 0, S_ - .3), (x0, y1, S_ - .3), (x1, y1, S_ - .3)], 'walnut', 'furn')
    for i in range(n + 1): cube(x0 + i * w - .3, x0 + i * w + .3, 0, y1, z0, S_ - .3, 'walnut', 'furn')
    for y in ys: cube(x0, x1, y, y + .7, z0 + .1, S_ - .3, 'walnut', 'furn'); y > 9 and cube(x0 + .4, x1 - .4, y - .12, y, z0 + .7, z0 + 1., 'strip', 'fine')
    for i in range(n): cube(x0 + i * w + .35, x0 + (i + 1) * w - .35, .7, 8.9, z0 - .15, z0 + .4, 'walnut', 'furn')
    cols = ['#8c2f24', '#23425c', '#d8cfbd', '#3e5a45', '#b98a3e', '#5a5550', '#e9e4d8', '#6e2b3c', '#2c2c30', '#a9704a', '#7d8f9a', '#c9bfa9']
    for r, y in enumerate(ys[1:-1]):
        for i in range(n):
            a, b = x0 + i * w + .5, x0 + (i + 1) * w - .5; k = (r * 3 + i * 5) % 7; y += 0; base = y + .7
            if k in (1, 4): lathe([(0, 0), (1.3, 0), (1.9, 1.6), (1.6, 3.4), (.7, 4.6), (.8, 5.2)], R.choice(('white', 'pot', 'nero')), (a + 2.6, base, z0 + 3.4), 20); a += 5.4
            if k == 2: lathe([(0, 0), (1.5, 0), (1.5, .4), (.25, .6), (.25, 2.2)] + [(2.1 * sin(t), 4.2 - 2.1 * cos(t)) for t in np.linspace(.15, pi, 10)], 'brass', (a + 2.6, base, z0 + 3.2), 20); a += 5.4
            stop = b - (R.uniform(0, 3.5))
            while a < stop - 1: t = R.uniform(.45, 1.15); h = R.uniform(5., 7.3); cube(a, a + t - .06, base, base + h, z0 + 1. + R.uniform(0, .5), z0 + 5.4, 'books', 'furn', tint=R.choice(cols)); a += t
shelf()
# Schwebende Konsole unter dem Monitor
soft(-19, 6, S_ - 5, 62, 4.6, 8, 'walnut', .15); soft(-19, 10.6, S_ - 5, 62.6, .7, 8.6, 'marble', .12); cube(-49, 11, 5.86, 5.98, S_ - 6, S_ - 5, 'strip', 'fine')
for x in np.arange(-34.4, 11, 15.5): cube(x - .06, x + .06, 6.1, 10.5, S_ - 9.06, S_ - 8.9, 'black', 'furn')
lathe([(0, 0), (1.6, 0), (2.3, 2.2), (1.7, 5.4), (.8, 7), (.95, 7.8)], 'nero', (9.4, 11.3, S_ - 5), 28); lathe([(0, 0), (1.1, 0), (1.5, 1.4), (1.1, 3.3), (.6, 4.2)], 'white', (6.2, 11.3, S_ - 4.2), 24)
for k, (w, c) in enumerate(((6.4, '#d8cfbd'), (5.8, '#23425c'), (5.2, '#a9704a'))): cube(-46 - w / 2, -46 + w / 2, 11.3 + k * .75, 12. + k * .75, S_ - 7, S_ - 3, 'books', 'furn', tint=c)
# Küchenzeile mit hohen Schränken
kx = [62, 70.6, 79.2, 87.8]
for a, b in zip(kx, kx[1:]): soft((a + b) / 2, .6, S_ - 5, b - a - .12, 27.4, 10, 'cabinet', .1); soft((a + b) / 2, 28.2, S_ - 5, b - a - .12, 27, 10, 'cabinet', .1); cube(b - 1., b - .75, 22, 27, S_ - 10.5, S_ - 10.1, 'brass', 'furn'); cube(b - 1., b - .75, 29, 34, S_ - 10.5, S_ - 10.1, 'brass', 'furn')
cube(71.6, 78.2, 14.5, 21.5, S_ - 10.2, S_ - 9.9, 'black', 'furn'); cube(72.2, 77.6, 21.9, 22.2, S_ - 10.6, S_ - 10.2, 'steel', 'furn'); cube(61.9, 88, 55.4, H, S_ - 9.8, S_, 'plaster')
# Kücheninsel aus Marmor, Hocker, Pendelleuchten
ix, z0, z1 = 70., -6., 38.; soft(ix, 15.2, (z0 + z1) / 2, 13, 1.1, z1 - z0, 'marble', .14); [soft(ix, 0, z, 13, 15.3, 1.1, 'marble', .14) for z in (z0 + .55, z1 - .55)]; soft(ix + 1.6, .2, (z0 + z1) / 2, 8.6, 15, z1 - z0 - 2.4, 'cabinet', .1)
tube([(ix + 3.5, 16.2, 22), (ix + 3.5, 22, 22)] + [(ix + 3.5 - 2 + 2 * cos(t), 22 + 2 * sin(t), 22) for t in np.linspace(.3, pi, 9)] + [(ix - .5, 20.8, 22)], .28, 'brass', 10); cube(ix + .2, ix + 4.6, 16.29, 16.33, 17, 27, 'black', 'furn')
lathe([(0, .5), (1, .3), (2.8, 1.4), (3, 1.9), (2.8, 1.8), (.9, .7)], 'walnut', (ix - 1, 16.2, 4), 28)
for k in range(9): a = k * 2.4; r = .25 + k * .19; lathe([(.82 * sin(t), .82 - .82 * cos(t)) for t in np.linspace(.05, pi - .05, 8)], 'books', (ix - 1 + r * cos(a), 16.9 + (k % 3) * .25, 4 + r * sin(a)), 12, tint=R.choice(('#d8772a', '#e09a36', '#b9c23c', '#c94a2c')))
for z in (1, 11, 21, 31): lathe([(0, 10.6), (2.5, 10.6), (2.75, 11.1), (2.6, 11.7), (0, 12)], 'cognac', (ix - 9.6, 0, z), 26); lathe([(0, 0), (2.6, 0), (2.6, .3), (.4, .6), (.36, 10.6)], 'brass', (ix - 9.6, 0, z), 22); tube([(ix - 9.6 + 2. * cos(t), 4.2, z + 2. * sin(t)) for t in np.linspace(0, tau, 22)], .16, 'brass', 6)
for z in (4, 16, 28): tube([(ix, 41, z), (ix, H, z)], .07, 'black', 6, 'fine'); lathe([(3.3, 0), (3.1, 1.6), (2.1, 4.2), (.5, 5.2)], 'black', (ix, 36.6, z), 26, 'fine'); lathe([(.4, 5.1), (2.05, 4.1), (3.02, 1.6), (3.24, 0)], 'brass', (ix, 36.6, z), 26, 'fine'); lathe([(1.3 * sin(t), 1.9 - 1.3 * cos(t)) for t in np.linspace(.05, pi - .05, 9)], 'shade', (ix, 36.6, z), 16, 'fine')

# ---------- Sitzgruppe im Westen ----------
def sofa(x, z, yaw, w=27., m='linen', pil=('rust', 'navy', 'cream')):
    A = dict(at=(x, z), yaw=yaw); n = 3; s = (w - 5) / n; soft(0, 1.6, 0, w, 3, 11, m, .5, **A)
    for q in (-1, 1): soft(q * (w / 2 - 1.3), 1.7, .1, 2.6, 8.2, 11, m, .9, .12, 8, **A); [tube([(0, 0, 0), (0, 1.8, 0)], .3, 'black', 8).data.transform(__import__('mathutils').Matrix.Translation((x + a * cos(yaw) + b * sin(yaw), -(z - a * sin(yaw) + b * cos(yaw)), 0))) for a, b in ((q * (w / 2 - 1.6), 4.6), (q * (w / 2 - 1.6), -4.6))]
    for i in range(n): X = (i - (n - 1) / 2) * s; soft(X, 4.5, 1.2, s - .12, 2.9, 8.6, m, .9, .5, 10, **A); soft(X, 6.6, -3.6, s - .3, 7.6, 2.9, m, 1.2, .6, 10, tilt=-.16, **A)
    soft(0, 2, -4.9, w - 2, 8.6, 1.6, m, .7, **A)
    for k, (X, c) in enumerate(zip((-w / 2 + 5, w / 2 - 5.2, w / 2 - 8.6), pil)): soft(X, 7.2, -.9 + .6 * (k == 2), 5, 4.8, 1.3, c, .6, .55, 8, tilt=-.3, **A)
cx, cz = -68., -22.
soft(cx, 0, cz, 36, .32, 60, 'rug', .14); sofa(cx, cz - 23, 0.); sofa(cx, cz + 23, pi, pil=('sage', 'cream', 'rust'))
lathe([(0, 5.2), (6.6, 5.2), (6.9, 5.5), (6.6, 6.1), (0, 6.1)], 'nero', (cx - 3, .3, cz), 48); lathe([(0, 0), (2.8, 0), (2.8, .3), (1, .5), (1, 5.2)], 'brass', (cx - 3, .3, cz), 28); lathe([(0, 3.7), (4.3, 3.7), (4.5, 4), (4.3, 4.4), (0, 4.4)], 'marble', (cx + 6.2, .3, cz + 4.6), 40); lathe([(0, 0), (2, 0), (2, .3), (.7, .5), (.7, 3.7)], 'brass', (cx + 6.2, .3, cz + 4.6), 24)
for k, c in enumerate(('#e9e4d8', '#6e2b3c', '#23425c')): cube(cx - 6.5 + k * .2, cx - 1.8 - k * .2, 6.4 + k * .5, 6.86 + k * .5, cz - 3 + k * .1, cz + .2, 'books', 'furn', tint=c)
lathe([(0, 0), (.9, 0), (1.3, 1), (1, 2.4), (.5, 3.2)], 'white', (cx - .4, 6.4, cz + 2.6), 22); lathe([(0, .3), (.7, .1), (2, .9), (2.1, 1.3), (1.9, 1.2), (.7, .5)], 'brass', (cx + 6.2, 4.7, cz + 4.6), 26)
tube([(-84, .4, cz), (-84, 24, cz)] + [(-84 + 9 - 9 * cos(t), 24 + 8 * sin(t), cz) for t in np.linspace(.15, 2.1, 12)], .26, 'brass', 8); lathe([(0, 0), (3, 0), (3, .8), (0, .9)], 'nero', (-84, .1, cz), 26); q = (-84 + 9 - 9 * cos(2.1), 24 + 8 * sin(2.1)); lathe([(3.3, 0), (2.4, 2.6), (.4, 3.6)], 'white', (q[0], q[1] - 3.6, cz), 26); lathe([(1.2 * sin(t), 1.6 - 1.2 * cos(t)) for t in np.linspace(.05, pi - .05, 8)], 'shade', (q[0], q[1] - 3.6, cz), 14, 'fine')

# ---------- Leseplatz vor der Nordfront, Flügel im Nordosten ----------
def armchair(x, z, yaw, m):
    A = dict(at=(x, z), yaw=yaw); n = 15; V = []
    for j, (y, k) in enumerate(((3.2, .94), (6, 1.), (9.4, 1.06), (12.2, 1.1), (12.6, 1.06), (12.2, .98), (9, .86), (5.4, .8))): # geschwungene Rückenschale
        for i in range(n): a = pi + (i / (n - 1) - .5) * 3.9; dip = max(0., abs(i / (n - 1) - .5) - .22) * 11 * (j > 1) * (min(j, 7 - j if j > 4 else j) / 4 + .2); V.append((sin(a) * 5.4 * k, max(3., y - dip), cos(a) * 5.2 * k))
    mesh(V, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(7) for i in range(n - 1)] , m, 'furn', (x, 0, z), yaw); lathe([(0, 2.6), (4.6, 2.6), (4.9, 3.4), (4.8, 5.4), (4.1, 6.1), (0, 6.3)], m, (x, 0, z), 30); lathe([(0, 0), (2.8, 0), (2.8, .3), (.6, .6), (.5, 2.7)], 'brass', (x, 0, z), 24)
armchair(-13, -70, .5, 'cognac'); armchair(9, -70, -.5, 'cognac'); lathe([(0, 6.6), (2.9, 6.6), (3, 6.9), (2.9, 7.2), (0, 7.2)], 'marble', (-2, 0, -72), 30); lathe([(0, 0), (1.9, 0), (1.9, .3), (.35, .6), (.35, 6.6)], 'brass', (-2, 0, -72), 22); lathe([(0, 0), (.5, 0), (.75, .8), (.5, 2), (.3, 2.6)], 'white', (-2.8, 7.2, -72.4), 18)
def piano(x, z, yaw):
    L = [(-9.5, 7.5), (-9.5, -9)] + [(-9.5 + 4.2 * (1 - cos(t)), -9 - 6.5 * sin(t)) for t in np.linspace(.2, pi / 2, 6)] + [(-1.6 + 3. * sin(t), -12.6 - 2.9 * cos(t)) for t in np.linspace(0, 1.3, 5)] + [(3.6, -6), (5.6, -2.6), (8.6, -.4), (9.5, 2)] + [(9.5, 7.5)]; n = len(L)
    def body(P, y0, y1, m): V = [(a, y0, b) for a, b in P] + [(a, y1, b) for a, b in P]; k = len(P); mesh(V, [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)] + [tuple(range(k))[::-1], tuple(range(k, 2 * k))], m, 'furn', (x, 0, z), yaw, smooth=False)
    body(L, 7.6, 11.6, 'black'); P = [(-9.5 + (a + 9.5) * .8, b) for a, b in L if b < 3.5] ; P = [(-9.4, 3.4)] + [p for p in P if p[1] < 3.4] + [(5.8, 3.4)]; c, s = cos(.5), sin(.5); k = len(P); V = [(-9.4 + (a + 9.4) * c - e * s, 11.7 + (a + 9.4) * s + e * c, b) for e in (0, .35) for a, b in P]; mesh(V, [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)] + [tuple(range(k))[::-1], tuple(range(k, 2 * k))], 'black', 'furn', (x, 0, z), yaw, smooth=False)
    A = dict(at=(x, z), yaw=yaw); soft(0, 7.6, 9., 19, 1.3, 3.4, 'black', .1, **A); soft(0, 8.9, 9., 16.4, .3, 2.6, 'white', .05, **A)
    for i in range(35): (i % 7) in (0, 1, 3, 4, 5) and soft(-7.9 + i * .468, 9.2, 8.5, .26, .22, 1.6, 'black', .04, **A)
    for a, b in ((-8, 6), (8, 6), (-2.5, -12.5)): V = [(a + dx * q, y, b + dz * q) for y, q in ((7.6, .75), (.4, .45), (0, .45)) for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; mesh(V, [(4 * j + i, 4 * j + (i + 1) % 4, 4 * j + 4 + (i + 1) % 4, 4 * j + 4 + i) for j in range(2) for i in range(4)], 'black', 'furn', (x, 0, z), yaw, smooth=False)
    tube([(x + (-9.4 + 12 * cos(.42)) * cos(yaw) + 1 * sin(yaw), 11.6, z - (-9.4 + 12 * cos(.42)) * sin(yaw) + cos(yaw)), (x + (-9.4 + 12 * cos(.5)) * cos(yaw) + 1 * sin(yaw), 17.2, z - (-9.4 + 12 * cos(.5)) * sin(yaw) + cos(yaw))], .14, 'brass', 6); soft(0, 5.6, 16.5, 9, 1.5, 4, 'black', .3, .1, 6, **A)
    for a in (-3.6, 3.6):
        for b in (15.2, 17.8): soft(a, 0, b, .55, 5.7, .55, 'black', .08, **A)
piano(62, -64, -.75)

# ---------- Pflanzen ----------
def tree(x, z, h, spread, n, seed):
    Q = np.random.default_rng(seed); lathe([(0, .2), (3, .2), (4.1, 8), (4.3, 8.6), (3.9, 8.6), (3.7, 7.6), (0, 7.5)], 'pot', (x, 0, z), 30); lathe([(3.7, 7.6), (0, 7.7)], 'soil', (x, 0, z), 20); tips = []
    for k in range(3):
        a = k * 2.1 + seed; B = [(x + cos(a) * .5 * i / 5 * (1 + i * .7), 7.5 + (h - 14) * i / 5 * (.8 + .12 * k), z + sin(a) * .5 * i / 5 * (1 + i * .7)) for i in range(6)]; tube(B, [.5 - .06 * i for i in range(6)], 'bark', 7, 'fine')
        for j in range(5): p = np.array(B[3 + j % 3]); b = a + j * 1.7; e = p + np.array([cos(b), .9, sin(b)]) * spread * Q.uniform(.4, .75); tube([p, (p + e) / 2 + (0, .8, 0), e], [.22, .15, .08], 'bark', 5, 'fine'); tips.append(e)
    V, F, C = [], [], []
    for i in range(n):
        c = tips[i % len(tips)] + Q.normal(size=3) * spread * (.3, .24, .3); d = Q.normal(size=3); d[1] = abs(d[1]) * .3 - .35; d /= np.linalg.norm(d); sd = np.cross(d, (0, 1, 0)); sd /= np.linalg.norm(sd); nn = np.cross(sd, d); L = Q.uniform(1.9, 3.1); w = L * .3; b = len(V); V += [tuple(c), tuple(c + d * L * .4 + sd * w + nn * .18), tuple(c + d * L * .42 - nn * .05), tuple(c + d * L * .4 - sd * w + nn * .18), tuple(c + d * L - np.array((0, .35, 0)))]; F += [(b, b + 1, b + 2), (b, b + 2, b + 3), (b + 1, b + 4, b + 2), (b + 2, b + 4, b + 3)]
    mesh(V, F, 'leaf', 'fine')
tree(-78, -78, 44, 8, 420, 1); tree(79, -77, 38, 7, 340, 2); tree(-77, 50, 40, 7, 360, 3); tree(24.5, 63.5, 30, 4.4, 240, 4)
# Tisch als Schattenwerfer (steht im Spiel als eigenes Modell)
TB = [soft(0, 13.7, 0, 45, 1.1, 45, 'white', .5), soft(0, 0, 0, 19, 13.7, 19, 'white', 2.)]; [G['furn'].remove(o) for o in TB]; cube(-W - 3, W + 3, -2, H + 8, S_ + 1.5, S_ + 2, 'black'); G['wall'].pop()

# ---------- Licht ----------
WD = bpy.data.worlds.new('Himmel'); bpy.context.scene.world = WD; WD.use_nodes = True; M = Mat.__new__(Mat); M.t = WD.node_tree; M.t.nodes.clear(); d = M.n('SeparateXYZ', i={0: M.n('NewGeometry').outputs['Incoming']}); up_ = M.math('MULTIPLY', d.outputs[2], -1.); sky = M.mix(M.ramp(up_, 0., .7), '#e9f0f5', '#86b4e0'); BG = M.n('Background', i={0: M.mix(M.step(0., up_), '#b9b3a8', sky), 1: 1.}); M.put(M.n('OutputWorld').inputs[0], BG.outputs[0])
su = bpy.data.lights.new('Sonne', 'SUN'); su.angle = .012; su.color = col('#ffeccd')[:3]; so = bpy.data.objects.new('Sonne', su); bpy.context.collection.objects.link(so); so.rotation_euler = (radians(90 - 52), 0, -radians(262) + pi)
def light(day):
    BG.inputs[1].default_value = 1.15 if day else 0.; su.energy = 5. if day else 0.
    for n, c, k in LAMPS: next(x for x in T[n].node_tree.nodes if x.type == 'EMISSION').inputs[1].default_value = 0. if day else k
S = cycles(SPP, 1280, 720, 0., .03); S.cycles.max_bounces = 8; S.cycles.diffuse_bounces = 6

if MODE == 'preview':
    light(True); [setattr(next(x for x in T[n].node_tree.nodes if x.type == 'EMISSION').inputs[1], 'default_value', k * .6) for n, c, k in LAMPS]; cam = bpy.data.cameras.new('K'); ko = bpy.data.objects.new('K', cam); bpy.context.collection.objects.link(ko); S.camera = ko; from mathutils import Vector; S.view_settings.exposure = .5
    for k, (p, q, f) in dict(a=((30, 34, 62), (-20, 14, -30), 78), b=((-40, 32, -60), (10, 18, 40), 80), c=((-20, 30, 45), (60, 14, -20), 78)).items():
        if k in (sys.argv[4] if len(sys.argv) > 4 else 'abc'): cam.angle = radians(f); P, Q_ = [Vector((a, -c, b)) for a, b, c in (p, q)]; ko.location = P; ko.rotation_euler = (Q_ - P).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = f'{OUT}/room-{k}.png'; bpy.ops.render.render(write_still=True); print('fertig', k, flush=True)

# ---------- Licht einrechnen und ausgeben ----------
if MODE == 'bake':
    import bmesh; from PIL import Image; DENSE = dict(ceil=.38, plaster=.38, black=.4); os.makedirs(OUT, exist_ok=True)
    def join(L, name, merge):
        for o in L:
            me = o.data; m = me.materials[0].name; b = bmesh.new(); b.from_mesh(me)
            if m in ('ceil', 'plaster', 'stone', 'sheer', 'cove') or len(me.polygons) == 1: # Wände und Decke zeigen in den Raum
                for f in b.faces: c = f.calc_center_median(); (f.normal.dot(__import__('mathutils').Vector((0, 10, 38)) - c) < 0) and f.normal_flip()
            elif m == 'black' and not any(f.smooth for f in b.faces) and len(b.verts) > 8: bmesh.ops.recalc_face_normals(b, faces=b.faces)
            b.to_mesh(me); b.free()
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name
        if merge: b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=.002); b.to_mesh(o.data); b.free()
        return o
    def unwrap(o):
        me = o.data; me.uv_layers.new(name='bake'); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=radians(62), island_margin=0., scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        n = len(me.loops); uv = np.empty(n * 2, np.float32); me.uv_layers['bake'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        for f in me.polygons: k = DENSE.get(me.materials[f.material_index].name, 1.); k != 1. and uv.__setitem__(slice(f.loop_start, f.loop_start + f.loop_total), uv[f.loop_start:f.loop_start + f.loop_total] * k)
        me.uv_layers['bake'].data.foreach_set('uv', uv.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0022); bpy.ops.object.mode_set(mode='OBJECT')
    def clean(img, path):
        """Rauschen entfernen und als WebP speichern: Wert / 2, sRGB"""
        n = img.size[0]; SC = bpy.data.scenes.new('K'); t = bpy.data.node_groups.new('K', 'CompositorNodeTree'); SC.compositing_node_group = t; t.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); a, d, o = t.nodes.new('CompositorNodeImage'), t.nodes.new('CompositorNodeDenoise'), t.nodes.new('NodeGroupOutput'); a.image = img; t.links.new(a.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0]); q = SC.render; q.engine = 'CYCLES'; SC.cycles.samples = 1; q.resolution_x = q.resolution_y = n; q.resolution_percentage = 100; q.image_settings.file_format = 'OPEN_EXR'; q.image_settings.color_depth = '32'; q.use_compositing = True; q.compositor_device = 'CPU'; c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); SC.collection.objects.link(c); SC.camera = c; SC.view_settings.view_transform = 'Raw'; q.filepath = path + '.exr'; bpy.ops.render.render(write_still=True, scene=SC.name); e = bpy.data.images.load(path + '.exr'); e.colorspace_settings.name = 'Non-Color'; x = np.empty(n * n * 4, np.float32); e.pixels.foreach_get(x); os.remove(path + '.exr'); x = np.clip(x.reshape(n, n, 4)[::-1, :, :3] / 2, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055); Image.fromarray((x * 255 + .5).astype(np.uint8)).save(path + '.webp', quality=90, method=6)
    def bake(o, target, name, colour=True):
        for k in (True, False):
            light(k); tag = f"{name}-{'day' if k else 'lamp'}"; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; F = {'DIRECT', 'INDIRECT'} | ({'COLOR'} if colour else set())
            if target == 'img':
                img = bpy.data.images.new(tag, SIZE, SIZE, float_buffer=True, is_data=True)
                for m in o.data.materials: nd = m.node_tree.nodes.get('ziel') or m.node_tree.nodes.new('ShaderNodeTexImage'); nd.name = 'ziel'; nd.image = img; m.node_tree.nodes.active = nd
                bpy.ops.object.bake(type='DIFFUSE', pass_filter=F, margin=8, use_clear=True); clean(img, f'{OUT}/{tag}')
            else: a = o.data.color_attributes.new(tag, 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = a; bpy.ops.object.bake(type='DIFFUSE', pass_filter=F, target='VERTEX_COLORS')
            print('fertig', tag, flush=True)
    def export(o, name):
        me = o.data; me.calc_loop_triangles(); nl, nt = len(me.loops), len(me.loop_triangles); get = lambda c, a, k, t=np.float32: (lambda x: (c.foreach_get(a, x), x.reshape(-1, k))[1])(np.empty(len(c) * k, t))
        tri = get(me.loop_triangles, 'loops', 3, np.int32); vi = get(me.loops, 'vertex_index', 1, np.int32)[:, 0]; co = get(me.vertices, 'co', 3)[vi]; no = get(me.corner_normals, 'vector', 3); gl = get(me.attributes['gloss'].data, 'value', 1)[vi]; uv = get(me.uv_layers['bake'].data, 'uv', 2) if 'bake' in me.uv_layers else np.zeros((nl, 2), np.float32); enc = lambda x: (lambda y: np.where(y <= .0031308, y * 12.92, 1.055 * y ** (1 / 2.4) - .055))(np.clip(x / 2, 0, 1))
        for f in me.polygons:
            m = me.materials[f.material_index].name
            if m in [l[0] for l in LAMPS]: gl[f.loop_start:f.loop_start + f.loop_total] = -1
        D = [enc(get(me.attributes[f'{name}-{k}'].data, 'color', 4)[:, :3]) if f'{name}-{k}' in me.attributes else np.zeros((nl, 3)) for k in ('day', 'lamp')]
        for l, c, k in LAMPS: j = me.materials.find(l); [D[1].__setitem__(slice(f.loop_start, f.loop_start + f.loop_total), [v ** (1 / 2.2) for v in col(c)[:3]]) for f in me.polygons if f.material_index == j] if j >= 0 else None
        A = np.zeros(nl, np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('uv', '<u2', 2), ('a', 'u1', 4), ('b', 'u1', 4)])); A['p'] = np.round(np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1), 3); A['n'][:, :3] = np.round(np.stack([no[:, 0], no[:, 2], -no[:, 1]], 1) * 60) * 2; A['n'][:, 3] = np.round(gl[:, 0] * 127); A['uv'] = np.round(uv * 65535); A['a'][:, :3] = np.round(D[0] * 255); A['b'][:, :3] = np.round(D[1] * 255)
        U, inv = np.unique(A.view('V28').reshape(-1), return_inverse=True); I = inv.reshape(-1)[tri].astype(np.uint32).ravel(); open(f'{OUT}/{name}.bin', 'wb').write(np.uint32([len(U), len(I)]).tobytes() + U.tobytes() + I.tobytes()); print(name, 'Ecken', len(U), 'Dreiecke', len(I) // 3, flush=True)
    WL, FU, FI = [join(G[k], k, k == 'furn') for k in ('wall', 'furn', 'fine')]
    if 'floor' in ONLY: bpy.context.view_layer.objects.active = FL; FL.data.uv_layers.new(name='bake').data.foreach_set('uv', [0, 0, 1, 0, 1, 1, 0, 1]); bake(FL, 'img', 'floor', False)
    if 'fine' in ONLY: bake(FI, 'vert', 'fine'); export(FI, 'fine')
    for o, k in ((WL, 'wall'), (FU, 'furn')):
        if k in ONLY: unwrap(o); export(o, k); bake(o, 'img', k)
