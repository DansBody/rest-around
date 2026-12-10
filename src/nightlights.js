// Night dressing for the high-quality look (prototype, ?fx=1): a string of bulbs along the cart's awning, a neon tube
// along its counter, warm pools of light on the paving (additive decals, not real lights) and a few drifting motes.
// Everything is brighter than white (HDR) so postfx.js's bloom picks it up; it all fades with the renderer's lampOn.
import { THREE } from './models.js';

let poolTex = null;
function radial() {
  if (poolTex) return poolTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  poolTex = new THREE.CanvasTexture(c);
  return poolTex;
}

const WARM = new THREE.Color('#ffb066'), NEON = new THREE.Color('#5ff2ff');

export class CartLights {
  /** cart: buildCart's group (its userData.dims gives the awning's size in the cart's own frame). */
  constructor(cart) {
    const d = cart.userData.dims;
    this.group = new THREE.Group();
    cart.add(this.group);
    const { L, front, loY } = d;
    // the bulbs: a sagging string under the awning's front edge
    this.bulbMat = new THREE.MeshBasicMaterial({ color: WARM.clone() });
    const n = Math.max(6, Math.round(L * 2.2)), pts = [];
    const bulb = new THREE.SphereGeometry(0.075, 10, 8);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = (t - 0.5) * (L + 0.4), y = loY - 0.12 - Math.sin(t * Math.PI * 3) ** 2 * 0.16;
      const b = new THREE.Mesh(bulb, this.bulbMat); b.position.set(x, y - 0.08, front - 0.05); this.group.add(b);
      pts.push(new THREE.Vector3(x, y, front - 0.05));
    }
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#2a2320' }));
    this.group.add(wire);
    // two real lights under the awning, so the counter and whoever stands at it catch the warm light
    this.lights = [-L * 0.28, L * 0.28].map((x) => { const p = new THREE.PointLight(WARM, 0, 9, 1.6); p.position.set(x, loY - 0.4, front - 0.3); this.group.add(p); return p; });
    // a neon tube along the counter's front edge
    this.neonMat = new THREE.MeshBasicMaterial({ color: NEON.clone() });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, L * 0.86, 8), this.neonMat);
    tube.rotation.z = Math.PI / 2; tube.position.set(0, 1.02, d.D / 2 + 0.06); this.group.add(tube);
    this.neonLight = new THREE.PointLight(NEON, 0, 5, 2); this.neonLight.position.set(0, 0.9, d.D / 2 + 0.6); this.group.add(this.neonLight);
    // pools of light on the ground in front (decals, additive)
    this.poolMat = new THREE.MeshBasicMaterial({ map: radial(), color: WARM.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(L + 3, 5), this.poolMat);
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.03, front + 1.2); pool.renderOrder = 2; this.group.add(pool);
    this.neonPoolMat = new THREE.MeshBasicMaterial({ map: radial(), color: NEON.clone(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const np = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.6), this.neonPoolMat);
    np.rotation.x = -Math.PI / 2; np.position.set(0, 0.035, d.D / 2 + 0.7); np.renderOrder = 2; this.group.add(np);
    // motes drifting round the cart
    const M = 36, pos = new Float32Array(M * 3);
    this.seed = [];
    for (let i = 0; i < M; i++) this.seed.push([(Math.random() - 0.5) * (L + 6), 0.4 + Math.random() * 3, front - 2 + Math.random() * 6, Math.random() * 6.28]);
    this.motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
      new THREE.PointsMaterial({ map: radial(), color: new THREE.Color('#ffe7a8'), size: 0.22, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.motes.frustumCulled = false;
    this.group.add(this.motes);
    this.t = 0;
  }

  update(dt, on) {
    this.t += dt;
    const flick = 1 + Math.sin(this.t * 7.3) * 0.03 + Math.sin(this.t * 13.1) * 0.02;
    this.bulbMat.color.copy(WARM).multiplyScalar(0.6 + on * 5.4 * flick);
    this.neonMat.color.copy(NEON).multiplyScalar(0.5 + on * 4.5);
    for (const p of this.lights) p.intensity = on * 9 * flick;
    this.neonLight.intensity = on * 4;
    this.poolMat.opacity = on * 0.55; this.neonPoolMat.opacity = on * 0.35;
    this.poolMat.color.copy(WARM).multiplyScalar(1.4); this.neonPoolMat.color.copy(NEON).multiplyScalar(1.2);
    this.motes.visible = on > 0.05;
    this.motes.material.opacity = on;
    this.motes.material.color.set('#ffe7a8').multiplyScalar(2.5 * on);
    const a = this.motes.geometry.attributes.position;
    for (let i = 0; i < this.seed.length; i++) {
      const [x, y, z, ph] = this.seed[i], k = this.t * 0.35 + ph;
      a.setXYZ(i, x + Math.sin(k) * 0.6, y + Math.sin(k * 1.7) * 0.35, z + Math.cos(k * 0.8) * 0.6);
    }
    a.needsUpdate = true;
  }
}
