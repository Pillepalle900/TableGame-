// Spiegelnde Tischplatte: Die Szene wird an der Tischebene gespiegelt in eine Textur gezeichnet und je nach Blickwinkel eingeblendet.
import * as THREE from 'three';

export class Mirror {
  constructor(y, size = 1024) {
    this.y = y; this.on = true; this.cam = new THREE.PerspectiveCamera(); this.size = size; this.slow = 0;
    this.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: 2 });
    this.u = { tMirror: { value: this.rt.texture }, mMirror: { value: new THREE.Matrix4() }, kMirror: { value: 1 } };
  }
  apply(mat) {
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mMirror; varying vec4 vMirror;').replace('#include <project_vertex>', '#include <project_vertex>\nvMirror = mMirror * modelMatrix * vec4(transformed, 1.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMirror; uniform float kMirror; varying vec4 vMirror;')
        .replace('#include <opaque_fragment>', `{ float c = clamp(dot(normal, normalize(vViewPosition)), 0., 1.); vec3 m = texture2DProj(tMirror, vMirror).rgb;
          outgoingLight = mix(outgoingLight, m, kMirror * (.24 + .7 * pow(1. - c, 2.6))); }
          #include <opaque_fragment>`);
    };
    return mat;
  }
  resize(w, h) { const k = this.size / Math.max(w, h); this.rt.setSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); }
  // Bricht die Bildrate dauerhaft ein, verzichtet der Tisch auf die Spiegelung.
  watch(dt) { if (!this.on || document.hidden) return; this.slow = dt > .038 ? this.slow + dt : Math.max(0, this.slow - dt * 2); if (this.slow > 4) { this.on = false; this.u.kMirror.value = 0; } }
  render(R, scene, cam, hide) {
    if (!this.on || cam.position.y <= this.y) return;
    const m = this.cam, y = this.y; cam.updateMatrixWorld();
    const flip = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1), at = new THREE.Vector3(0, 0, -1).applyMatrix4(cam.matrixWorld).applyMatrix4(flip), up = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld);
    m.position.copy(cam.position).applyMatrix4(flip); m.up.set(up.x, -up.y, up.z); m.lookAt(at); m.updateMatrixWorld(); m.projectionMatrix.copy(cam.projectionMatrix);
    this.u.mMirror.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // Schräge Schnittebene: alles unter der Tischplatte bleibt draußen
    const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y).applyMatrix4(m.matrixWorldInverse), c = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), e = m.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w;
    m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    const vis = hide.map(o => o.visible), auto = R.shadowMap.autoUpdate; hide.forEach(o => { o.visible = false; }); R.shadowMap.autoUpdate = false;
    R.setRenderTarget(this.rt); R.clear(); R.render(scene, m); R.setRenderTarget(null);
    R.shadowMap.autoUpdate = auto; hide.forEach((o, i) => { o.visible = vis[i]; });
  }
}
