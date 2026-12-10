// Street life for the trial diorama (v4, 2026-12-07): what moves. Walkers (RefillBoy clones on waypoint routes: a
// passer-by, the café's runner carrying boxes to the van, one who crosses at the zebra on the green, a pair at a
// table), cars in the near lane that stop for the crossing, pigeons that peck and take off when someone comes
// close, steam off the coffee and the kitchen duct, and rain (streaks, splash rings, umbrellas). The pedestrian
// signal runs the crossing. Everything but the walkers is built with the same vertex-material builder.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from '../vendor/three/addons/utils/SkeletonUtils.js';
import { VB, S } from './vbuild.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const LANE_Z = 13.1, STOP_X = -14.25, EDGE = 18;
// the crossing's cycle (s): cars go, then the walkers' green, its last seconds blinking
const CYCLE = 20, GREEN0 = 11, BLINK0 = 17;

function car(kind, col) {
  const v = new VB(), dark = { c: '#2C2F33' }, glass = { c: '#fff', t: S.WIN, a: 0, b: 0 };
  let L;
  if (kind === 'kei') {   // a kei truck with a few crates on the bed, front at +x
    L = 3.4;
    v.bx(-1.7, 1.75, 0.18, 0.36, -0.7, 0.7, dark);
    v.bx(0.85, 1.72, 0.36, 1.72, -0.74, 0.74, { c: col });
    v.bx(1.71, 1.74, 1.0, 1.6, -0.62, 0.62, glass);
    for (const z of [0.74, -0.74]) v.bx(1.0, 1.6, 1.05, 1.58, z - 0.015, z + 0.015, glass);
    v.bx(-1.7, 0.85, 0.36, 0.5, -0.76, 0.76, { c: '#C9CCCA', t: S.STEEL });
    for (const z of [0.73, -0.73]) v.bx(-1.7, 0.85, 0.5, 0.82, z - 0.03, z + 0.03, { c: '#C9CCCA', t: S.STEEL });
    v.bx(-1.73, -1.67, 0.5, 0.82, -0.76, 0.76, { c: '#C9CCCA', t: S.STEEL });
    v.bx(-1.4, -0.75, 0.5, 0.95, -0.6, 0.0, { c: '#C9A06A' }); v.bx(-0.6, 0.1, 0.5, 0.9, -0.2, 0.55, { c: '#C8423A' });
    v.bx(-1.3, -0.8, 0.95, 1.25, -0.5, -0.05, { c: '#D8B47E' });
  } else {   // a small round car, cream roof
    L = 3.1;
    v.bx(-1.55, 1.55, 0.16, 0.34, -0.7, 0.7, dark);
    v.bx(-1.55, 1.55, 0.34, 0.95, -0.74, 0.74, { c: col });
    v.bx(-1.25, 0.65, 0.95, 1.55, -0.66, 0.66, { c: '#F1EBDD' });
    v.bx(-1.3, 0.7, 1.55, 1.6, -0.68, 0.68, { c: '#F1EBDD' });
    v.bx(0.64, 0.67, 1.02, 1.48, -0.56, 0.56, glass);
    for (const z of [0.66, -0.66]) { v.bx(-1.05, -0.25, 1.02, 1.48, z - 0.015, z + 0.015, glass); v.bx(-0.15, 0.55, 1.02, 1.48, z - 0.015, z + 0.015, glass); }
  }
  const h = L / 2;
  for (const x of [-h + 0.6, h - 0.6]) for (const z of [0.72, -0.72]) {
    const g = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12); g.rotateX(Math.PI / 2); g.translate(x, 0.3, z); v.add(g, { c: '#1E2124' });
  }
  for (const z of [0.45, -0.45]) {
    v.bx(h, h + 0.03, 0.55, 0.75, z - 0.14, z + 0.14, { c: '#FFF3D6', g: 0.9 });
    v.bx(-h - 0.03, -h, 0.55, 0.75, z - 0.1, z + 0.1, { c: '#E03A2E', g: 0.6 });
  }
  return { geo: v.build(), L };
}

