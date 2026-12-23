# Kleine Helfer für Blender: Materialien aus Rechenknoten und Netze aus Vierecken
import bpy, numpy as np
from math import *

class Mat:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
    def n(s, kind, **k):
        o = s.t.nodes.new('ShaderNode' + kind); ins = k.pop('i', {})
        for a, v in k.items(): setattr(o, a, v)
        for a, v in ins.items(): s.put(o.inputs[a], v)
        return o
    def put(s, sock, v):
        if hasattr(v, 'is_output'): s.t.links.new(v, sock)
        elif hasattr(v, 'outputs'): s.t.links.new(next(q for q in v.outputs if q.enabled), sock)
        elif isinstance(v, str): sock.default_value = col(v)
        else: sock.default_value = v
    def math(s, op, a, b=0., c=0.):
        o = s.t.nodes.new('ShaderNodeMath'); o.operation = op
        for q, v in zip(o.inputs, (a, b, c)): s.put(q, v)
        return o.outputs[0]
    def mix(s, f, a, b):
        o = s.t.nodes.new('ShaderNodeMix'); o.data_type = 'RGBA'; s.put(o.inputs[0], f); s.put(o.inputs[6], a); s.put(o.inputs[7], b); return o.outputs[2]
    def shade(s, f, a, b):
        o = s.t.nodes.new('ShaderNodeMixShader'); s.put(o.inputs[0], f); s.put(o.inputs[1], a); s.put(o.inputs[2], b); return o.outputs[0]
    def noise(s, vec, scale, detail=4., rough=.55):
        return s.n('TexNoise', i={'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough}).outputs[0]
    def rand(s, x, y=0., z=0.):
        c = s.n('CombineXYZ', i={0: x, 1: y, 2: z}); return s.n('TexWhiteNoise', i={0: c}).outputs[0]
    def step(s, edge, x): return s.math('GREATER_THAN', x, edge)
    def ramp(s, x, a, b, lo=0., hi=1.):
        return s.n('MapRange', i={0: x, 1: a, 2: b, 3: lo, 4: hi}).outputs[0]
    def out(s, sh): s.put(s.n('OutputMaterial').inputs[0], sh); return s.m

def col(h, a=1.):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return (*[x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c], a)

class Quads:
    """Sammelt Vierecke mit UV (in Metern) und drei Zufallswerten je Gebäude."""
    def __init__(s): s.v = []; s.uv = []; s.c = []; s.m = []
    def add(s, pts, uv, c, m): s.v.append(pts); s.uv.append(uv); s.c.append(c); s.m.append(m)
    def prism(s, P, z0, z1, c, wall, roof=None, u0=0.):
        """P: Grundriss gegen den Uhrzeigersinn"""
        u = u0
        for a, b in zip(P, P[1:] + P[:1]):
            L = hypot(b[0] - a[0], b[1] - a[1]); s.add([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], [(u, z0), (u + L, z0), (u + L, z1), (u, z1)], c, wall); u += L
        if roof is not None:
            if len(P) == 4: s.add([(*p, z1) for p in P], [tuple(p) for p in P], c, roof)
            else:
                m = (sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P))
                for a, b in zip(P, P[1:] + P[:1]): s.add([(*m, z1), (*a, z1), (*b, z1), (*b, z1)], [m, tuple(a), tuple(b), tuple(b)], c, roof)
    def build(s, name, mats):
        n = len(s.v); V = np.array(s.v, dtype=np.float32).reshape(-1, 3); me = bpy.data.meshes.new(name)
        me.vertices.add(n * 4); me.vertices.foreach_set('co', V.ravel()); me.loops.add(n * 4); me.loops.foreach_set('vertex_index', np.arange(n * 4, dtype=np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 4, 4, dtype=np.int32))
        me.polygons.foreach_set('material_index', np.array(s.m, dtype=np.int32)); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', np.array(s.uv, dtype=np.float32).ravel())
        a = me.attributes.new('rnd', 'FLOAT_COLOR', 'CORNER'); C = np.ones((n, 4, 4), np.float32); C[:, :, :3] = np.array(s.c, np.float32)[:, None, :]; a.data.foreach_set('color', C.ravel())
        for m in mats: me.materials.append(m)
        me.update(calc_edges=True); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def rect(cx, cy, w, d, r=0.):
    c, s = cos(r), sin(r); return [(cx + x * c - y * s, cy + x * s + y * c) for x, y in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]

def cycles(samples, w, h, exposure=0., noise=.02):
    S = bpy.context.scene; S.render.engine = 'CYCLES'; C = S.cycles; C.device = 'CPU'; C.samples = samples; C.use_adaptive_sampling = True; C.adaptive_threshold = noise; C.use_denoising = True; C.denoiser = 'OPENIMAGEDENOISE'; C.max_bounces = 6; C.diffuse_bounces = 3; C.glossy_bounces = 3; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 6
    R = S.render; R.resolution_x, R.resolution_y, R.resolution_percentage = w, h, 100; R.image_settings.file_format = 'PNG'; R.film_transparent = False; R.use_persistent_data = True; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = exposure; return S
