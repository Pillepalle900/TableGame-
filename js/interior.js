// Ausblick und Einrichtung: in Blender gerechnete Stadtbilder rund um die Fenster und ein Penthouse mit fertig eingerechnetem Licht (siehe tools/).
import * as THREE from 'three';

export const ROOM = { w: 88, n: -88, s: 70, h: 88, floor: -15 }; // halbe Breite, Fensterfront, Rückwand, Raumhöhe, Bodenhöhe
const IMG = 'img/', loader = new THREE.TextureLoader(), files = {}, small = matchMedia('(pointer: coarse)').matches || innerWidth < 900;
const load = (u, aniso = 1) => files[u] ??= new Promise((ok, no) => loader.load(IMG + u, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; ok(t); }, undefined, no));
const dot = c => { const t = new THREE.DataTexture(new Uint8Array(c), 1, 1); t.needsUpdate = true; return t; };

// ---------- Stadt: drei Bilder (Norden, Westen, Osten), unendlich weit weg ----------
const LOOK = `uniform sampler2D dayN, dayW, dayE, eveN, eveW, eveE; uniform float eve; uniform vec3 tint;
  vec3 side(int i, vec2 uv, float lod) { vec3 a = i == 0 ? textureLod(dayN, uv, lod).rgb : i == 1 ? textureLod(dayW, uv, lod).rgb : textureLod(dayE, uv, lod).rgb; if (eve > .001) a = mix(a, i == 0 ? textureLod(eveN, uv, lod).rgb : i == 1 ? textureLod(eveW, uv, lod).rgb : textureLod(eveE, uv, lod).rgb, eve); return a; }
  vec3 city(vec3 d, float lod) { vec3 a = abs(d); int i = -d.z >= a.x ? 0 : d.x < 0. ? 1 : 2; float m = max(i == 0 ? -d.z : a.x, 1e-4); float u = (i == 0 ? d.x : i == 1 ? -d.z : d.z) / m, t = d.y / m; vec2 uv = vec2(clamp(u * .5 + .5, .0006, .9994), clamp((t + 1.) / 1.6, .002, .998));
    vec3 c = side(i, uv, lod), top = mix(vec3(.13, .3, .62), vec3(.16, .2, .36), eve); return mix(c, top, smoothstep(.36, .95, t)) * tint; }`;