function pigeonParts() {
  const b = new VB();
  { const g = new THREE.SphereGeometry(0.12, 8, 6); g.scale(1.45, 0.9, 1); g.translate(0, 0.14, 0); b.add(g, { c: '#8E929C' }); }
  { const g = new THREE.SphereGeometry(0.07, 8, 6); g.translate(0.15, 0.27, 0); b.add(g, { c: '#6F7480' }); }
  { const g = new THREE.SphereGeometry(0.06, 6, 4); g.scale(1, 0.8, 1.1); g.translate(0.1, 0.2, 0); b.add(g, { c: '#6E8C86' }); }   // the sheen on the neck
  { const g = new THREE.ConeGeometry(0.018, 0.06, 4); g.rotateZ(-Math.PI / 2); g.translate(0.23, 0.26, 0); b.add(g, { c: '#D9A86C' }); }
  b.bx(-0.3, -0.12, 0.12, 0.15, -0.06, 0.06, { c: '#5E636D' });
  for (const z of [0.03, -0.03]) b.bx(0.0, 0.02, 0.0, 0.05, z - 0.008, z + 0.008, { c: '#D9786C' });
  const w = new VB();
  w.bx(-0.13, 0.07, -0.01, 0.01, 0, 0.17, { c: '#9DA1AA' });
  return { body: b.build(), wing: w.build() };
}

export class StreetLife {
  /** `mat`: the scene's vertex material (toon or Lambert, swapped by setMaterial); `pipe`: for its fx list. */
  constructor(scene, pipe, mat) {
    Object.assign(this, { scene, pipe, mat });
    this.t = 0; this.rain = false;
    this.meshes = [];   // vertex-material meshes (material swap)
    this.walkers = []; this.cars = []; this.birds = []; this.puffs = [];
    this.signal = { red: null, green: null, walk: false };
    this.buildSignal(); this.buildCars(); this.buildBirds(); this.buildSteam(); this.buildRain();
    this.loadWalkers();
  }
  vb(geo) { const m = new THREE.Mesh(geo, this.mat); m.castShadow = m.receiveShadow = true; this.meshes.push(m); return m; }
  setMaterial(mat) { this.mat = mat; for (const m of this.meshes) m.material = mat; }
  fx(o) { this.pipe.fx.push(o); this.scene.add(o); return o; }

