// The café canvas, at full resolution or as pixel art: `lowres` renders the 3D at 1/lowres of the screen and
// blows it up with nearest-pixel sampling, so a scene pixel is as big as a sprite pixel of the 64-px grid
// (about 2.4 screen px at the closer default camera). On a phone that is also ~1/6 of the pixels to shade.
// `outline` (on by default in pixel mode) inks a 1-px line round every object, like the sprites' outline: the scene
// goes to a render target first, and a full-screen pass marks a pixel as edge when it is opaque and a neighbour is
// empty or clearly farther away (so the line sits on the nearer object's side).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useFrame, useThree} from '@react-three/fiber';
import {ThreeCanvas} from '@remotion/three';
import {CafeScene} from './Scene';
import {PaperScene, PixelKind} from './PaperScene';
import {FOV, H, W} from './camera';
import {useCurrentFrame} from 'remotion';
import {GLITCH} from './Neighbors';

export const INK = '#1F2A4A';

const OutlinePass: React.FC<{ink: string}> = ({ink}) => {
	const {gl, size} = useThree();
	const kit = useMemo(() => {
		const buf = gl.getDrawingBufferSize(new THREE.Vector2());
		const depth = new THREE.DepthTexture(buf.x, buf.y);
		const rt = new THREE.WebGLRenderTarget(buf.x, buf.y, {type: THREE.HalfFloatType, depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter});
		// glitch mask: lots that are still being recovered (Neighbors.GLITCH), red = how hard they tear right now
		const mask = new THREE.WebGLRenderTarget(buf.x, buf.y, {minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter});
		const mat = new THREE.ShaderMaterial({
			uniforms: {
				tColor: {value: rt.texture},
				tDepth: {value: depth},
				texel: {value: new THREE.Vector2(1 / buf.x, 1 / buf.y)},
				ink: {value: new THREE.Color(ink)},
				near: {value: 1},
				far: {value: 400},
				tMask: {value: mask.texture},
				uSeed: {value: 0},
			},
			vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
			fragmentShader: `
				uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 texel; uniform vec3 ink; uniform float near; uniform float far;
				uniform sampler2D tMask; uniform float uSeed;
				varying vec2 vUv;
				float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
				float hash(float n) { return fract(sin(n * 78.233 + uSeed * 12.9898) * 43758.5453); }
				void main() {
					// glitch: rows in bands of 5 px; a band slides sideways where it crosses a lot being recovered
					vec2 uv = vUv;
					float band = floor(vUv.y / texel.y / 5.0);
					float sh = (hash(band) - 0.5) * 40.0 * texel.x;
					float m = max(texture2D(tMask, vUv).r, texture2D(tMask, vUv + vec2(sh, 0.0)).r);
					bool tear = m > 0.0 && hash(band + 31.0) < m * 0.55;
					if (tear) uv.x += sh;
					vec4 c = texture2D(tColor, uv);
					if (tear) c.r = texture2D(tColor, uv + vec2(2.0 * texel.x, 0.0)).r;
					float d = lin(texture2D(tDepth, uv).x);
					float edge = 0.0;
					if (c.a > 0.5) {
						vec2 o[4];
						o[0] = vec2(texel.x, 0.0); o[1] = vec2(-texel.x, 0.0); o[2] = vec2(0.0, texel.y); o[3] = vec2(0.0, -texel.y);
						for (int i = 0; i < 4; i++) {
							vec4 cn = texture2D(tColor, uv + o[i]);
							float dn = lin(texture2D(tDepth, uv + o[i]).x);
							if (cn.a < 0.5 || dn - d > 0.006 * d + 0.15) edge = 1.0;
						}
					}
					gl_FragColor = vec4(mix(c.rgb, ink, edge), c.a);
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
				}`,
			depthTest: false,
			depthWrite: false,
		});
		const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
		const scene = new THREE.Scene();
		scene.add(quad);
		const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
		const maskMat = new Map<number, THREE.MeshBasicMaterial>();
		return {rt, mask, mat, scene, cam, maskMat};
	}, [gl, size.width, size.height, ink]);
	const frame = useCurrentFrame();
	// priority 1: R3F hands drawing over to this pass
	useFrame(({gl: r, scene, camera}) => {
		const c = camera as THREE.PerspectiveCamera;
		kit.mat.uniforms.near.value = c.near;
		kit.mat.uniforms.far.value = c.far;
		kit.mat.uniforms.uSeed.value = Math.floor(frame / 3);
		// mask pass: only the lots in GLITCH (layer 1), painted with their current tear strength
		r.setRenderTarget(kit.mask);
		r.setClearColor(0x000000, 1);
		r.clear();
		if (GLITCH.size) {
			const saved: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
			for (const [mesh, g] of GLITCH) {
				const k = Math.round(g.level * 20);
				let mm = kit.maskMat.get(k);
				if (!mm) kit.maskMat.set(k, (mm = new THREE.MeshBasicMaterial({color: new THREE.Color(k / 20, 0, 0)})));
				saved.push([mesh, mesh.material]);
				mesh.material = mm;
			}
			const bg = scene.background;
			scene.background = null;
			camera.layers.set(1);
			r.render(scene, camera);
			camera.layers.set(0);
			scene.background = bg;
			for (const [mesh, m] of saved) mesh.material = m;
		}
		r.setRenderTarget(kit.rt);
		r.setClearColor(0x000000, 0);
		r.clear();
		r.render(scene, camera);
		r.setRenderTarget(null);
		r.clear();
		r.render(kit.scene, kit.cam);
	}, 1);
	return null;
};

export const SceneCanvas: React.FC<{paper?: boolean; pixel?: PixelKind; lowres?: number; outline?: boolean; edge?: boolean; street?: boolean; unlockAt?: number}> = ({paper, pixel, lowres = 1, outline = lowres > 1, edge, street, unlockAt}) => {
	const w = Math.round(W / lowres);
	const h = Math.round(H / lowres);
	return (
		<div style={{position: 'absolute', left: 0, top: 0, width: w, height: h, transform: `scale(${W / w}, ${H / h})`, transformOrigin: '0 0', imageRendering: 'pixelated'}}>
			<ThreeCanvas width={w} height={h} dpr={1} shadows gl={{alpha: true, antialias: lowres === 1, preserveDrawingBuffer: true}} camera={{fov: FOV, near: 1, far: 400}}>
				{paper ? <PaperScene pixel={pixel} edge={edge} street={street} unlockAt={unlockAt} /> : <CafeScene />}
				{outline ? <OutlinePass ink={INK} /> : null}
			</ThreeCanvas>
		</div>
	);
};