export class Skyline {
  constructor(aniso) {
    const day = dot([176, 200, 222, 255]), eve = dot([150, 120, 130, 255]); [day, eve].forEach(t => { t.colorSpace = THREE.SRGBColorSpace; });
    this.color = new THREE.Color('#fff'); this.aniso = aniso; this.asked = {}; this.u = { dayN: { value: day }, dayW: { value: day }, dayE: { value: day }, eveN: { value: eve }, eveW: { value: eve }, eveE: { value: eve }, eve: { value: 0 }, tint: { value: this.color } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; ${LOOK} void main() { vec3 q = d; float l = log2(max(length(fwidth(q / max(max(abs(q.x), abs(q.z)), 1e-4))) * float(textureSize(dayN, 0).x) * .36, 1.)); gl_FragColor = vec4(city(q, l), 1.); #include <colorspace_fragment>\n }`.replace('#include', '\n#include') })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -5;
  }
  // Erst die kleinen Bilder, am großen Bildschirm danach die scharfen
  async load(k) {
    if (this.asked[k]) return this.asked[k]; const set = (tag, s) => Promise.all(['n', 'w', 'e'].map(async f => { this.u[(tag === 'day' ? 'day' : 'eve') + f.toUpperCase()].value = await load(`city/${tag}-${f}${s}.webp`, this.aniso); }));
    return this.asked[k] = set(k, '-s').then(() => { if (!small) set(k, '').catch(() => {}); }).catch(() => {});
  }
  set eve(k) { this.u.eve.value = k; if (k > 0) this.load('dusk'); }
}

// ---------- Einrichtung ----------
const VERT = `attribute vec2 light; attribute vec3 ca, cb; attribute vec4 dir; varying vec3 vN, vP, vA, vB; varying vec2 vL; varying float vG;
  void main() { vL = light; vA = ca; vB = cb; vN = dir.xyz; vG = dir.w; vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`;
const FRAG = `uniform sampler2D mapDay, mapLamp, mapWood; uniform vec3 sunK, lampK; uniform int kind; varying vec3 vN, vP, vA, vB; varying vec2 vL; varying float vG; ${LOOK}
  vec3 dec(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
  void main() {
    vec3 col, day, lamp; if (kind == 2) { day = dec(vA); lamp = dec(vB); } else { day = texture2D(mapDay, vL).rgb; lamp = texture2D(mapLamp, vL).rgb; }
    if (vG < -.5) { gl_FragColor = vec4(min(vB * (.12 + 1.5 * lampK), 1.6), 1.); }
    else {
      vec3 n = normalize(vN), v = normalize(vP - cameraPosition); if (!gl_FrontFacing) n = -n; float g = vG, blur = 4.5; col = 2. * (day * sunK + lamp * lampK);
      if (kind == 0) { col *= texture2D(mapWood, vP.xz / 33.).rgb; g = .34; blur = 5.5; }
      if (g > .02) { vec3 r = reflect(v, n), lo = vec3(${-ROOM.w}., ${ROOM.floor}., ${ROOM.n}.), hi = vec3(${ROOM.w}., ${ROOM.floor + ROOM.h}., ${ROOM.s}.), t = mix((lo - vP) / min(r, -1e-4), (hi - vP) / max(r, 1e-4), step(0., r)); float m = min(t.x, min(t.y, t.z)); vec3 h = vP + r * m, s;
        if (t.y == m || (t.z == m && r.z > 0.)) s = (r.y > 0. ? vec3(.5, .49, .47) : vec3(.2, .16, .12)) * (sunK + lampK * .5) * .8; else { s = city(r, blur) * min(sunK * 1.4, 1.); float q = abs(fract(((t.x == m ? h.z : h.x) + 88.) / 22. + .5) - .5) * 22.; s *= .25 + .75 * smoothstep(.4, 2.6 * (1.2 - g), q); }
        float c = 1. - max(dot(-v, n), 0.); col = mix(col, s * mix(vec3(1.), clamp(day * 3., 0., 1.), step(.85, g)), g * (.07 + (g > .85 ? .35 : 0.) + .85 * pow(c, 4.))); }
      gl_FragColor = vec4(col, 1.);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export class Interior {
  constructor(sky, aniso) {
    this.root = new THREE.Group(); this.root.position.y = ROOM.floor; this.aniso = aniso; const none = dot([90, 88, 84, 255]); this.light = { sunK: { value: new THREE.Color(1, 1, 1) }, lampK: { value: new THREE.Color(1, 1, 1) } };
    this.mats = ['floor', 'wall', 'fine', 'furn'].map((n, i) => new THREE.ShaderMaterial({ uniforms: { ...sky.u, ...this.light, mapDay: { value: none }, mapLamp: { value: none }, mapWood: { value: none }, kind: { value: [0, 1, 2, 3][i] } }, vertexShader: VERT, fragmentShader: FRAG, side: n === 'fine' ? THREE.DoubleSide : THREE.FrontSide })); this.ready = this.#load().catch(() => {}); }
  async #load() {
    const [floor, wall, fine, furn] = this.mats, maps = (m, n) => Promise.all([['mapDay', 'day'], ['mapLamp', 'lamp']].map(async ([u, k]) => { m.uniforms[u].value = await load(`room/${n}-${k}.webp`, this.aniso); }));
    const { w, n, s } = ROOM, G = new THREE.BufferGeometry(), at = (k, a, z, norm) => G.setAttribute(k, new THREE.BufferAttribute(a, z, norm)); at('position', new Float32Array([-w, 0, s, w, 0, s, w, 0, n, -w, 0, n]), 3); at('light', new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2); at('dir', new Int8Array([0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0, 0]), 4, true); at('ca', new Uint8Array(12), 3, true); at('cb', new Uint8Array(12), 3, true); G.setIndex([0, 1, 2, 0, 2, 3]);
    const wood = load('room/oak.webp', this.aniso).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; floor.uniforms.mapWood.value = t; }), put = (g, m) => { const o = new THREE.Mesh(g, m); this.root.add(o); return o; };
    await Promise.all([Promise.all([wood, maps(floor, 'floor')]).then(() => put(G, floor)), Promise.all([this.#mesh('wall'), maps(wall, 'wall')]).then(([g]) => put(g, wall)), this.#mesh('fine').then(g => put(g, fine)), Promise.all([this.#mesh('furn'), maps(furn, 'furn')]).then(([g]) => put(g, furn))]);
  }
  // Netzdatei: Anzahl Ecken und Indizes, dann je Ecke 28 Byte (Lage, Richtung + Glanz, Lichtkarte, Tages- und Lampenlicht)
  async #mesh(n) {
    const r = await fetch(`${IMG}room/${n}.bin`); if (!r.ok) throw Error(n); const b = await r.arrayBuffer(), [nv, ni] = new Uint32Array(b, 0, 2), G = new THREE.BufferGeometry(), end = 8 + nv * 28, view = (T, k) => new THREE.InterleavedBuffer(new T(b, 8, nv * k), k), F = view(Float32Array, 7), I = view(Int8Array, 28), S = view(Uint16Array, 14), U = view(Uint8Array, 28), at = (k, d, z, o, norm) => G.setAttribute(k, new THREE.InterleavedBufferAttribute(d, z, o, norm));
    at('position', F, 3, 0); at('dir', I, 4, 12, true); at('light', S, 2, 8, true); at('ca', U, 3, 20, true); at('cb', U, 3, 24, true); G.setIndex(new THREE.BufferAttribute(new Uint32Array(b, end, ni), 1)); return G;
  }
  // dusk: 0 = Tag, 1 = Schabbat; power: 1 = Strom, 0 = Ausfall (die Scheiben sind dann dunkel)
  set(dusk, power, dim = 1) { this.light.sunK.value.setRGB(3 - 2.55 * dusk, 2.88 - 2.53 * dusk, 2.7 - 2.25 * dusk).multiplyScalar((.05 + .95 * power) * dim); this.light.lampK.value.setScalar((1.6 + .2 * dusk) * power); }
}