  // ---- the pedestrian signal: lamps over the painted head, red man / green man
  buildSignal() {
    const lamp = (y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.01), new THREE.MeshBasicMaterial()); m.position.set(-8.0, y, 7.662); this.scene.add(m); return m; };
    this.signal.red = lamp(2.82); this.signal.green = lamp(2.49);
  }
  // ---- cars in the near lane, driving +x, stopping before the crossing on the walkers' green
  buildCars() {
    [['kei', '#5B8FD0', 6.5], ['round', '#F2C230', 4.8], ['kei', '#F1EBDD', 5.5]].forEach(([k, c, vmax], i) => {
      const { geo, L } = car(k, c), m = this.vb(geo);
      m.position.set(-EDGE - i * 14, -0.2, LANE_Z);
      this.scene.add(m);
      this.cars.push({ m, L, v: vmax, vmax });
    });
  }
  // ---- pigeons: peck on the walk, take off to the parapet when someone comes near, come back later
  buildBirds() {
    const { body, wing } = pigeonParts();
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(), b = this.vb(body), wl = this.vb(wing), wr = this.vb(wing);
      wl.position.set(0, 0.2, 0.08); wr.position.set(0, 0.2, -0.08); wr.scale.z = -1;
      g.add(b, wl, wr);
      const home = new THREE.Vector3(rnd(-0.9, 2.4), 0, rnd(6.05, 6.9));
      g.position.copy(home); g.rotation.y = rnd(0, 6.28);
      this.scene.add(g);
      this.birds.push({ g, body: b, wl, wr, home, state: 'ground', t: rnd(0, 3), peck: 0, fly: null, perch: new THREE.Vector3(rnd(-4.5, 0.5), 9.9, 3.85) });
    }
  }
  // ---- steam: two coffees on the tables, the kitchen duct on the matcha roof
  buildSteam() {
    const mat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.15, 1.15), transparent: true, opacity: 0, depthWrite: false });
    const src = [[-3.1, 0.86, 5.4, 0.04, 0.45, 3], [-1.5, 0.86, 5.45, 0.04, 0.45, 3], [1.6, 7.75, 0.4, 0.16, 2.2, 7]];
    for (const [x, y, z, r, rise, n] of src) for (let i = 0; i < n; i++) {
      const m = this.fx(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), mat()));
      this.puffs.push({ m, x, y, z, r, rise, ph: i / n, sp: rise > 1 ? 0.22 : 0.35 });
    }
  }
  // ---- rain: streaks falling through the box, rings on the ground
  buildRain() {
    const N = 1400, box = new THREE.BoxGeometry(0.014, 0.5, 0.014);
    this.drops = this.fx(new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 0.86, 1.0), transparent: true, opacity: 0.42, depthWrite: false }), N));
    this.dropP = Array.from({ length: N }, () => new THREE.Vector3(rnd(-15, 15), rnd(0, 17), rnd(-8, 14.5)));
    const ring = new THREE.RingGeometry(0.7, 1.0, 12); ring.rotateX(-Math.PI / 2);
    this.rings = this.fx(new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.9, 1.0), transparent: true, opacity: 0.5, depthWrite: false }), 90));
    this.ringP = Array.from({ length: 90 }, () => ({ p: new THREE.Vector3(), t: rnd(0, 0.4) }));
    this.drops.visible = this.rings.visible = false;
  }
  setRain(on) {
    this.rain = on; this.drops.visible = this.rings.visible = on;
    for (const w of this.walkers) if (w.umb) w.umb.visible = on;
  }

  // ---- walkers: RefillBoy clones on waypoint routes
  loadWalkers() {
    new GLTFLoader().load('../../assets/models/characters/RefillBoy.glb', (g) => {
      const make = (scale, clip) => {
        const o = SkeletonUtils.clone(g.scene); o.scale.setScalar(scale);
        o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
        this.scene.add(o);
        const mixer = new THREE.AnimationMixer(o), acts = {};
        for (const c of g.animations) acts[c.name] = mixer.clipAction(c);
        // an umbrella for the rain: a shallow cone on a stick, held above the head
        const umb = new THREE.Group();
        const can = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.28, 10, 1, true), new THREE.MeshLambertMaterial({ color: ['#E8473C', '#3B6FD9', '#F2C230', '#A8BC72'][this.walkers.length % 4], side: THREE.DoubleSide }));
        can.position.y = 0.14; const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.75), new THREE.MeshLambertMaterial({ color: '#2C2F33' }));
        stick.position.y = -0.2; umb.add(can, stick); umb.position.y = 1.36; umb.scale.setScalar(1 / scale); umb.visible = this.rain;
        // ^ the model is 1.2 tall in its own units (Box3 of the skinned mesh reads ~0 here, so it is fixed)
        can.castShadow = true; o.add(umb);
        return { o, mixer, acts, cur: null, umb };
      };
      const W = (scale, route, opt = {}) => {
        const w = { ...make(scale), route, i: 0, wait: route[0].wait || (route[0].signal ? 1 : 0), speed: opt.speed || 1.15, ...opt };
        w.o.position.set(route[0].x, 0, route[0].z);
        if (route[0].hide) w.o.visible = false;
        this.play(w, route[0].act || 'Idle');
        this.walkers.push(w);
        return w;
      };
      // a passer-by up and down the walk
      W(1.7, [{ x: -6.8, z: 6.5, wait: 1.5 }, { x: 13.6, z: 6.5, wait: 2.5, act: 'Talk' }]);
      // the café's runner: boxes from the matcha door out to the van, back empty-handed
      W(1.75, [{ x: 2.4, z: 4.3, wait: 3, act: 'Idle', hide: true }, { x: 2.4, z: 6.0 }, { x: 5.6, z: 7.9 }, { x: 5.9, z: 9.7, wait: 2.2, act: 'Work', drop: true }, { x: 5.6, z: 7.9 }, { x: 2.4, z: 6.0 }], { speed: 1.0, carry: true });
      // one who crosses on the green
      W(1.65, [{ x: -11.3, z: 7.05, act: 'Idle', signal: true }, { x: -11.3, z: 13.95, act: 'Idle', signal: true }], { speed: 1.3 });
      // a pair at the café table: one sits, one stands talking
      const sit = make(1.8); sit.o.position.set(-3.85, 0.05, 5.4); sit.o.rotation.y = Math.PI / 2; this.play(sit, 'Sit'); this.walkers.push({ ...sit, still: true });
      const talk = make(1.8); talk.o.position.set(-2.35, 0, 5.75); talk.o.rotation.y = -Math.PI / 2 - 0.4; this.play(talk, 'Talk'); this.walkers.push({ ...talk, still: true });
    });
  }
  play(w, name) {
    if (w.cur === name || !w.acts[name]) return;
    const a = w.acts[name]; a.reset().fadeIn(0.25).play();
    if (w.cur && w.acts[w.cur]) w.acts[w.cur].fadeOut(0.25);
    w.cur = name;
  }

  update(dt) {
    this.t += dt;
    const ph = this.t % CYCLE, walk = ph >= GREEN0, blink = ph >= BLINK0;
    const onG = walk && (!blink || Math.floor(this.t * 3) % 2 === 0);
    this.signal.walk = walk;
    this.signal.red.material.color.setRGB(...(walk ? [0.09, 0.02, 0.02] : [3.0, 0.45, 0.35]));
    this.signal.green.material.color.setRGB(...(onG ? [0.35, 2.6, 1.1] : [0.02, 0.07, 0.04]));
    this.updateCars(dt, walk);
    this.updateWalkers(dt, walk, ph);
    this.updateBirds(dt);
    this.updateSteam();
    if (this.rain) this.updateRain(dt);
  }

  updateCars(dt, walk) {
    const cars = [...this.cars].sort((a, b) => b.m.position.x - a.m.position.x);   // the leader first
    cars.forEach((c, i) => {
      const front = c.m.position.x + c.L / 2;
      let limit = Infinity;
      if (walk && front < STOP_X + 0.1) limit = STOP_X;                        // wait at the line on the walkers' green
      if (i > 0) { const lead = cars[i - 1]; limit = Math.min(limit, lead.m.position.x - lead.L / 2 - 1.3); }
      const gap = limit - front;
      const want = gap < 6 ? Math.max(0, Math.min(c.vmax, gap * 1.1)) : c.vmax;
      c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 4 : 1.5));
      c.m.position.x += c.v * dt;
      if (c.m.position.x - c.L / 2 > EDGE) { c.m.position.x = -EDGE - rnd(2, 16); c.v = c.vmax; }
    });
  }

  updateWalkers(dt, walk, ph) {
    for (const w of this.walkers) {
      w.mixer.update(dt);
      if (w.still) continue;
      const p = w.o.position, tgt = w.route[(w.i + 1) % w.route.length], here = w.route[w.i];
      if (w.wait > 0) {
        w.wait -= dt;
        if (here.signal) w.wait = walk && ph < BLINK0 - 4 ? 0 : 1;   // cross only on a fresh green
        if (w.wait > 0) continue;
        w.o.visible = true;
      }
      const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz);
      this.play(w, w.carry && !w.dropped ? 'Carry' : 'Walk');
      if (d < 0.05) {
        w.i = (w.i + 1) % w.route.length;
        const at = w.route[w.i];
        if (at.drop) w.dropped = true;
        if (w.i === 0) w.dropped = false;
        w.wait = at.wait || 0;
        if (at.signal) w.wait = 1;
        if (w.wait > 0) this.play(w, at.act || 'Idle');
        if (at.hide) w.o.visible = false;   // in through the café door
        continue;
      }
      const s = Math.min(d, w.speed * dt);
      p.x += (dx / d) * s; p.z += (dz / d) * s;
      p.y = p.z > 8.0 ? -0.2 : 0;   // off the kerb onto the road
      const yaw = Math.atan2(dx, dz);
      w.o.rotation.y += Math.atan2(Math.sin(yaw - w.o.rotation.y), Math.cos(yaw - w.o.rotation.y)) * Math.min(1, dt * 10);
    }
  }

  updateBirds(dt) {
    const people = this.walkers.filter((w) => w.o.visible).map((w) => w.o.position);
    for (const b of this.birds) {
      b.t -= dt;
      const near = people.some((p) => Math.hypot(p.x - b.home.x, p.z - b.home.z) < 1.7);
      if (b.state === 'ground') {
        if (near) { this.takeOff(b, b.perch.clone().add(new THREE.Vector3(rnd(-0.5, 0.5), 0, 0))); continue; }
        // peck, now and then a few hops somewhere close
        b.peck = Math.max(0, b.peck - dt);
        if (b.t <= 0) {
          if (Math.random() < 0.6) b.peck = 0.35;
          else { const a = rnd(0, 6.28); b.hop = { from: b.g.position.clone(), to: b.home.clone().add(new THREE.Vector3(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.3)), t: 0 }; b.g.rotation.y = Math.atan2(-(b.hop.to.z - b.hop.from.z), b.hop.to.x - b.hop.from.x); }
          b.t = rnd(0.6, 2.2);
        }
        if (b.hop) { b.hop.t += dt * 2.2; const k = Math.min(1, b.hop.t); b.g.position.lerpVectors(b.hop.from, b.hop.to, k); b.g.position.y = Math.sin(k * Math.PI * 3) ** 2 * 0.05; if (k >= 1) b.hop = null; }
        b.body.rotation.z = -Math.sin(Math.min(1, b.peck / 0.35) * Math.PI) * 0.55;
        b.wl.rotation.x = b.wr.rotation.x = 0;
      } else if (b.state === 'fly') {
        const f = b.fly; f.t += dt / f.dur;
        const k = Math.min(1, f.t), q = 1 - k;
        b.g.position.set(q * q * f.a.x + 2 * q * k * f.c.x + k * k * f.b.x, q * q * f.a.y + 2 * q * k * f.c.y + k * k * f.b.y, q * q * f.a.z + 2 * q * k * f.c.z + k * k * f.b.z);
        const flap = Math.sin(this.t * 32) * 1.0;
        b.wl.rotation.x = -flap; b.wr.rotation.x = flap;
        b.body.rotation.z = 0;
        if (k >= 1) { b.state = f.land; b.t = rnd(7, 14); b.wl.rotation.x = b.wr.rotation.x = 0; }
      } else if (b.state === 'perch') {
        b.body.rotation.z = Math.sin(this.t * 1.3 + b.home.x) * 0.06;
        if (b.t <= 0 && !near) this.takeOff(b, b.home.clone(), 'ground');
      }
    }
  }
  takeOff(b, to, land = 'perch') {
    const a = b.g.position.clone(), c = a.clone().lerp(to, 0.5);
    c.y = Math.max(a.y, to.y) + 2.5;
    b.state = 'fly'; b.fly = { a, b: to, c, t: 0, dur: Math.max(0.8, a.distanceTo(to) / 6), land };
    b.g.rotation.y = Math.atan2(-(to.z - a.z), to.x - a.x);
  }

  updateSteam() {
    for (const s of this.puffs) {
      const k = (this.t * s.sp + s.ph) % 1;
      s.m.position.set(s.x + Math.sin(k * 5 + s.ph * 9) * s.r * 0.8 + k * s.rise * 0.25, s.y + k * s.rise, s.z + Math.cos(k * 4 + s.ph * 7) * s.r * 0.5);
      s.m.scale.setScalar(s.r * (0.6 + k * 1.8));
      s.m.material.opacity = Math.sin(k * Math.PI) * (s.rise > 1 ? 0.28 : 0.5) * (this.rain ? 0.7 : 1);
    }
  }

  updateRain(dt) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.12), one = new THREE.Vector3(1, 1, 1);
    this.dropP.forEach((p, i) => {
      p.y -= 14 * dt; p.x -= 1.7 * dt;
      if (p.y < 0) { p.y += 17; p.x = rnd(-15, 15); p.z = rnd(-8, 14.5); }
      if (p.x < -15) p.x += 30;
      this.drops.setMatrixAt(i, m.compose(p, q, one));
    });
    this.drops.instanceMatrix.needsUpdate = true;
    const q0 = new THREE.Quaternion(), s = new THREE.Vector3();
    this.ringP.forEach((r, i) => {
      r.t += dt;
      if (r.t > 0.4) { r.t = 0; r.p.set(rnd(-14.5, 14.5), 0, rnd(-1, 14.2)); r.p.y = r.p.z > 8 ? -0.18 : 0.02; }
      const k = r.t / 0.4; s.set(0.04 + k * 0.2, 1, 0.04 + k * 0.2);
      this.rings.setMatrixAt(i, m.compose(r.p, q0, k < 0.95 ? s : s.set(0, 0, 0)));
    });
    this.rings.instanceMatrix.needsUpdate = true;
  }
}
