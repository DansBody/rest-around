// Real-time 3D renderer (three.js). The simulation is unchanged: this module mirrors the world,
// furniture, agents and trash into a scene every frame, and draws speech bubbles, bars,
// name tags and floating numbers on a 2D overlay canvas projected from 3D positions.
import { THREE, models, TILE } from './models.js';
import { assets } from './assets.js';
import { CharacterView, RIM, RIM_COL } from './charview.js';
import { SpriteView, SPRITE_LIGHT, spriteSheet } from './spriteview.js';
import { AbilityFx } from './abilityfx.js';
import { Steam } from './steam.js';
import { StreetView } from './streetview.js';
import { DEPTH } from './street.js';
import { DOOR_Y, World } from './world.js';
import { isCart, cartSpan, buildCart, paving } from './cart.js';
import { furnitureById, dishById, wallDecorById, wallLayout } from './data.js';
import { clamp, easeOutBack, lerp, fmtLeft } from './util.js';
import { OS, PIXEL_FONT, pixFont, plate, tail } from './oscanvas.js';
import { t } from './i18n.js';
import { PPU, INK, TOON_RAMP, toonize, pixelLook } from './pixelview.js';
import { PostFX } from './postfx.js';
import { CartLights } from './nightlights.js';

// prototype switches (2026-12-07): ?fx=1 the high-quality look (postfx.js + nightlights.js); ?dev&hour=21 holds the light at that hour
const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const FX = Q.get('fx') === '1';
const HOUR = Q.has('dev') && Q.get('hour') != null ? Number(Q.get('hour')) : null;

const DIR_YAW = [Math.PI / 2, 0, -Math.PI / 2, Math.PI];
const Y_UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();
const tmpHead = new THREE.Vector3();
const tmpSize = new THREE.Vector2();
const tmpColor = new THREE.Color();
const FOCUS_COLOR = OS.denim2;   // Refillit OS's lighter denim (the bars' stripe)
// pixel-art mode (design/art-direction/PLAN.md, steps 1 and 3): the scene is drawn at PPU pixels per world unit where
// the camera looks (the baked sprites' grid, so their pixels and the scene's are one size) and blown up with nearest
// sampling, with a 1-px INK outline round everything (PPU, INK and the toon light are shared with the paper doll and
// the portraits: pixelview.js)
const INK_SOFT = '#7E879E';   // the outline round the street's grey print (streetview.js): softer, so the café stays the focus
const SUN_STEP = 0.25;   // with the shadow map frozen, the sun only moves (and redraws its shadows) in steps this big
const SPRITE_NOON = new THREE.Color('#fff6e8').multiplyScalar(0.84).add(new THREE.Color('#fff4e2').multiplyScalar(3.05 * 0.4));   // updateLighting's sky + sun at noon

// pixel art: furniture (and what rests on it) lit in the sprites' three flat steps (pixelview.js toonize) instead of
// smooth shading, so the room and the sprites read as one drawing

function lam(color, o = {}) { return new THREE.MeshLambertMaterial({ color, ...o }); }
/** A little painted sign (shop sign, OPEN plaque) as a texture. */
function signTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function hexMix(a, b, t) { return new THREE.Color(a).lerp(new THREE.Color(b), clamp(t, 0, 1)); }

