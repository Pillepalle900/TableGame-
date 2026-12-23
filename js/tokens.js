// Die acht Spielfiguren aus Metall, nach der Figuren-Referenz. Blickrichtung ist +z, Höhe etwa 1,3.
import * as THREE from 'three';
let patina; // fleckige Oberfläche wie bei gealtertem Zinnguss
const aged = () => patina ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { const v = Math.random() < .6 ? 90 + Math.random() * 60 : 255; g.fillStyle = `rgba(${v},${v},${v},.1)`; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 6, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
const M = (color, metalness = .9, roughness = .34, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness: roughness + .08, map: metalness > .6 ? aged() : null, envMapIntensity: .95, ...o });
const V = (...a) => new THREE.Vector3(...a);

function kit(main, dark) {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
  const cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
  // Gliedmaße oder Strebe zwischen zwei Punkten
  const limb = (a, b, r, m = main, r2 = r) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), o = add(cyl(r2, r, d.length(), 12), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return o; };
  // Flache Platte aus Umriss (x, z) mit Dicke
  const plate = (pts, h, m, x = 0, y = 0, z = 0, rz = 0) => { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, -b))), geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: .008, bevelThickness: .006, bevelSegments: 1 }).rotateX(-Math.PI / 2); return add(geo, m, x, y, z, 0, 0, rz); };
  add(cyl(.4, .43, .06, 40), main, 0, .03); add(cyl(.37, .4, .05, 40), main, 0, .085);
  return { g, add, cyl, box, sph, limb, plate, main, dark };
}
function person(k, { coat = false, tie, hair, face = k.main }) {
  const { add, cyl, box, sph, limb, main, dark } = k, c = .035;
  for (const s of [-1, 1]) { limb([s * .085, .13, 0], [s * .08, .47, 0], .078, main, .088); const shoe = add(sph(.065), dark, s * .095, .135, .04); shoe.scale.set(.85, .55, 1.45); }
  const torso = add(cyl(.17, coat ? .235 : .185, coat ? .52 : .4, 24), main, 0, coat ? .56 : .6); torso.scale.z = .72;
  const sh = add(sph(.185), main, 0, .79, 0); sh.scale.set(1.12, .42, .72); // Schultern
  add(new THREE.ConeGeometry(.06, .2, 3), M('#e9e6de', .5, .45), 0, .735, .107, Math.PI - .1).scale.z = .35; // Hemd
  add(box(.03, .17, .012), tie, 0, .715, .132, -.05); add(box(.036, .03, .018), tie, 0, .805, .122);
  for (const s of [-1, 1]) { add(box(.035, .23, .014), main, s * .055, .71, .127, -.05, 0, s * .3); add(box(.075, .018, .012), dark, s * .1, .52, .135); }
  for (const y of [.56, .49]) add(sph(.011, 8, 6), dark, 0, y, .143);
  add(cyl(.05, .058, .08), face, 0, .86);
  const head = add(sph(.155, 28, 20), face, 0, 1.03, 0); head.scale.set(.92, 1.1, .95); add(sph(.1), face, 0, .945, .04).scale.set(1, .72, .95);
  add(sph(.028, 12, 8), face, 0, 1.015, .158).scale.set(.85, 1.15, .9); // Nase
  for (const s of [-1, 1]) { add(sph(.032, 10, 8), face, s * .145, 1.02, 0).scale.set(.5, 1.15, .8); add(box(.055, .012, .02), hair, s * .055, 1.083, .143, 0, s * .25, s * -.12); add(sph(.013, 8, 6), dark, s * .052, 1.05, .14); }
  add(box(.07, .01, .014), dark, 0, .952, .134);
  return c;
}
const BUILD = [
  () => { // Bibi am Rednerpult
    const m = M('#a87850', .88, .36), d = M('#4d3222', .85, .42), k = kit(m, d), hair = M('#d6d8da', .85, .36), { add, box, sph, limb, cyl } = k; const b = k.g.children.length;
    person(k, { tie: d, hair });
    const cap = add(sph(.163, 24, 12), hair, 0, 1.06, -.02); cap.scale.set(.96, 1.02, .98); cap.geometry = new THREE.SphereGeometry(.163, 24, 10, 0, 7, 0, 1.15); cap.rotation.x = -.32; for (const s of [-1, 1]) add(sph(.05), hair, s * .135, 1.075, -.04).scale.set(.45, 1.3, 1.2);
    for (const s of [-1, 1]) add(new THREE.TorusGeometry(.036, .006, 6, 18), d, s * .054, 1.045, .156); add(box(.03, .008, .008), d, 0, 1.05, .162);
    limb([-.19, .78, 0], [-.3, .62, .1], .072); limb([-.3, .62, .1], [-.36, .82, .2], .056); const h = add(sph(.045), m, -.365, .87, .21); h.scale.set(1, 1.1, .5); for (let i = 0; i < 4; i++) limb([-.39 + i * .02, .89, .21], [-.42 + i * .035, .955, .215], .009);
    limb([.19, .78, 0], [.27, .6, .06], .072); limb([.27, .6, .06], [.25, .6, .22], .056); add(sph(.042), m, .25, .605, .24);
    k.g.children.slice(b).forEach(o => { o.position.x -= .08; o.position.z -= .06; });
    add(box(.24, .05, .19), m, .2, .135, .17); add(cyl(.12, .085, .4, 4), m, .2, .35, .17, 0, Math.PI / 4); add(box(.29, .045, .22), m, .2, .565, .17, .18); limb([.22, .58, .15], [.21, .7, .12], .007, d); add(sph(.017, 8, 8), d, .21, .71, .115); return k.g;
  },
  () => { // Trump, Daumen hoch
    const m = M('#d3b063', .92, .3), d = M('#765522', .85, .4), k = kit(m, d), hair = M('#e8c566', .9, .28), { add, box, sph, limb } = k;
    person(k, { tie: M('#c4161f', .35, .35), hair }); add(box(.036, .12, .012), M('#c4161f', .35, .35), 0, .6, .142);
    const cap = add(new THREE.SphereGeometry(.17, 24, 10, 0, 7, 0, 1.25), hair, 0, 1.065, -.015, -.25); cap.scale.set(1, 1.02, 1.02); const q = add(sph(.09), hair, .015, 1.175, .09, .25, 0, .12); q.scale.set(1.65, .5, 1.05); for (const s of [-1, 1]) add(sph(.055), hair, s * .14, 1.09, -.02).scale.set(.45, 1.3, 1.5);
    limb([-.19, .78, 0], [-.31, .62, .08], .072); limb([-.31, .62, .08], [-.31, .78, .2], .058); const f = add(sph(.055), m, -.31, .83, .22); f.scale.set(.85, .9, 1); limb([-.31, .86, .21], [-.31, .955, .205], .018); for (let i = 0; i < 4; i++) add(sph(.018, 8, 6), m, -.28, .8 + i * .022, .255);
    limb([.19, .78, 0], [.265, .58, .02], .072); limb([.265, .58, .02], [.255, .42, .06], .058); add(sph(.045), m, .255, .385, .07);
    add(box(.09, .2, .26), m, .27, .22, -.05); add(box(.094, .012, .264), d, .27, .25, -.05); add(new THREE.TorusGeometry(.035, .009, 6, 14, Math.PI), d, .27, .32, -.05, 0, Math.PI / 2); return k.g;
  },
  () => { // Mossad Operative: Trenchcoat, Sonnenbrille, Koffer
    const m = M('#b9bec3', .92, .32), d = M('#4c5157', .85, .38), k = kit(m, d), { add, box, sph, limb } = k; person(k, { coat: true, tie: d, hair: d });
    const cap = add(new THREE.SphereGeometry(.166, 24, 10, 0, 7, 0, 1.2), m, 0, 1.065, -.018, -.3); cap.scale.set(.96, 1.05, 1); add(sph(.06), m, 0, 1.185, .07).scale.set(2, .5, 1);
    for (const s of [-1, 1]) { add(box(.09, .05, .014), d, s * .055, 1.05, .15, 0, s * .22); add(box(.08, .17, .022), m, s * .1, .79, .1, -.2, s * .2, s * -.5); add(box(.02, .012, .15), d, s * .135, 1.06, .08); for (const y of [.62, .54]) add(sph(.012, 8, 6), d, s * .07, y, .152); limb([s * .2, .78, 0], [s * .25, .6, .1], .072); limb([s * .25, .6, .1], [s * .045, .5, .23], .047); add(sph(.042), m, s * .04, .49, .235); }
    add(box(.41, .035, .31), d, 0, .6, 0); add(box(.35, .22, .08), m, 0, .33, .24); add(box(.355, .012, .084), d, 0, .37, .24); add(new THREE.TorusGeometry(.045, .01, 6, 14, Math.PI), d, 0, .44, .24); return k.g;
  },
  () => { // Iron Dome Werfer
    const m = M('#a7aa9f', .88, .4), d = M('#484c49', .8, .45), k = kit(m, d), { add, box, cyl, limb } = k;
    add(box(.34, .06, .8), m, 0, .24, 0); add(box(.3, .16, .15), m, 0, .35, .3); add(box(.2, .1, .1), d, .02, .47, .31); add(box(.12, .1, .14), m, -.09, .32, .12);
    for (const s of [-1, 1]) { for (const z of [-.28, -.15, -.02]) add(cyl(.065, .065, .06, 16), d, s * .17, .19, z, 0, 0, Math.PI / 2); add(box(.05, .02, .42), m, s * .18, .275, -.15); for (const z of [.36, -.4]) { add(box(.1, .03, .04), m, s * .2, .25, z); add(cyl(.018, .018, .2, 8), m, s * .24, .22, z); add(cyl(.04, .045, .02, 12), d, s * .24, .125, z); } limb([s * .1, .28, .08], [s * .12, .58, -.12], .016, d); }
    const L = new THREE.Group(); L.position.set(0, .5, -.16); L.rotation.x = -.42; k.g.add(L); const put = (geo, mm, x, y, z) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.castShadow = true; L.add(o); };
    put(box(.42, .05, .34), d, 0, 0, 0); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { put(box(.088, .56, .088), m, -.15 + i * .1, .3, -.1 + j * .1); put(box(.06, .012, .06), d, -.15 + i * .1, .583, -.1 + j * .1); } for (const y of [.14, .42]) put(box(.42, .025, .32), d, 0, y, 0);
    k.g.userData.turn = -.7; return k.g;
  },
  () => { // F-35
    const m = M('#b4babf', .9, .32), d = M('#4b5158', .82, .36), k = kit(m, d), { add, box, sph, cyl, limb, plate } = k, y = .62;
    limb([0, .1, -.06], [0, y - .02, .02], .1, m, .045); const f = add(new THREE.CapsuleGeometry(.09, .5, 6, 20), m, 0, y, -.04, Math.PI / 2); f.scale.set(1.35, 1, .8); add(new THREE.ConeGeometry(.092, .34, 20), m, 0, y - .005, .43, Math.PI / 2).scale.set(1.1, 1, .8);
    const c = add(sph(.06), d, 0, y + .062, .21); c.scale.set(.8, .75, 2); for (const s of [-1, 1]) { add(box(.07, .1, .32), m, s * .12, y - .005, .04, 0, s * -.06, s * .3); plate([[0, .22], [s * .5, -.16], [s * .5, -.28], [0, -.26]].slice()[s > 0 ? 'slice' : 'reverse'](), .014, m, s * .1, y, 0); plate([[0, -.3], [s * .26, -.48], [s * .26, -.56], [0, -.5]].slice()[s > 0 ? 'slice' : 'reverse'](), .012, m, s * .07, y, 0); const t = plate([[0, 0], [.27, -.14], [.27, -.23], [0, -.24]], .012, m, s * .11, y + .05, -.2, s > 0 ? 1.18 : 1.96); t.userData = {}; }
    add(cyl(.065, .055, .1), d, 0, y, -.42, Math.PI / 2); k.g.userData.turn = -1; return k.g;
  },
  () => { // Aufklärungsdrohne
    const m = M('#b4babf', .9, .32), d = M('#4b5158', .82, .36), k = kit(m, d), { add, box, sph, cyl, limb, plate } = k, y = .64;
    add(box(.24, .04, .3), m, 0, .13, 0); limb([0, .14, -.03], [0, y - .04, 0], .075, m, .04); add(new THREE.CapsuleGeometry(.055, .66, 6, 18), m, 0, y, 0, Math.PI / 2); const n = add(sph(.08), m, 0, y + .02, .34); n.scale.set(1, 1.05, 1.7); add(sph(.036), d, 0, y - .075, .32); limb([0, y, .46], [0, y, .54], .008, d);
    plate([[-.62, -.02], [-.62, .05], [-.08, .1], [.08, .1], [.62, .05], [.62, -.02], [.08, -.06], [-.08, -.06]].reverse(), .016, m, 0, y + .03, .02);
    for (const s of [-1, 1]) { plate([[0, -.3], [.3, -.38], [.3, -.45], [0, -.44]], .012, m, 0, y + .02, 0, s > 0 ? .75 : Math.PI - .75); for (const x of [.2, .32]) { add(cyl(.018, .018, .2, 10), d, s * x, y - .035, .04, Math.PI / 2); add(box(.01, .04, .06), m, s * x, y + .005, .04); } }
    add(cyl(.045, .05, .16), m, 0, y + .065, -.3, Math.PI / 2); add(sph(.02), d, 0, y, -.43); add(box(.016, .3, .012), M('#c9a23a', .8, .35), 0, y, -.44, 0, 0, .5); k.g.userData.turn = -1; return k.g;
  },
  () => { // Kommandofahrzeug
    const m = M('#a9adab', .88, .38), d = M('#454a4b', .8, .42), k = kit(m, d), { add, box, cyl, limb } = k;
    add(box(.4, .16, .86), m, 0, .33, 0); add(box(.36, .24, .5), m, 0, .52, -.14); add(box(.38, .12, .26), m, 0, .45, .28, .1); add(box(.34, .19, .012), d, 0, .53, .135, -.42); add(box(.4, .05, .05), m, 0, .28, .45); for (const x of [-.12, .12]) add(cyl(.03, .03, .02, 12), M('#f3efdc', .4, .2), x, .37, .435, Math.PI / 2); for (let i = 0; i < 5; i++) add(box(.014, .08, .01), d, -.05 + i * .025, .37, .435);
    for (const s of [-1, 1]) { for (const z of [-.28, .27]) { add(cyl(.125, .125, .1, 22), d, s * .2, .23, z, 0, 0, Math.PI / 2); add(cyl(.06, .06, .108, 14), m, s * .2, .23, z, 0, 0, Math.PI / 2); add(box(.07, .03, .3), m, s * .2, .37, z); } for (const z of [-.3, -.14, .02]) add(box(.012, .1, .11), d, s * .183, .55, z); add(box(.05, .06, .03), d, s * .23, .53, .14); add(box(.03, .02, .3), d, s * .22, .25, 0); }
    const dish = (x, z, r, y) => { limb([x, .64, z], [x, y, z], .018, d); const o = add(new THREE.SphereGeometry(r, 20, 8, 0, 7, 0, 1), M('#c9cdcf', .85, .3, { side: THREE.DoubleSide }), x, y + .02, z + r * .6, -2.1); o.castShadow = true; limb([x, y + .04, z + .02], [x, y + .1, z + r * 1.3], .008, d); };
    dish(-.06, -.26, .13, .78); dish(.1, .02, .085, .73); limb([-.15, .64, -.36], [-.15, .92, -.36], .007, d); add(cyl(.11, .11, .06, 18), d, 0, .45, -.45, Math.PI / 2); k.g.userData.turn = -.95; return k.g;
  },
  () => { // Adler auf Sockel mit Wappenschild
    const m = M('#aeb3b6', .9, .34), d = M('#54595d', .85, .4), k = kit(m, d), { add, box, sph, cyl, limb, plate } = k;
    add(box(.34, .05, .28), m, 0, .135, 0); add(box(.27, .3, .21), m, 0, .3, 0); add(box(.32, .04, .26), m, 0, .46, 0); const s0 = new THREE.Shape(); s0.moveTo(-.1, .12); s0.lineTo(.1, .12); s0.lineTo(.1, -.02); s0.quadraticCurveTo(.09, -.1, 0, -.14); s0.quadraticCurveTo(-.09, -.1, -.1, -.02); add(new THREE.ExtrudeGeometry(s0, { depth: .025, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }), d, 0, .31, .105); const st = add(new THREE.CircleGeometry(.05, 5), m, 0, .32, .139); st.rotation.z = .31;
    const b = add(sph(.12), m, 0, .7, 0, .18); b.scale.set(1, 1.6, .9); add(cyl(.05, .09, .16), m, 0, .91, .02, .12); const h = add(sph(.072), m, 0, 1.01, .04); h.scale.set(.9, .95, 1.15); add(new THREE.ConeGeometry(.026, .09, 10), d, 0, .995, .135, 1.95); for (const s of [-1, 1]) add(sph(.012, 8, 6), d, s * .045, 1.025, .09);
    for (const s of [-1, 1]) { limb([s * .08, .86, -.02], [s * .27, 1.0, -.04], .042, m, .034); limb([s * .27, 1.0, -.04], [s * .37, .94, -.04], .034, m, .02); for (let i = 0; i < 9; i++) { const t = i / 8, x = s * (.12 + t * .27), y = .9 + Math.sin(t * 2.4) * .1, L = .26 + t * .22, f = add(box(.045, L, .014), i % 2 ? m : d, x + s * t * .03, y - L / 2, -.05 + (i % 2) * .012, 0, 0, s * (.05 + t * .13)); f.castShadow = true; } limb([s * .05, .56, .04], [s * .055, .49, .06], .024, d); for (const q of [-.03, 0, .03]) limb([s * .055 + q, .485, .06], [s * .055 + q * 1.3, .475, .13], .01, d); }
    plate([[-.06, 0], [.06, 0], [.1, -.22], [-.1, -.22]].reverse(), .015, m, 0, .56, -.06).rotation.x = -.7; return k.g;
  },
];
export function tokenMesh(i) { const g = new THREE.Group(), t = BUILD[i](); t.rotation.y = t.userData.turn || 0; g.add(t); g.scale.setScalar(1.05); return g; }

// Kleine Porträts für Anzeige und Figurenwahl, einmalig in einem eigenen Renderer erzeugt
export function tokenImages(env) {
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 20), pm = new THREE.PMREMGenerator(R);
  R.setSize(260, 260); R.toneMapping = THREE.NeutralToneMapping; scene.environment = pm.fromScene(env, .03).texture; scene.environmentIntensity = .4; cam.position.set(.45, 1.35, 3.35); cam.lookAt(0, .59, 0);
  const l = new THREE.DirectionalLight('#fff2dd', 3); l.position.set(-2, 3, 3); scene.add(l);
  const out = BUILD.map((_, i) => { const t = tokenMesh(i); t.rotation.y = t.children[0].userData.turn ? 1.75 : .12; scene.add(t); R.render(scene, cam); scene.remove(t); return R.domElement.toDataURL(); });
  pm.dispose(); R.dispose(); R.forceContextLoss(); return out;
}