export class Renderer {
  constructor(glCanvas, overlay, game) {
    this.game = game;
    this.canvas = glCanvas;
    this.overlay = overlay;
    this.ctx = overlay.getContext('2d');
    this.time = 0;
    this.dpr = 1;
    // phones and tablets: fewer pixels and a cheaper, smaller shadow map keep them cool and smooth
    this.lowPower = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
    this.gl = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: this.lowPower ? 'low-power' : 'high-performance' });
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = this.lowPower ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    // a gentle tone curve: the stronger sun no longer clips to white, and colours stay true (Neutral, not ACES)
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.toneMappingExposure = 0.82;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(game.camera.fov, 1, 0.5, 500);
    this.env = assets.manifest.environment || {};
    this.texCache = new Map();
    this.furn = new Map();      // uid -> view
    this.chars = new Map();     // agent/walker -> CharacterView
    this.trash = new Map();
    this.lampLights = [];
    this.decoLights = [];
    this.raycaster = new THREE.Raycaster();
    this.setupLights();
    this.buildOutdoors();
    this.streetView = new StreetView(this.scene, TOON_RAMP);
    this.roomSize = 0;
    this.floorKey = '';
    this.buildGroup = new THREE.Group(); this.scene.add(this.buildGroup);
    this.abilityFx = new AbilityFx(this.scene);
    this.steam = new Steam(this.scene);
    this.debugGroup = new THREE.Group(); this.scene.add(this.debugGroup);
    this.fx = FX ? new PostFX(this.gl) : null;
    this.pixelArt = pixelLook.on = game.state.settings.pixel !== false && !this.fx;   // the high-quality look is the smooth renderer's
    this.shadowDirty = true;
    this.applyPixelArt();
  }

  /** Turn the pixel-art look on or off (Settings → Display). Off is the smooth renderer exactly as it was. */
  setPixelArt(on) {
    if (on === this.pixelArt) return;
    this.pixelArt = pixelLook.on = on;   // the paper doll and the portraits follow (pixelview.js)
    this.applyPixelArt();
    this.reset();   // characters, trash and the door get their shadows back (or lose them) as they are rebuilt
    this.resize();
  }
  applyPixelArt() {
    // pixel art draws the sun's shadows only when the layout or the sun moves: characters (and what they carry, cups
    // on tables, trash) stop casting into it, they keep their contact shadows
    this.gl.shadowMap.autoUpdate = !this.pixelArt;
    this.shadowDirty = true;
    this.canvas.classList.toggle('pixel', this.pixelArt);
    if (!this.pixelArt && this.px) { this.px.rt.depthTexture.dispose(); this.px.rt.dispose(); this.px.mask.dispose(); this.px.mat.dispose(); this.px = null; }
  }
  /**
   * The pixel pass (as design/y2k-preview/src/SceneCanvas.tsx): the scene goes to a render target with its depth, then a
   * full-screen pass inks a pixel when it is opaque and a 4-neighbour is empty or clearly farther (so the line sits
   * on the nearer object's side), tone maps it and puts it on the (low-res) canvas.
   */
  pixelKit(w, h) {
    if (this.px && this.px.w === w && this.px.h === h) return this.px;
    if (this.px) { this.px.rt.depthTexture.dispose(); this.px.rt.dispose(); this.px.mask.dispose(); this.px.mat.dispose(); }
    const depth = new THREE.DepthTexture(w, h);
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    // the street's glitch mask (streetview.js): the lots being recovered, red = how hard they tear; drawn only while one does
    const mask = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: rt.texture },
        tDepth: { value: depth },
        texel: { value: new THREE.Vector2(1 / w, 1 / h) },
        ink: { value: new THREE.Color(INK) },
        inkSoft: { value: new THREE.Color(INK_SOFT) },
        sky: { value: new THREE.Vector3() },
        tMask: { value: mask.texture },
        uSeed: { value: 0 },
        uGlitch: { value: 0 },
        near: { value: this.cam.near },
        far: { value: this.cam.far },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 texel; uniform vec3 ink; uniform vec3 inkSoft; uniform vec3 sky; uniform float near; uniform float far;
        uniform sampler2D tMask; uniform float uSeed; uniform float uGlitch;
        varying vec2 vUv;
        float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
        float hash(float n) { return fract(sin(n * 78.233 + uSeed * 12.9898) * 43758.5453); }
        void main() {
          // glitch (the street's lots being recovered): rows in bands of 3 px; a band slides sideways where it crosses the mask
          vec2 uv = vUv;
          bool tear = false;
          if (uGlitch > 0.5) {
            float band = floor(vUv.y / texel.y / 3.0);
            float sh = floor((hash(band) - 0.5) * 28.0) * texel.x;
            float m = max(texture2D(tMask, vUv).r, texture2D(tMask, vUv - vec2(sh, 0.0)).r);
            tear = m > 0.02 && hash(band + 31.0) < m * 0.55;
            if (tear) uv.x += sh;
          }
          vec4 c = texture2D(tColor, uv);
          if (tear) c.r = texture2D(tColor, uv + vec2(2.0 * texel.x, 0.0)).r;
          // the sky is cleared, not drawn: it shows as the plain background colour, untouched by tone mapping (as before)
          if (c.a < 0.5) { gl_FragColor = vec4(sky, 1.0); return; }
          float d = lin(texture2D(tDepth, uv).x);
          float edge = 0.0;
          vec2 o[4];
          o[0] = vec2(texel.x, 0.0); o[1] = vec2(-texel.x, 0.0); o[2] = vec2(0.0, texel.y); o[3] = vec2(0.0, -texel.y);
          for (int i = 0; i < 4; i++) {
            vec4 cn = texture2D(tColor, uv + o[i]);
            float dn = lin(texture2D(tDepth, uv + o[i]).x);
            if (cn.a < 0.5 || dn - d > 0.006 * d + 0.15) edge = 1.0;
          }
          bool print = abs(c.a - 0.8) < 0.03;   // the street's grey print (alpha 0.8): inked softer
          vec3 rgb = mix(c.rgb, print ? inkSoft : ink, edge);
          gl_FragColor = vec4(rgb, 1.0);
          #include <tonemapping_fragment>
          // a sprite card (src/spriteview.js, alpha 0.7) was tone mapped when it was baked: its palette shows as it is;
          // so do the street's flat states (streetview.js: 0.7 line-art, 0.8 grey print)
          if (abs(c.a - 0.7) < 0.03 || print) gl_FragColor.rgb = rgb;
          #include <colorspace_fragment>
        }`,
      depthTest: false,
      depthWrite: false,
    });
    if (!this.pxQuad) {
      this.pxQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
      this.pxQuad.frustumCulled = false;
      this.pxScene = new THREE.Scene(); this.pxScene.add(this.pxQuad);
      this.pxCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    this.pxQuad.material = mat;
    return (this.px = { w, h, rt, mask, mat });
  }
  drawScene() {
    const gl = this.gl;
    if (!this.pixelArt) { if (this.fx) this.fx.render(this.scene, this.cam); else gl.render(this.scene, this.cam); return; }
    if (this.shadowDirty) { this.quietShadows(); gl.shadowMap.needsUpdate = true; this.shadowDirty = false; }
    const size = gl.getDrawingBufferSize(tmpSize);
    const kit = this.pixelKit(size.x, size.y), u = kit.mat.uniforms;
    const bg = this.scene.background;
    tmpColor.copy(bg).convertLinearToSRGB(); u.sky.value.set(tmpColor.r, tmpColor.g, tmpColor.b);
    u.near.value = this.cam.near; u.far.value = this.cam.far;
    this.scene.background = null;   // clear to empty, so the outline can find the sky
    u.uGlitch.value = this.streetTear ? 1 : 0;
    if (this.streetTear) {
      u.uSeed.value = Math.floor(this.time * 10) % 97;   // the slices jump about ten times a second
      gl.setRenderTarget(kit.mask);
      gl.setClearColor(0x000000, 1);
      gl.clear();
      this.streetView.drawMask(gl, this.scene, this.cam);
    }
    gl.setRenderTarget(kit.rt);
    gl.setClearColor(0x000000, 0);
    gl.render(this.scene, this.cam);
    this.scene.background = bg;
    gl.setRenderTarget(null);
    gl.render(this.pxScene, this.pxCam);
  }
  /** Everything that moves on its own stops casting into the (frozen) sun shadow map; reset() brings the casts back. */
  quietShadows() {
    const off = (o) => o.traverse((m) => { m.castShadow = false; });
    for (const cv of this.chars.values()) off(cv.root);
    for (const o of this.trash.values()) off(o);
    for (const v of this.furn.values()) for (const it of v.items.values()) off(it);
    if (this.door) off(this.door);
  }

  // ------------------------------------------------------------------ setup
  tex(id, repeat = 1) {
    const k = id + '|' + repeat;
    if (this.texCache.has(k)) return this.texCache.get(k);
    const sp = assets.sprite(id, 'any');
    const t = new THREE.Texture(sp ? sp.img : undefined);
    t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    this.texCache.set(k, t);
    return t;
  }

  setupLights() {
    const s = this.scene;
    // a soft sky fill with a darker bounce from below, and a strong sun: the sun's shadows and the shaded
    // undersides are what give the scene its depth (an even fill everywhere washes them out)
    this.hemi = new THREE.HemisphereLight(0xfff6e8, 0x8f7a66, 0.84);
    s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3.05);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.lowPower ? 1024 : 2048, this.lowPower ? 1024 : 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    s.add(this.sun); s.add(this.sun.target);
    this.fill = new THREE.DirectionalLight(0xdfe8ff, 0.35);
    this.fill.position.set(40, 20, -10);
    s.add(this.fill);
    s.background = new THREE.Color(this.env.background || '#bfe3f2');
    s.fog = new THREE.Fog(s.background, 90, 190);
  }

  buildOutdoors() {
    const g = new THREE.Group();
    this.scene.add(g);
    // the ground (roads, the café's block and the eight lots round it) is the street's: streetview.js, built with the room
    // door path
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lam('#ffffff', { map: this.tex('tex_path', 1) }));
    path.rotation.x = -Math.PI / 2; path.position.set(-1, 0.012, (DOOR_Y + 0.5) * TILE); path.receiveShadow = true;
    g.add(path);
    // no street lamps: from the camera's height their poles read as stray lines across the café
    this.outdoorGroup = g;
    this.treeGroup = new THREE.Group(); g.add(this.treeGroup);
  }

  tree(x, z, s = 1, seed = 0) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.3 * s, 1.6 * s, 7), lam('#a8744e'));
    trunk.position.y = 0.8 * s; trunk.castShadow = true; g.add(trunk);
    const greens = ['#7cc47a', '#8fd18a', '#6fb56d'];
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry((1.1 - i * 0.18) * s, 0), lam(greens[(i + seed) % 3], { flatShading: true }));
      c.position.set(Math.sin(i * 2.1 + seed) * 0.35 * s, (1.9 + i * 0.75) * s, Math.cos(i * 2.1 + seed) * 0.35 * s);
      c.rotation.set(seed + i, i, seed); c.castShadow = true; g.add(c);
    }
    g.position.set(x, 0, z);
    return g;
  }

  buildRoom(n) {
    if (this.room) this.scene.remove(this.room);
    const room = new THREE.Group();
    this.room = room;
    this.scene.add(room);
    const W = n * TILE, H = assets.grid.wallHeight || 3, T = assets.grid.wallThickness || 0.24;
    // foundation slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.3, W + 0.6), lam(this.env.foundation || '#e9dcc6'));
    slab.position.set(W / 2, -0.15, W / 2); slab.receiveShadow = true; room.add(slab);
    this.floorGroup = new THREE.Group(); room.add(this.floorGroup);
    this.floorKey = '';
    // walls: 4 sides, each tile a segment (so the door can be a gap); front sides turn into low cutaways
    this.wallMat = lam('#ffffff', { map: this.tex('tex_wall_plain', 1) });
    const wain = lam(this.env.wainscot || '#e9dcc9'), cap = lam(this.env.wallCap || '#fffaf1');
    this.sides = [];
    const mkSide = (name, outward) => { const s = new THREE.Group(); s.userData = { name, outward, h: 1 }; room.add(s); this.sides.push(s); return s; };
    const seg = (side, cx, cz, alongX, len = TILE, y0 = 0, y1 = H, withWain = true) => {
      const w = alongX ? len : T, d = alongX ? T : len;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, d), this.wallMat);
      body.position.set(cx, (y0 + y1) / 2, cz); body.castShadow = true; body.receiveShadow = true; side.add(body);
      if (withWain && y0 === 0) { const wn = new THREE.Mesh(new THREE.BoxGeometry(w + (alongX ? 0 : 0.06), 0.7, d + (alongX ? 0.06 : 0)), wain); wn.position.set(cx, 0.35, cz); wn.receiveShadow = true; side.add(wn); }
      const c = new THREE.Mesh(new THREE.BoxGeometry(w + (alongX ? 0 : 0.1), 0.12, d + (alongX ? 0.1 : 0)), cap); c.position.set(cx, y1 + 0.06, cz); side.add(c);
    };
    const west = mkSide('west', { x: -1, z: 0 }), north = mkSide('north', { x: 0, z: -1 }), east = mkSide('east', { x: 1, z: 0 }), south = mkSide('south', { x: 0, z: 1 });
    for (let i = 0; i < n; i++) {
      const c = i * TILE + TILE / 2;
      if (i === DOOR_Y) {
        // doorway: two posts and a lintel
        seg(west, -T / 2, i * TILE + 0.2, false, 0.4);
        seg(west, -T / 2, i * TILE + TILE - 0.2, false, 0.4);
        seg(west, -T / 2, c, false, TILE - 0.8, 2.35, H, false);
      } else seg(west, -T / 2, c, false);
      seg(north, c, -T / 2, true);
      seg(east, W + T / 2, c, false);
      seg(south, c, W + T / 2, true);
    }
    // soft shade on the floor along the foot of each wall (fake ambient occlusion: a few transparent strips)
    const ao = this.wallShadeMat || (this.wallShadeMat = (() => {
      const c = document.createElement('canvas'); c.width = 4; c.height = 64;
      const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 64);
      gr.addColorStop(0, 'rgba(60,38,20,0.38)'); gr.addColorStop(0.35, 'rgba(60,38,20,0.14)'); gr.addColorStop(1, 'rgba(60,38,20,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 4, 64);
      return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
    })());
    const SHADE = 0.9;
    const shade = (side, cx, cz, rotY) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(TILE, SHADE), ao);
      m.rotation.set(-Math.PI / 2, 0, rotY, 'YXZ');
      m.position.set(cx, 0.014, cz);
      m.renderOrder = -1;
      side.add(m);
    };
    for (let i = 0; i < n; i++) {
      const c = i * TILE + TILE / 2;
      if (i !== DOOR_Y) shade(west, SHADE / 2, c, Math.PI / 2);   // rotY turns the strip's dark edge toward its wall
      shade(north, c, SHADE / 2, 0);
      shade(east, W - SHADE / 2, c, -Math.PI / 2);
      shade(south, c, W - SHADE / 2, Math.PI);
    }
    // corner posts
    for (const [x, z] of [[-T / 2, -T / 2], [W + T / 2, -T / 2], [-T / 2, W + T / 2], [W + T / 2, W + T / 2]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(T, H + 0.12, T), cap); p.position.set(x, (H + 0.12) / 2, z); p.castShadow = true;
      (x < 0 ? west : east).add(p);
    }
    // front door (hinged on the lintel side), swings inward
    this.door = new THREE.Group();
    const leaf = models.instance('m_door'); leaf.scale.setScalar(0.78);
    this.door.add(leaf);
    this.door.position.set(-T / 2, 0, DOOR_Y * TILE + 0.37);
    room.add(this.door);
    this.buildDressing(room, W, T);
    // the street round the café moves out with the room; the café's own trees stand on its sidewalk (not on the door
    // side, where the passers-by walk)
    this.streetView.build(n, this.pixelArt);
    this.treeGroup.clear();
    const trees = [[W + 3.2, -3.2, 1.15], [W * 0.62, -3.4, 1.0], [W + 3.3, W * 0.45, 1.2], [W + 3.1, W + 3.2, 1.05], [W * 0.3, W + 3.3, 1.15]];
    trees.forEach(([x, z, s], i) => this.treeGroup.add(this.tree(x, z, s, i)));
    this.roomSize = n;
  }

  /** Café dressing that belongs to the building: OPEN plaque, shop sign, door mat, flower boxes outside. */
  buildDressing(room, W, T) {
    // wall decoration groups (one per wall, so each can hide with its wall's cut-away)
    this.decoSides = {};
    for (const side of this.sides) { const dg = new THREE.Group(); room.add(dg); this.decoSides[side.userData.name] = dg; side.userData.deco = dg; }
    this.wallKey = '';
    this.decoLights = [];

    // OPEN plaque, hanging on the inside of the door
    const openSign = (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      plate(ctx, 14, 14, w - 34, h - 34, { fill: OS.paper, lw: 8, drop: 6 });
      ctx.fillStyle = OS.denim; ctx.font = `72px ${PIXEL_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('OPEN', w / 2 - 3, h / 2);
    };
    const openTex = signTexture(256, 144, openSign);
    if (document.fonts) document.fonts.load(`72px ${PIXEL_FONT}`).then(() => { const c = openTex.image; openSign(c.getContext('2d'), c.width, c.height); openTex.needsUpdate = true; }).catch(() => {});
    const open = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.26), new THREE.MeshBasicMaterial({ map: openTex, transparent: true }));
    open.rotation.y = Math.PI; open.position.set(0.62, 1.55, -0.33);
    this.door.add(open);

    // shop sign above the doorway (both faces): a cream-painted board with the name brushed on by hand in denim, the
    // same lettering as the prologue's cart (assets/ui/collage/sign_lettering.webp, painted in once it has loaded)
    const board = (ctx, w, h) => {
      ctx.fillStyle = '#7a5134'; roundRect(ctx, 4, 4, w - 8, h - 8, 16); ctx.fill();
      ctx.fillStyle = '#efe3c8'; roundRect(ctx, 12, 12, w - 24, h - 24, 10); ctx.fill();
    };
    const signTex = signTexture(512, 160, board);
    const letters = new Image();
    letters.onload = () => {
      const c = signTex.image, ctx = c.getContext('2d'), w = c.width, h = c.height, lh = h * 0.8, lw = lh * letters.width / letters.height;
      board(ctx, w, h);
      ctx.drawImage(letters, (w - lw) / 2, (h - lh) / 2 + 2, lw, lh);
      signTex.needsUpdate = true;
    };
    letters.src = 'assets/ui/collage/sign_lettering.webp';
    const sign = new THREE.Group();
    for (const [rot, off] of [[0, 0.05], [Math.PI, -0.05]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.78), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
      m.rotation.y = rot; m.position.z = off; sign.add(m);
    }
    sign.rotation.y = Math.PI / 2;      // faces ±x, i.e. the street and the room
    sign.position.set(-T / 2, 2.62, DOOR_Y * TILE + TILE / 2);
    room.add(sign);
    this.signMesh = sign;
    this.signTex = signTex;   // the coffee cart carries the same board

    // door mat just inside the door (lies diagonal so its cup reads upright from the default camera)
    const matHolder = new THREE.Group();
    const matMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4), lam('#ffffff', { map: this.tex('tex_doormat', 1), transparent: true }));
    matMesh.rotation.x = -Math.PI / 2; matMesh.receiveShadow = true;
    matHolder.add(matMesh); matHolder.rotation.y = Math.PI / 4; matHolder.position.set(1.7, 0.016, (DOOR_Y + 0.5) * TILE);
    room.add(matHolder);
    this.matHolder = matHolder;

    // flower boxes and a welcome sign outside (this.dressing: what the opening's bare lot hides, ui/opening.js)
    this.dressing = [matHolder];
    const outside = (id, x, z, rot, sc = 1) => { const o = models.instance(id); o.position.set(x, 0, z); o.rotation.y = rot; o.scale.setScalar(sc); room.add(o); this.dressing.push(o); };
    outside('m_welcome_sign', -1.5, DOOR_Y * TILE - 0.9, -Math.PI / 2 + 0.25);
    outside('m_flower_box', -1.1, DOOR_Y * TILE + TILE + 1.4, -Math.PI / 2, 0.9);
    for (const f of [0.22, 0.52, 0.8]) outside('m_flower_box', W * f, W + 1.15, Math.PI, 0.95);
    for (const f of [0.28, 0.7]) outside('m_flower_box', W + 1.15, W * f, -Math.PI / 2, 0.95);
    outside('m_planter', W * 0.5, -1.2, 0, 1);
  }

  /** Put a wall piece's holder flat against `side`, `a` world units along it. */
  hangOn(holder, side, a, w, sz) {
    const W = this.game.world.size * TILE, d = sz.z / 2 + 0.04, y = w.y - sz.y / 2;
    holder.rotation.y = 0;
    if (side === 'north') holder.position.set(a, y, d);
    else if (side === 'west') { holder.position.set(d, y, a); holder.rotation.y = Math.PI / 2; }
    else if (side === 'east') { holder.position.set(W - d, y, a); holder.rotation.y = -Math.PI / 2; }
    else { holder.position.set(a, y, W - d); holder.rotation.y = Math.PI; }
  }
  /** Hang the owned wall decorations where the player put them (older saves fill the default slots). */
  syncWallDecor() {
    const g = this.game, b = g.build;
    const lifted = b.active && b.movingWall;   // the piece being moved is drawn as the ghost instead
    const owned = (g.state.wallDeco || []).filter((id) => wallDecorById[id] && id !== lifted);
    const layout = wallLayout(g.world.size, DOOR_Y, owned, g.state.wallPos);
    const key = g.world.size + '|' + owned.map((id) => layout[id] ? `${id}@${layout[id].side}${layout[id].a}` : id).join(',');
    if (key !== this.wallKey) {
      this.wallKey = key;
      for (const dg of Object.values(this.decoSides)) dg.clear();
      this.decoLights = [];
      for (const id of owned) {
        const w = wallDecorById[id], spot = layout[id];
        if (!spot) continue;
        const o = models.instance(w.asset, w.tint);
        o.traverse((m) => { if (m.isMesh) m.castShadow = false; });
        const sz = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
        const holder = new THREE.Group();
        holder.add(o);
        if (w.light) { const L = new THREE.PointLight(0xffc98a, 0, 7, 1.5); L.position.set(0, sz.y * 0.6, 0.55); holder.add(L); this.decoLights.push(L); }
        this.hangOn(holder, spot.side, spot.a, w, sz);
        this.decoSides[spot.side].add(holder);
      }
    }
    const glow = 0.5 + this.lampOn * 3;
    for (const L of this.decoLights) L.intensity = glow;
  }

  /** Draw another café (a friend's while visiting, then yours again): drop every view of the old one; the next frame builds the new. */
  show(game) {
    if (game === this.game) return;
    this.reset();
    this.game = game;
    game.renderer = this;
    this.resize();
  }
  /** Forget every drawn piece of the café (its world or team was replaced): the next frame builds them again. */
  reset() {
    for (const v of this.furn.values()) this.scene.remove(v.obj);
    this.furn.clear();
    for (const cv of this.chars.values()) cv.dispose(this.scene);
    this.chars.clear();
    for (const o of this.trash.values()) this.scene.remove(o);
    this.trash.clear();
    this.roomSize = 0;   // rebuilds the room, the walls' decorations and the floor
  }

  // ------------------------------------------------------------------ per frame
  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(this.lowPower ? 1.5 : 2, window.devicePixelRatio || 1);
    // pixel art: the canvas itself is the low-res picture, PPU pixels to a world unit at the look-at point (zooming in
    // makes the pixels bigger, as in the preview), and CSS scales it up with image-rendering: pixelated; the overlay
    // keeps the full resolution
    const c = this.game.camera;
    this.pxDist = c.dist;
    this.gl.setPixelRatio(this.pixelArt ? clamp(2 * PPU * c.dist * Math.tan((c.fov * Math.PI) / 360) / Math.max(1, r.height), 0.2, this.dpr) : this.dpr);
    this.gl.setSize(r.width, r.height, false);
    this.overlay.width = Math.round(r.width * this.dpr);
    this.overlay.height = Math.round(r.height * this.dpr);
    this.cam.aspect = r.width / Math.max(1, r.height);
    this.cam.updateProjectionMatrix();
    this.game.camera.setViewport(r.width, r.height);
  }

  render(realDt) {
    const g = this.game;
    this.time += realDt;
    const c = g.camera;
    c.update(realDt);
    // pixel art keeps PPU at the look-at point all through a zoom (the canvas follows every 1% of distance): waiting for
    // the zoom to settle left the scene at the old resolution meanwhile, so the sprites drifted off their size, then popped
    if (this.pixelArt && Math.abs(c.dist - this.pxDist) > this.pxDist * 0.01) this.resize();
    this.syncCamera();
    if (this.roomSize !== g.world.size) {
      this.buildRoom(g.world.size);
      // the view may roam out to the middle of the street's lots (the street map flies there)
      const e = this.streetView.layout.ext;
      g.camera.setRoom(g.world.size, { x0: e.x0 + DEPTH / 2, x1: e.x1 - DEPTH / 2, z0: e.z0 + DEPTH / 2, z1: e.z1 - DEPTH / 2 });
      this.shadowDirty = true;
    }
    // the coffee cart stage (cart.js): no walls till the first expansion, which pops the shop up round the cart
    const cart = isCart(g);
    if (this.cart && !cart) this.shopPopAt = this.time;
    this.cart = cart;
    this.updateLighting(realDt);
    this.syncFloors();
    this.syncWalls(realDt);
    this.syncCart();
    this.syncWallDecor();
    this.syncDoor();
    this.syncConstruction();
    this.syncFurniture(realDt);
    this.syncTrash();
    this.syncCharacters(realDt);
    this.abilityFx.update(g, this.chars, this.time, realDt);
    this.steam.resize(this.gl.domElement.height, this.cam.fov);
    this.steam.update(realDt);
    this.syncBuild();
    this.syncDebug();
    g.street.tick(realDt);
    this.cam.updateMatrixWorld();
    const buf = this.gl.getDrawingBufferSize(tmpSize);
    this.streetTear = this.streetView.update(g, this.cam, buf.x, buf.y, realDt) && this.pixelArt;
    this.drawScene();
    this.drawOverlay();
  }

  updateLighting() {
    const g = this.game, n = g.world.size * TILE;
    const hr = HOUR ?? g.day.hour;
    // sun keeps a fixed "top-left" direction for the default view; colour/intensity follow the clock
    // the night runs from 22 on to 32 (08:00 of the next round): dark until it lifts toward dawn
    const dawn = clamp((hr - 29) / 3, 0, 1);
    const t = clamp((hr - 8) / 14, 0, 1) * (1 - dawn);
    const eve = clamp((hr - 17) / 3, 0, 1) * (1 - dawn), night = clamp((hr - 20) / 2, 0, 1) * (1 - dawn), morn = Math.max(clamp((10 - hr) / 2, 0, 1), dawn);
    const sunCol = hexMix('#fff4e2', '#ffc58f', eve).lerp(new THREE.Color('#9fb0ff'), night).lerp(new THREE.Color('#ffe6c4'), morn);
    this.sun.color.copy(sunCol);
    this.sun.intensity = lerp(3.05, 1.9, eve) * lerp(1, 0.45, night);
    this.hemi.intensity = lerp(0.84, 0.66, eve) * lerp(1, 1.05, night);   // the fill holds up at night (blue moonlight), or the closed café goes murky
    RIM.value = lerp(0.42, 0.3, eve) * lerp(1, 0.35, night);
    this.steam.setLight(1 - night * 0.6);
    this.hemi.color.copy(hexMix('#fff6e8', '#ffd9b5', eve).lerp(new THREE.Color('#aab8ff'), night));
    // the sprites were baked in noon light: they take the change of the sun and the sky from noon
    const sl = SPRITE_LIGHT.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity).add(tmpColor.copy(sunCol).multiplyScalar(this.sun.intensity * 0.4));
    sl.r = clamp(sl.r / SPRITE_NOON.r, 0.4, 1.05); sl.g = clamp(sl.g / SPRITE_NOON.g, 0.4, 1.05); sl.b = clamp(sl.b / SPRITE_NOON.b, 0.4, 1.05);
    const sky = hexMix(this.env.background || '#bfe3f2', '#f7c7a5', eve).lerp(new THREE.Color('#44507e'), night);
    this.scene.background.copy(sky); this.scene.fog.color.copy(sky);
    const cx = n / 2, cz = n / 2;
    tmpV.set(cx - 22, 34 - t * 6, cz + 12 - t * 16);
    if (!this.pixelArt) this.sun.position.copy(tmpV);
    else if (this.shadowDirty || tmpV.distanceTo(this.sun.position) > SUN_STEP) { this.sun.position.copy(tmpV); this.shadowDirty = true; }
    this.sun.target.position.set(cx, 0, cz);
    const r = n / 2 + 16;
    const sc = this.sun.shadow.camera;
    if (sc.right !== r) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 1; sc.far = 120; sc.updateProjectionMatrix(); }
    this.lampOn = clamp((hr - 17.5) / 1.5, 0, 1) * (1 - dawn);
    if (this.fx) {
      // the night-market look: a deeper, cooler night so the lamps carry the scene; bloom only takes what is brighter
      // than the sunlit paving by day, and opens up as the lamps come on
      const dark = Math.max(eve * 0.4, night);
      this.hemi.intensity *= lerp(1, 0.62, night);
      this.sun.intensity *= lerp(1, 0.55, night);
      this.scene.background.lerp(new THREE.Color('#0e1630'), night * 0.75); this.scene.fog.color.copy(this.scene.background);
      this.fx.comp.uniforms.uCon.value = lerp(1.06, 1.16, night);
      RIM.value = lerp(RIM.value, 0.7, night);   // a cool moonlit edge, so characters away from the lamps still read
      RIM_COL.value.setRGB(1, 0.92, 0.8).lerp(tmpColor.set('#7cc8ff'), night);
      this.fx.p.threshold = lerp(2.4, 0.95, dark);
      this.fx.p.bloom = lerp(0.35, 1.1, dark);
      this.fx.comp.uniforms.uLift.value.set(lerp(0.01, 0.0, night), lerp(0.02, 0.025, night), lerp(0.04, 0.07, night));
    }
  }

  syncFloors() {
    const w = this.game.world;
    const key = w.size + ':' + (this.cart ? 'cart' : w.floors.map((c) => c.join(',')).join(';'));
    if (key === this.floorKey) return;
    this.floorKey = key;
    if (this.floorGeo) this.floorGeo.dispose();
    this.floorGroup.clear();
    const geo = this.floorGeo = new THREE.PlaneGeometry(TILE, TILE);
    const mats = new Map();
    for (let x = 0; x < w.size; x++) for (let y = 0; y < w.size; y++) {
      const fl = this.cart ? { id: 'lot' } : w.floorOf(x, y);   // the cart stands on the empty lot's paving
      let m = mats.get(fl.id);
      if (!m) { m = this.cart ? lam('#ffffff', { map: paving() }) : lam(fl.tint || '#ffffff', { map: this.tex(fl.asset, 1) }); mats.set(fl.id, m); }
      const t = new THREE.Mesh(geo, m);
      t.rotation.x = -Math.PI / 2; t.position.set(x * TILE + 1, 0.005, y * TILE + 1); t.receiveShadow = true;
      this.floorGroup.add(t);
    }
  }

  syncWalls(dt) {
    const wp = this.game.world.wall();
    if (this.wallTexId !== wp.asset) { this.wallMat.map = this.tex(wp.asset, 1); this.wallMat.needsUpdate = true; this.wallTexId = wp.asset; }
    this.wallMat.color.set(wp.tint || '#ffffff');
    const v = this.game.camera.viewDir();
    // the shop popping up out of the cart stage: each wall stands up in turn and overshoots, like a pop-up book
    const pop = this.shopPopAt != null ? (this.time - this.shopPopAt) / 1.3 : 2;
    if (pop >= 2) this.shopPopAt = null;
    this.sides.forEach((s, i) => {
      const o = s.userData.outward;
      const front = o.x * v.x + o.z * v.z > 0.25; // wall stands between the camera and the room
      const target = this.cart ? 0 : front ? 0.16 : 1;
      if (Math.abs(target - s.userData.h) > 1e-4) this.shadowDirty = true;   // a wall folding down moves its shadow
      if (pop < 1.6) { s.userData.h = target * easeOutBack(clamp(pop * 1.3 - i * 0.12, 0, 1)); this.shadowDirty = true; }
      else s.userData.h += (target - s.userData.h) * Math.min(1, dt * 6);
      s.scale.y = Math.max(s.userData.h, 1e-3);
      s.visible = s.userData.h > 0.01;
      if (s.userData.deco) s.userData.deco.visible = s.userData.h > 0.92;
      if (s.userData.name === 'west') this.doorHidden = s.userData.h < 0.5;
    });
    // no shop front on a cart: the door, the sign over it and the mat come with the walls
    this.signMesh.visible = this.matHolder.visible = !this.cart;
  }

  /** The coffee cart round the till and the espresso station while the café is a cart (cart.js): built when they
   *  move, popped up on its own (popCart, after the prologue) and folded away as the shop stands up round it. */
  syncCart() {
    const g = this.game, span = this.cart ? cartSpan(g.world) : null;
    const key = span ? JSON.stringify(span) : '';
    if (key && key !== this.cartKey) {
      if (this.cartObj) this.scene.remove(this.cartObj);
      this.cartObj = buildCart(span, TILE, this.signTex);
      this.scene.add(this.cartObj);
      this.cartLights = this.fx ? new CartLights(this.cartObj) : null;
      this.cartKey = key;
      this.shadowDirty = true;
    }
    if (!this.cartObj) return;
    if (this.cartLights) this.cartLights.update(1 / 60, this.lampOn);
    const body = this.cartObj.children[0];
    if (!this.cart) {   // the shop is up: the cart folds down and goes
      body.scale.y = Math.max(0, body.scale.y - 0.03);
      this.shadowDirty = true;
      if (body.scale.y <= 0) { this.scene.remove(this.cartObj); this.cartObj = null; this.cartKey = ''; }
      return;
    }
    const k = this.cartPopAt != null ? (this.time - this.cartPopAt) / 0.7 : 1;
    if (k < 1) this.shadowDirty = true;
    else this.cartPopAt = null;
    body.scale.y = Math.max(1e-3, easeOutBack(clamp(k, 0, 1)));
  }
  /** Pop the cart up like a page of a pop-up book (the prologue's centre well lands on the lot). */
  popCart() { this.cartPopAt = this.time; }

  syncDoor() {
    const open = this.game.doorOpen || 0;
    this.door.rotation.y = -Math.PI / 2 + open * 1.35;
    this.door.visible = !this.doorHidden && !this.cart;
  }

  placeFurniture(obj, f) {
    const [w, h] = f.fp;
    obj.position.set((f.x + w / 2) * TILE, 0, (f.y + h / 2) * TILE);
    obj.rotation.y = DIR_YAW[f.dir];
  }

  syncFurniture(dt) {
    const g = this.game, world = g.world, hide = g.build.moving;
    const live = new Set();
    let lamps = 0;
    for (const f of world.furniture) {
      if (f === hide) continue;
      live.add(f.uid);
      const cat = furnitureById[f.type];
      const key = f.type + ':' + f.x + ':' + f.y + ':' + f.dir;
      let v = this.furn.get(f.uid);
      if (!v || v.key !== key) {
        if (v) this.scene.remove(v.obj);
        const obj = models.instance(cat.asset, cat.tint);
        if (this.pixelArt) toonize(obj);   // setPixelArt's reset() rebuilds the furniture, so this follows the setting
        this.placeFurniture(obj, f);
        this.scene.add(obj);
        v = { obj, key, f, items: new Map(), base: obj.position.clone() };
        this.furn.set(f.uid, v);
        this.shadowDirty = true;
      }
      const o = v.obj;
      // placement bounce & broken wobble
      const b = f.bounce || 0;
      if (b > 0) this.shadowDirty = true;
      o.scale.set(1 + Math.sin(b * Math.PI * 3) * 0.06 * b, 1 - Math.sin(b * Math.PI * 3) * 0.08 * b, 1 + Math.sin(b * Math.PI * 3) * 0.06 * b);
      o.position.x = v.base.x + (f.broken ? Math.sin(this.time * 30) * (Math.sin(this.time * 2) > 0.6 ? 0.04 : 0) : 0);
      if (f.broken && Math.random() < dt * 3) g.fx.puff(g.at(f.x + f.fp[0] / 2, f.y + f.fp[1] / 2, 80), '#b9b2ad');
      const def = models.def(cat.asset) || {};
      // things resting on the surface
      const want = new Map();
      if (f.kind === 'table') want.set('plant', { id: 'm_table_plant', off: [0, 0], scale: 0.8 });
      if (f.kind === 'table' && f.seats) {
        // in tiles from the table's centre: the round table top is only 0.375 tiles across from the
        // middle, so each guest's things sit between the centre plant and the edge on their side
        const R = 0.225, SIDE = 0.085;
        for (const s of f.seats) {
          const dx = s.chair.x - f.x, dz = s.chair.y - f.y;
          if (s.dirty) want.set('d' + s.chair.uid, { id: 'm_plate_dirty', off: [dx * 0.2, dz * 0.2], scale: 0.55 });
          if (s.food) want.set('f' + s.chair.uid + s.food.dish, { dish: s.food.dish, off: [dx * R - dz * (s.drink ? SIDE : 0), dz * R + dx * (s.drink ? SIDE : 0)], scale: 0.42 });
          if (s.drink) want.set('k' + s.chair.uid + s.drink.dish, { dish: s.drink.dish, off: [dx * R + dz * SIDE, dz * R - dx * SIDE], scale: 0.42 });
        }
      }
      if (f.kind === 'stove') {
        if (f.cooking && !f.ready) want.set('pan', { id: def.cookProp || 'm_pan', off: [0, def.cookProp ? 0.3 : 0.1], scale: def.cookScale || 0.9, wob: true });
        if (f.ready) want.set('r' + f.ready.dish, { dish: f.ready.dish, off: [0, 0.1], scale: 0.55 });
      }
      if (f.kind === 'bar' && f.slots) {   // the pastry case shows what is really on each shelf (manifest `shelves`, model space)
        // one bake per shelf, shown as a little row of them (`shelfRow`: x offsets) so a shelf looks stocked
        f.slots.forEach((s, i) => {
          const at = s && s.dish && def.shelves && def.shelves[i];
          if (at) for (const [n, dx] of (def.shelfRow || [0]).entries()) want.set(`s${i}${n}${s.dish}`, { dish: s.dish, local: [at[0] + dx, at[1], at[2]], scale: def.shelfScale || 0.4 });
        });
      }
      for (const [k, it] of v.items) if (!want.has(k)) { o.remove(it); v.items.delete(k); }
      for (const [k, spec] of want) {
        let it = v.items.get(k);
        if (!it) {
          const id = spec.id || this.dishModel(spec.dish);
          it = models.instance(id);
          if (this.pixelArt) toonize(it);
          it.scale.setScalar(spec.scale);
          o.add(it);
          v.items.set(k, it);
        }
        // offsets are in world space; convert into the (rotated) furniture's local frame
        if (spec.local) { it.position.set(...spec.local); continue; }
        tmpV.set(spec.off[0] * TILE, 0, spec.off[1] * TILE).applyAxisAngle(Y_UP, -o.rotation.y);
        it.position.set(tmpV.x, (def.surfaceHeight || 1) + (spec.wob ? Math.abs(Math.sin(this.time * 10)) * 0.03 : 0), tmpV.z);
      }
      // steam (3D, src/steam.js): wisps from the group heads and the fresh cup while the machine brews, now and
      // then a hiss from the steam wand (manifest `steam`, in the station's own frame), a curl off hot drinks
      v.steamT = (v.steamT || 0) - dt;
      if (f.kind === 'stove' && f.cooking && !f.ready) {
        const st = def.steam;
        if (v.steamT <= 0) {
          v.steamT = 0.12 + Math.random() * 0.1;
          if (st && st.wisp) this.steam.emit(o.localToWorld(tmpV.set(...st.wisp[Math.floor(Math.random() * st.wisp.length)])), 'wisp');
          const cup = v.items.get('pan');
          if (cup && Math.random() < 0.6) { cup.getWorldPosition(tmpV); tmpV.y += 0.18; this.steam.emit(tmpV, 'cup'); }
          if (!st) { const cx = f.x + f.fp[0] / 2, cy = f.y + f.fp[1] / 2; this.steam.emit(tmpV.set(cx * TILE, 1.9, cy * TILE), 'wisp'); }
        }
        v.wandT = (v.wandT ?? 0.8 + Math.random() * 1.5) - dt;
        if (st && st.wand && v.wandT <= 0) {
          v.wandT = 2.5 + Math.random() * 2.5;
          const at = o.localToWorld(tmpV.set(...st.wand)).clone();
          const dir = new THREE.Vector3(...(st.wandDir || [0, -1, 0])).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())).normalize();
          this.steam.burst(at, dir);
        }
      } else v.wandT = null;
      if (v.steamT <= 0 && f.kind === 'table' && f.seats) {
        v.steamT = 0.22 + Math.random() * 0.15;
        for (const s of f.seats) {
          const hot = s.food && dishById[s.food.dish] && ['coffee', 'tea'].includes(dishById[s.food.dish].cat);
          if (!hot || !s.customer || s.customer.state !== 'eating') continue;
          const cup = v.items.get('f' + s.chair.uid + s.food.dish);
          if (!cup) continue;
          cup.getWorldPosition(tmpV); tmpV.y += 0.2;
          this.steam.emit(tmpV, 'cup');
        }
      }
      // evening lamps
      if (def.light) {
        if (!v.light) { v.light = new THREE.PointLight(0xffd9a0, 0, 9, 1.6); v.light.position.set(...def.light); o.add(v.light); }
        v.light.intensity = lamps < 8 ? this.lampOn * 7 : 0;
        lamps++;
      }
      if (f.kind === 'arcade') o.traverse((m) => { if (m.userData && m.userData.glow) m.material.color.setHSL((this.time * 0.15) % 1, 0.6, f.broken ? 0.25 : 0.72); });
    }
    for (const [uid, v] of this.furn) if (!live.has(uid)) { this.scene.remove(v.obj); this.furn.delete(uid); this.shadowDirty = true; }
  }

  dishModel(dishId) { return dishById[dishId] ? dishById[dishId].asset : 'm_plate'; }

  syncTrash() {
    const live = new Set();
    for (const t of this.game.world.trash) {
      live.add(t.uid);
      if (!this.trash.has(t.uid)) {
        const o = models.instance('m_trash');
        o.position.set((t.x + 0.5) * TILE + t.rot, 0, (t.y + 0.5) * TILE - t.rot * 0.5);
        o.rotation.y = t.rot * 6;
        this.scene.add(o);
        this.trash.set(t.uid, o);
      }
    }
    for (const [k, o] of this.trash) if (!live.has(k)) { this.scene.remove(o); this.trash.delete(k); }
  }

  refreshCharacter(a) { const cv = this.chars.get(a); if (cv) { cv.dispose(this.scene); this.chars.delete(a); } }

  syncCharacters(dt) {
    const g = this.game;
    const list = [...g.agents, ...g.ambient];
    const live = new Set(list);
    for (const a of list) {
      let cv = this.chars.get(a);
      // pixel art: a baked sprite where the character has one (loaded the first time it is wanted), else the model
      const sprite = this.pixelArt && !!spriteSheet((a.look && a.look.model) || 'guest_b');
      if (cv && !!cv.sprite !== sprite) { cv.dispose(this.scene); cv = null; }
      if (!cv) { cv = sprite ? new SpriteView(this.scene, a) : new CharacterView(this.scene, a); this.chars.set(a, cv); }
      if (!a.pose) a.pose = {};
      cv.root.visible = a.visible !== false;
      cv.update(dt, g);
    }
    for (const [a, cv] of this.chars) if (!live.has(a)) { cv.dispose(this.scene); this.chars.delete(a); }
    this.syncFocus();
  }

  /**
   * The tour's focus (game.focus, a character): it glows in the accent yellow over a pulsing ring on the floor.
   * Drawn in the scene itself, so it stays on them however fast the view is dragged.
   */
  syncFocus() {
    const g = this.game, fa = g.focus && !g.focus.gone ? g.focus : null;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
    for (const [a, cv] of this.chars) cv.setGlow(a === fa ? 0.4 + 0.35 * pulse : 0);
    if (!this.focusRing) {
      const mat = new THREE.MeshBasicMaterial({ color: FOCUS_COLOR, transparent: true, depthWrite: false });
      this.focusRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.98, 40), mat);
      this.focusRing.rotation.x = -Math.PI / 2;
      this.focusRing.renderOrder = 2;
      this.scene.add(this.focusRing);
    }
    const cv = fa && this.chars.get(fa), ring = this.focusRing;
    ring.visible = !!(cv && cv.root.visible);
    if (!ring.visible) return;
    ring.position.set(cv.root.position.x, 0.06, cv.root.position.z);
    ring.scale.setScalar(1 + 0.15 * pulse);
    ring.material.opacity = 0.55 + 0.4 * pulse;
  }

  // ------------------------------------------------------------------ build mode & debug visuals
  // Flat markers (tiles, dots) come from a pool with shared geometry/materials: nothing is
  // allocated per frame.
  markerMat(color, op) {
    const k = color + '|' + op;
    if (!this.markerMats) this.markerMats = new Map();
    let m = this.markerMats.get(k);
    if (!m) { m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false }); this.markerMats.set(k, m); }
    return m;
  }
  marker(group, kind, x, y, color, op, h, size) {
    const pool = group.userData.pool || (group.userData.pool = { tile: [], dot: [], used: { tile: 0, dot: 0 } });
    if (!this.markerGeo) this.markerGeo = { tile: new THREE.PlaneGeometry(1, 1), dot: new THREE.CircleGeometry(0.5, 16) };
    let m = pool[kind][pool.used[kind]];
    if (!m) { m = new THREE.Mesh(this.markerGeo[kind]); m.rotation.x = -Math.PI / 2; group.add(m); pool[kind].push(m); }
    pool.used[kind]++;
    m.visible = true;
    m.material = this.markerMat(color, op);
    m.scale.set(size, size, 1);
    m.position.set((x + 0.5) * TILE, h, (y + 0.5) * TILE);
    return m;
  }
  beginMarkers(group) {
    const pool = group.userData.pool;
    if (pool) { for (const k of ['tile', 'dot']) { for (const m of pool[k]) m.visible = false; pool.used[k] = 0; } }
  }

  syncBuild() {
    const b = this.game.build, grp = this.buildGroup;
    this.beginMarkers(grp);
    if (this.ghostObj) this.ghostObj.visible = false;
    if (this.wallGhost) this.wallGhost.visible = false;
    if (this.gridLines) this.gridLines.visible = false;
    if (!b.active) return;
    const n = this.game.world.size;
    if (!this.gridLines || this.gridN !== n) {
      if (this.gridLines) { grp.remove(this.gridLines); this.gridLines.geometry.dispose(); }
      const pts = [];
      for (let i = 0; i <= n; i++) { pts.push(i * TILE, 0.03, 0, i * TILE, 0.03, n * TILE, 0, 0.03, i * TILE, n * TILE, 0.03, i * TILE); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.gridLines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#6e4f3a', transparent: true, opacity: 0.3 }));
      this.gridN = n;
      grp.add(this.gridLines);
    }
    this.gridLines.visible = true;
    if (b.selected && !b.moving) {
      const f = b.selected, pulse = Math.round((0.35 + Math.sin(this.time * 5) * 0.15) * 20) / 20;
      for (let i = 0; i < f.fp[0]; i++) for (let j = 0; j < f.fp[1]; j++) this.marker(grp, 'tile', f.x + i, f.y + j, '#ffffff', pulse, 0.04, TILE - 0.12);
    }
    const gh = b.ghost;
    if (gh && gh.kind === 'wall') return this.syncWallGhost(grp, gh);
    if (!gh) return;
    const col = gh.valid ? '#78d282' : '#eb6464';
    for (const t of gh.tiles || []) this.marker(grp, 'tile', t.x, t.y, col, 0.45, 0.04, TILE - 0.12);
    for (const t of gh.access || []) this.marker(grp, 'dot', t.x, t.y, t.ok ? '#ffffff' : '#eb6464', 0.85, 0.05, 0.7);
    if (gh.type) {
      const cat = furnitureById[gh.type];
      const key = gh.type + '|' + gh.valid;
      if (this.ghostKey !== key) {
        if (this.ghostObj) grp.remove(this.ghostObj);
        this.ghostKey = key;
        this.ghostObj = models.instance(cat.asset, cat.tint);
        this.ghostObj.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.7; m.material.color.lerp(new THREE.Color(col), 0.35); m.castShadow = false; } });
        grp.add(this.ghostObj);
      }
      this.ghostObj.visible = true;
      this.placeFurniture(this.ghostObj, { x: gh.x, y: gh.y, dir: gh.dir, fp: World.footprint(gh.type, gh.dir) });
    }
  }

  /** A see-through copy of the wall piece where it would hang, green when it fits and red when it doesn't. */
  syncWallGhost(grp, gh) {
    const w = wallDecorById[gh.id], col = gh.valid ? '#78d282' : '#eb6464';
    const key = gh.id + '|' + gh.valid;
    if (this.wallGhostKey !== key) {
      if (this.wallGhost) grp.remove(this.wallGhost);
      this.wallGhostKey = key;
      const o = models.instance(w.asset, w.tint);
      o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.75; m.material.color.lerp(new THREE.Color(col), 0.4); m.castShadow = false; } });
      this.wallGhostSize = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
      this.wallGhost = new THREE.Group(); this.wallGhost.add(o);
      grp.add(this.wallGhost);
    }
    this.wallGhost.visible = true;
    this.hangOn(this.wallGhost, gh.side, gh.a, w, this.wallGhostSize);
  }

  /** Where the pointer meets the inside of a standing (not cut-away) wall: { side, a, y } or null. */
  pickWall(vx, vy) {
    const r = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2((vx / r.width) * 2 - 1, -(vy / r.height) * 2 + 1), this.cam);
    const { origin: o, direction: d } = this.raycaster.ray;
    const W = this.game.world.size * TILE, H = assets.grid.wallHeight || 3;
    let best = null;
    for (const s of this.sides || []) {
      if (s.userData.h < 0.92) continue;
      const n = s.userData.name;
      const alongX = n === 'north' || n === 'south', plane = n === 'north' || n === 'west' ? 0 : W;
      const dc = alongX ? d.z : d.x, oc = alongX ? o.z : o.x;
      if (Math.abs(dc) < 1e-6) continue;
      if ((plane === 0 && dc > 0) || (plane === W && dc < 0)) continue;   // only the inner face
      const t = (plane - oc) / dc;
      if (t <= 0 || (best && t >= best.t)) continue;
      const y = o.y + d.y * t, a = alongX ? o.x + d.x * t : o.z + d.z * t;
      if (y < 0.2 || y > H + 0.1 || a < 0 || a > W) continue;
      best = { t, side: n, a: Math.round(a * 4) / 4, y };
    }
    if (!best) return null;
    // a wall behind the floor point you're aiming at doesn't count
    const g = this.groundAt(vx, vy);
    if (g && g.x > 0.05 && g.x < W - 0.05 && g.z > 0.05 && g.z < W - 0.05) {
      const tg = Math.hypot(g.x - o.x, -o.y, g.z - o.z);
      if (tg < best.t) return null;
    }
    return { side: best.side, a: best.a, y: best.y };
  }
  /** The hung wall piece under the pointer (id), if any. */
  pickWallDecor(vx, vy) {
    const hit = this.pickWall(vx, vy);
    if (!hit || hit.y < 0.8) return null;
    const g = this.game, layout = wallLayout(g.world.size, DOOR_Y, g.state.wallDeco || [], g.state.wallPos);
    let best = null, bd = 1.0;
    for (const [id, p] of Object.entries(layout)) if (p.side === hit.side && Math.abs(p.a - hit.a) < bd) { bd = Math.abs(p.a - hit.a); best = id; }
    return best;
  }
  /** Screen position of a spot on a wall (for the floating build buttons). */
  wallScreen(side, a, y) {
    const W = this.game.world.size * TILE, v = new THREE.Vector3();
    if (side === 'north') v.set(a, y, 0.1); else if (side === 'south') v.set(a, y, W - 0.1);
    else if (side === 'west') v.set(0.1, y, a); else v.set(W - 0.1, y, a);
    return this.projectV(v);
  }

  syncDebug() {
    const g = this.game, grp = this.debugGroup;
    this.beginMarkers(grp);
    if (this.debugLines) { for (const l of this.debugLines) { grp.remove(l); l.geometry.dispose(); } }
    this.debugLines = [];
    if (!g.debug.grid) return;
    const w = g.world;
    for (let x = 0; x < w.size; x++) for (let y = 0; y < w.size; y++) this.marker(grp, 'tile', x, y, w.isWalkable(x, y) ? '#78c88c' : '#e65a5a', 0.3, 0.06, 1.8);
    if (!this.pathMats) this.pathMats = { customer: new THREE.LineBasicMaterial({ color: '#dc783c' }), staff: new THREE.LineBasicMaterial({ color: '#3c78dc' }) };
    for (const a of g.agents) {
      for (const t of g.agentTiles.claims(a)) this.marker(grp, 'tile', t.x, t.y, '#5a78dc', 0.45, 0.08, 0.8);
      if (a.path && a.path.length) {
        const pts = [new THREE.Vector3(a.x * TILE, 0.12, a.y * TILE), ...a.path.map((t) => new THREE.Vector3((t.x + 0.5) * TILE, 0.12, (t.y + 0.5) * TILE))];
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), this.pathMats[a.kind] || this.pathMats.staff);
        grp.add(l); this.debugLines.push(l);
      }
    }
  }

  // ------------------------------------------------------------------ overlay (2D, projected)
  /** Project a grid position (+ height in world units) to overlay pixels. */
  project(gx, gy, h = 0) {
    tmpV.set(gx * TILE, h, gy * TILE).project(this.cam);
    if (tmpV.z > 1) return null;
    return { x: (tmpV.x * 0.5 + 0.5) * this.overlay.width / this.dpr, y: (-tmpV.y * 0.5 + 0.5) * this.overlay.height / this.dpr, s: this.game.camera.zoom };
  }
  /** A ring that takes in character `a` on screen: centred between the feet and the head (null when not drawn). */
  agentRing(a) {
    const cv = this.chars.get(a), f = this.project(a.x, a.y, 0);
    const h = cv && f ? this.projectV(cv.headTop(tmpHead)) : null;
    if (!h) return null;
    const half = (f.y - h.y) / 2;   // headTop sits a little above the head (room for bubbles), so the ring is a bit tighter
    return { x: (f.x + h.x) / 2, y: f.y - half * 0.85, r: Math.max(24, half * 0.85 + 10) };
  }
  projectV(v) {
    tmpV.copy(v).project(this.cam);
    if (tmpV.z > 1) return null;
    return { x: (tmpV.x * 0.5 + 0.5) * this.overlay.width / this.dpr, y: (-tmpV.y * 0.5 + 0.5) * this.overlay.height / this.dpr, s: this.game.camera.zoom };
  }

  /**
   * A floor plan under construction (state.expansion): the new strip of ground turns to bare earth behind a low
   * striped fence, with cones and a stack of boards; the countdown sign is drawn in drawOverlay. Rebuilt only
   * when what is being built changes.
   */
  syncConstruction() {
    const g = this.game, x = g.state.expansion;
    const key = x && x.size > g.world.size ? g.world.size + '>' + x.size : '';
    if (key === this.siteKey) return;
    this.siteKey = key;
    this.shadowDirty = true;
    if (this.site) { this.scene.remove(this.site); this.site.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.site = null; }
    if (!key) return;
    const W0 = g.world.size * TILE, W1 = x.size * TILE, grp = new THREE.Group();
    if (!this.stripeTex) {   // diagonal ink-and-yellow tape
      const c = document.createElement('canvas'); c.width = 64; c.height = 16;
      const cx = c.getContext('2d'); cx.fillStyle = '#ffc531'; cx.fillRect(0, 0, 64, 16); cx.fillStyle = '#17171a';
      for (let i = -16; i < 64; i += 16) { cx.beginPath(); cx.moveTo(i, 16); cx.lineTo(i + 8, 16); cx.lineTo(i + 16, 0); cx.lineTo(i + 8, 0); cx.fill(); }
      this.stripeTex = new THREE.CanvasTexture(c); this.stripeTex.wrapS = THREE.RepeatWrapping; this.stripeTex.colorSpace = THREE.SRGBColorSpace;
    }
    const earth = new THREE.MeshLambertMaterial({ color: 0xcdb48e }), post = new THREE.MeshLambertMaterial({ color: 0xf4f4f0 });
    const coneM = new THREE.MeshLambertMaterial({ color: 0xff8a3d }), wood = new THREE.MeshLambertMaterial({ color: 0xc69a63 });
    const patch = (x0, z0, x1, z1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), earth); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.015, (z0 + z1) / 2); m.receiveShadow = true; grp.add(m); };
    patch(W0, 0, W1, W1); patch(0, W0, W0, W1);
    const fence = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
      const tex = this.stripeTex.clone(); tex.repeat.set(len / 1.2, 1); tex.needsUpdate = true;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.22, 0.06), new THREE.MeshLambertMaterial({ map: tex }));
      rail.position.set((x0 + x1) / 2, 0.62, (z0 + z1) / 2); rail.rotation.y = -ang; rail.castShadow = true; grp.add(rail);
      for (let i = 0, n = Math.max(1, Math.round(len / 2.4)); i <= n; i++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), post);
        p.position.set(x0 + ((x1 - x0) * i) / n, 0.4, z0 + ((z1 - z0) * i) / n); p.castShadow = true; grp.add(p);
      }
    };
    const e = W1 + 0.35;
    fence(e, -0.35, e, e); fence(-0.35, e, e, e);
    for (const [cx, cz] of [[W0 + 0.9, 0.9], [W0 + 0.9, W1 - 0.9], [0.9, W0 + 0.9], [(W0 + W1) / 2, (W0 + W1) / 2]]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 12), coneM); cone.position.set(cx, 0.3, cz); cone.castShadow = true; grp.add(cone);
    }
    for (let i = 0; i < 4; i++) {   // a stack of boards in the far corner
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.3), wood);
      b.position.set(W1 - 1.4, 0.06 + i * 0.13, W1 - 1.1 + (i % 2) * 0.32); b.rotation.y = 0.15 * (i - 1.5); b.castShadow = true; grp.add(b);
    }
    this.scene.add(grp); this.site = grp;
  }

  drawOverlay() {
    const { ctx, game } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const z = game.camera.zoom;
    // the countdown sign over a floor plan under construction
    const ex = game.state.expansion;
    if (ex && ex.size > game.world.size && !game.visit) {
      const mid = (game.world.size + ex.size) / 2, q = this.project(mid, mid, 2.4);
      if (q) this.siteSign(q.x, q.y, `${ex.size}×${ex.size}`, fmtLeft(Math.max(0, ex.end - game.now())), z);
    }
    // stoves & broken facilities
    for (const f of game.world.furniture) {
      const def = models.def(furnitureById[f.type].asset) || {};
      const top = (def.surfaceHeight || 1.2) + 1.1;
      const q = this.project(f.x + f.fp[0] / 2, f.y + f.fp[1] / 2, top);
      if (!q) continue;
      if (f.cooking && f.cookTotal > 0 && !f.ready) this.bar(q.x, q.y, 56 * z, clamp(f.cookT / f.cookTotal, 0, 1), OS.denim, 8 * z);
      if (f.ready || (f.slots && f.slots.some((s) => s && s.ticket))) this.bubble(q.x, q.y, 'emote_sparkle', 0.7 * z);
      if (f.broken) this.bubble(q.x, q.y - 4, 'emote_broken', 0.8 * z);
    }
    // characters
    const head = new THREE.Vector3();
    for (const a of game.agents) {
      if (!a.visible) continue;
      const cv = this.chars.get(a);
      if (!cv) continue;
      const q = this.projectV(cv.headTop(head));
      if (!q) continue;
      let y = q.y;
      if (a.kind === 'staff' && a.x >= 0) y -= this.nameTag(q.x, y, a.name, z);
      if (a.showPatience && a.patience != null) {
        const v = clamp(a.patience, 0, 1);
        this.bar(q.x, y - 2, 40 * z, v, game.timeStopT > 0 ? OS.ice : v > 0.5 ? OS.denim : v > 0.25 ? OS.denim2 : OS.coral, 6 * z);
        y -= 12 * z;
      }
      if (a.kind === 'staff' && a.energy != null && (a.energy < 25 || game.selected === a)) {
        this.bar(q.x, y - 2, 40 * z, a.energy / 100, a.energy < 25 ? OS.coral : OS.denim2, 6 * z);
        y -= 12 * z;
      }
      const tr = a.trouble && !a.trouble.over ? a.trouble : null;
      if (tr) {   // a troublemaker: a red tag, until someone trained is on it
        const text = tr.by ? t('{name} is on it!', { name: tr.by.name }) : tr.kind === 'rude' ? t('Rude guest!') : t('Not paying!');
        this.hint(q.x, y - 4 * z, tr.kind === 'rude' ? 'emote_angry' : 'icon_coin', text, z, !tr.by);
      } else if (a.bubble) {
        const age = this.time - a.bubble.t0;
        this.bubble(q.x, y, a.bubble.icon, easeOutBack(age / 0.28) * z, a.bubble.icon2);
      } else if (a.blocker) this.hint(q.x, y - 4 * z, a.blocker.icon, a.blocker.text, z);   // what this staff member is waiting on
      if (game.selected === a) {
        const f = this.project(a.x, a.y, 0);
        if (f) {   // the chosen one: a denim dashed ring on a white one, as the windows' selection
          ctx.save(); ctx.beginPath(); ctx.ellipse(Math.round(f.x), Math.round(f.y), 26 * z, 12 * z, 0, 0, Math.PI * 2);
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
          ctx.strokeStyle = OS.denim; ctx.lineWidth = 2; ctx.lineCap = 'butt'; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.restore();
        }
      }
      if (game.debug.labels) {
        const f = this.project(a.x, a.y, 0);
        if (f) {
          ctx.save(); ctx.font = pixFont(12); ctx.textAlign = 'center';
          const txt = `${a.name}: ${a.stateLabel()}`, tw = ctx.measureText(txt).width;
          ctx.fillStyle = 'rgba(40,30,25,0.75)'; ctx.fillRect(f.x - tw / 2 - 4, f.y + 8, tw + 8, 17);
          ctx.fillStyle = '#fff'; ctx.fillText(txt, f.x, f.y + 21); ctx.restore();
        }
      }
    }
    this.abilityFx.drawOverlay(ctx, game, this.chars, (v) => this.projectV(v), z);
    game.fx.draw(ctx, (gx, gy, h) => this.project(gx, gy, h));
    if (game.debug.assets) this.drawAssetOverlay();
  }

  /** A tag over a head: an icon and a short "what's missing" line on a Refillit OS plate with a pixel tail, gently
   *  bobbing (`alert`: a coral plate whose shadow blinks). */
  hint(x, y, icon, text, z = 1, alert = false) {
    const ctx = this.ctx;
    const k = clamp(z, 0.85, 1.3), bob = Math.round(Math.sin(this.time * 3) * 1.5);
    const [fill, ink] = alert ? [OS.coral, '#ffffff'] : [OS.field, OS.ink];
    ctx.save();
    ctx.font = pixFont(12 * k); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const ic = Math.round(18 * k), pad = 6, ph = ic + 6, tw = Math.ceil(ctx.measureText(text).width), w = pad + ic + 4 + tw + pad;
    const x0 = Math.round(x - w / 2), y0 = Math.round(y - ph - 10 + bob);
    plate(ctx, x0, y0, w, ph, { fill, dropColor: alert && Math.sin(this.time * 9) > 0 ? OS.ink : OS.drop });
    tail(ctx, x, y0 + ph, 3, fill);
    assets.drawIcon(ctx, icon, x0 + pad + ic / 2, y0 + ph / 2, ic);
    ctx.fillStyle = ink; ctx.fillText(text, x0 + pad + ic + 4, y0 + Math.round(ph / 2) + 1);
    ctx.restore();
  }

  /** A progress bar as the windows draw theirs: an ink-outlined white track filled flat, cut off by an ink edge. */
  bar(x, y, w, v, color, h = 8) {
    const ctx = this.ctx;
    w = Math.round(w); h = Math.max(4, Math.round(h));
    const x0 = Math.round(x - w / 2), fw = Math.round(w * clamp(v, 0, 1));
    ctx.save();
    plate(ctx, x0, y, w, h, { drop: 2 });
    if (fw > 0) {
      ctx.fillStyle = color; ctx.fillRect(x0, Math.round(y), fw, h);
      if (fw < w) { ctx.fillStyle = OS.ink; ctx.fillRect(x0 + fw, Math.round(y), 2, h); }
    }
    ctx.restore();
  }

  /** The construction sign: a denim plate with the new size and the time left. */
  siteSign(x, y, size, left, z = 1) {
    const ctx = this.ctx, k = clamp(z, 0.85, 1.3);
    ctx.save();
    ctx.font = pixFont(12 * k); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = `${size} · ${left}`, tw = Math.ceil(ctx.measureText(text).width), ph = Math.round(20 * k), w = tw + 20;
    plate(ctx, x - w / 2, y - ph / 2, w, ph, { fill: OS.denim, drop: 4 });
    ctx.fillStyle = '#ffffff'; ctx.fillText(text, Math.round(x), Math.round(y) + 1);
    ctx.restore();
  }

  /** A staff member's name on a small white plate; returns the height it takes. */
  nameTag(x, y, name, z = 1) {
    const ctx = this.ctx;
    const k = clamp(z, 0.8, 1.3);
    ctx.save();
    ctx.font = pixFont(12 * k); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = Math.ceil(ctx.measureText(name).width), ph = Math.round(14 * k), w = tw + 10;
    plate(ctx, x - w / 2, y - ph / 2, w, ph, { drop: 2 });
    ctx.fillStyle = OS.ink; ctx.fillText(name, Math.round(x), Math.round(y) + 1);
    ctx.restore();
    return ph + 6;
  }

  /** A speech bubble over a head: a white plate with a pixel tail ending at (x, y), one or two icons inside. Drawn at
   *  `s` by sizing (not scaling), so its edges stay on whole pixels. */
  bubble(x, y, icon, s, icon2) {
    if (s <= 0.05) return;
    const ctx = this.ctx;
    const bob = Math.round(Math.sin(this.time * 3) * 1.5);
    const w = Math.round((icon2 ? 54 : 42) * s), hh = Math.round(36 * s), n = Math.max(1, Math.round(3 * s));
    const x0 = Math.round(x - w / 2), y0 = Math.round(y + bob - n * 2 - 2 - hh), cy = y0 + hh / 2;
    ctx.save();
    plate(ctx, x0, y0, w, hh, { drop: 3 });
    tail(ctx, x, y0 + hh, n, OS.field);
    if (icon2) { assets.drawIcon(ctx, icon, x - 10 * s, cy, 26 * s); assets.drawIcon(ctx, icon2, x + 13 * s, cy + 3 * s, 18 * s); }
    else assets.drawIcon(ctx, icon, x, cy, (icon.startsWith('dish') || icon.startsWith('drink') ? 32 : 26) * s);
    ctx.restore();
  }

  drawAssetOverlay() {
    const { ctx, game } = this;
    ctx.save();
    ctx.font = pixFont(12); ctx.textAlign = 'center';
    const tag = (q, text) => {
      if (!q) return;
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(220,60,90,0.85)'; rr(ctx, q.x - tw / 2 - 5, q.y - 11, tw + 10, 16, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(text, q.x, q.y + 1);
    };
    for (const f of game.world.furniture) {
      const id = furnitureById[f.type].asset;
      if (models.isPlaceholder(id)) tag(this.project(f.x + f.fp[0] / 2, f.y + f.fp[1] / 2, 1.5), 'PH ' + id);
    }
    const fl = game.world.floorOf(0, 0).asset;
    if (assets.isPlaceholder(fl)) tag(this.project(1, 1, 0), 'PH ' + fl);
    const wp = game.world.wall().asset;
    if (assets.isPlaceholder(wp)) tag(this.project(0, 2, 2.5), 'PH ' + wp);
    if (assets.isPlaceholder('tex_grass')) tag(this.project(-1, -1, 0), 'PH tex_grass');
    ctx.restore();
  }

  /** Pose the three.js camera from the game camera (every frame, and mid-gesture so picking sees the move). */
  syncCamera() {
    const c = this.game.camera, p = c.position();
    this.cam.position.set(p.x, p.y, p.z);
    this.cam.lookAt(c.tx, 0.8, c.tz);
    this.cam.fov = c.fov; this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();   // picking reads this; three.js only refreshes it when drawing
  }

  // ------------------------------------------------------------------ picking
  groundAt(vx, vy) {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2((vx / r.width) * 2 - 1, -(vy / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.cam);
    const ray = this.raycaster.ray;
    if (Math.abs(ray.direction.y) < 1e-6) return null;
    const t = -ray.origin.y / ray.direction.y;
    if (t < 0) return null;
    return { x: ray.origin.x + ray.direction.x * t, z: ray.origin.z + ray.direction.z * t };
  }
  pickTile(vx, vy) {
    const p = this.groundAt(vx, vy);
    if (!p) return { x: -99, y: -99 };
    return { x: Math.floor(p.x / TILE), y: Math.floor(p.z / TILE) };
  }
  panBetween(ax, ay, bx, by) {
    const a = this.groundAt(ax, ay), b = this.groundAt(bx, by);
    if (!a || !b) return;
    const c = this.game.camera;
    c.tx -= b.x - a.x; c.tz -= b.z - a.z; c.clamp();
  }
  /** Slide the camera so the ground point `g` sits under screen point (vx, vy) again. */
  keepUnder(g, vx, vy) {
    this.syncCamera();
    const b = this.groundAt(vx, vy);
    if (!g || !b) return;
    const c = this.game.camera;
    c.tx -= b.x - g.x; c.tz -= b.z - g.z; c.clamp();
    this.syncCamera();
  }
  pickAgent(vx, vy) {
    let best = null, bd = 1e9;
    const head = new THREE.Vector3();
    for (const a of this.game.agents) {
      if (!a.visible || a.x < 0) continue;
      const cv = this.chars.get(a);
      if (!cv) continue;
      const f = this.project(a.x, a.y, 0), h = this.projectV(cv.headTop(head));
      if (!f || !h) continue;
      const w = 22 * this.game.camera.zoom;
      if (vx > f.x - w && vx < f.x + w && vy > h.y && vy < f.y + 6) {
        const d = this.cam.position.distanceTo(cv.root.position);
        if (d < bd) { bd = d; best = a; }
      }
    }
    return best;
  }
}

export function roundRect(ctx, x, y, w, h, r) { rr(ctx, x, y, w, h, r); }
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
