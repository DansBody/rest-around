// The street around the café, being "recovered" by Refillit OS one lot at a time. Each shop has a state that
// runs continuously from 0 to 2:
//   0  not loaded: a static denim halftone print of the building (paper with dots, bigger dots in the shade)
//   1  loading:    flat paper line-art (the outline pass inks the edges), now and then a glitch slice
//   2  open:       the building in full colour, like the café
// Shops that are not fully open also register in GLITCH, so the outline pass can slice them (and only them).
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useCurrentFrame} from 'remotion';

const PAPER = new THREE.Color('#F4EFE6');
const DENIM = new THREE.Color('#3F5DAA');

/** Meshes the outline pass may glitch, each with its current glitch strength (0..1). */
export const GLITCH = new Map<THREE.Mesh, {level: number}>();

function stateMaterial(color: string, u: {uState: {value: number}}) {
	const m = new THREE.MeshStandardMaterial({color, roughness: 0.85});
	m.onBeforeCompile = (sh) => {
		sh.uniforms.uState = u.uState;
		sh.uniforms.uPaper = {value: PAPER};
		sh.uniforms.uDenim = {value: DENIM};
		sh.fragmentShader = sh.fragmentShader
			.replace('void main() {', 'uniform float uState; uniform vec3 uPaper; uniform vec3 uDenim;\nvoid main() {')
			.replace(
				'#include <opaque_fragment>',
				`#include <opaque_fragment>
				float lum = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11));
				vec2 cell = mod(gl_FragCoord.xy, 5.0) - 2.5;
				float r = clamp(1.6 - lum * 1.3, 0.55, 1.5);
				vec3 halftone = mix(uPaper, uDenim, step(length(cell), r));
				vec3 lineart = uPaper * (0.9 + 0.1 * clamp(lum * 1.4, 0.0, 1.0));
				vec3 col = uState < 1.0 ? mix(halftone, lineart, uState) : mix(lineart, gl_FragColor.rgb, uState - 1.0);
				gl_FragColor.rgb = col;`,
			);
	};
	m.customProgramCacheKey = () => 'lotstate';
	return m;
}

type ShopLook = {body: string; trim: string; awning: string; sign: string; window: string};
export const SHOPS: Record<string, ShopLook> = {
	bakery: {body: '#F7E7C4', trim: '#7A4E2D', awning: '#C99566', sign: '#7A4E2D', window: '#FFE9B8'},
	flowers: {body: '#CFEFE0', trim: '#2E6B55', awning: '#FF9EB5', sign: '#2E6B55', window: '#FFF6D8'},
	books: {body: '#E6E1F4', trim: '#3F5DAA', awning: '#3F5DAA', sign: '#3F5DAA', window: '#FFF2C9'},
	records: {body: '#E3D7F7', trim: '#5B3F8C', awning: '#C9B8F5', sign: '#5B3F8C', window: '#FFEFD0'},
	laundry: {body: '#DDEEFB', trim: '#2C5E8C', awning: '#9FD3FF', sign: '#2C5E8C', window: '#FFFFFF'},
};

/**
 * A two-storey shopfront facing local +z (rotate to face elsewhere): body, roof cap, awning, door, shop windows,
 * upper windows and a sign. `state(frame)` and `glitch(frame)` drive the lot's look.
 */
export const Shop: React.FC<{look: ShopLook; at: [number, number]; rot?: number; w?: number; d?: number; h?: number; state: (f: number) => number; glitch?: (f: number) => number}> = ({
	look,
	at,
	rot = 0,
	w = 7,
	d = 6,
	h = 6,
	state,
	glitch = () => 0,
}) => {
	const frame = useCurrentFrame();
	const kit = useMemo(() => {
		const u = {uState: {value: 0}};
		const g = new THREE.Group();
		const meshes: THREE.Mesh[] = [];
		const add = (geo: THREE.BufferGeometry, color: string, p: [number, number, number], r: [number, number, number] = [0, 0, 0]) => {
			const m = new THREE.Mesh(geo, stateMaterial(color, u));
			m.position.set(...p);
			m.rotation.set(...r);
			m.castShadow = true;
			m.receiveShadow = true;
			g.add(m);
			meshes.push(m);
		};
		const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
		add(box(w, h, d), look.body, [0, h / 2, 0]);
		add(box(w + 0.4, 0.5, d + 0.4), look.trim, [0, h + 0.25, 0]);
		add(box(w * 0.86, 0.16, 1.6), look.awning, [0, 2.95, d / 2 + 0.7], [0.32, 0, 0]);
		add(box(1.3, 2.3, 0.12), look.trim, [-w * 0.28, 1.15, d / 2 + 0.06]);
		add(box(w * 0.42, 1.5, 0.1), look.window, [w * 0.16, 1.45, d / 2 + 0.05]);
		add(box(w * 0.6, 0.8, 0.16), look.sign, [0, 3.75, d / 2 + 0.08]);
		for (const x of [-w * 0.25, w * 0.25]) add(box(1.4, 1.3, 0.1), look.window, [x, 4.9, d / 2 + 0.05]);
		return {g, u, meshes};
	}, [look, w, d, h]);
	kit.u.uState.value = state(frame);
	const gl = kit.u.uState.value < 2 ? glitch(frame) : 0;
	// only lots still being recovered go into the glitch mask (layer 1)
	for (const m of kit.meshes) {
		if (kit.u.uState.value < 1.999) {
			GLITCH.set(m, {level: gl});
			m.layers.enable(1);
		} else {
			GLITCH.delete(m);
			m.layers.disable(1);
		}
	}
	return <primitive object={kit.g} position={[at[0], 0, at[1]]} rotation={[0, rot, 0]} />;
};

/** A lot of ground for a neighbour: paving on a block with coffee-brown sides, like the café's. */
const Lot: React.FC<{center: [number, number]; size: [number, number]}> = ({center, size}) => {
	const m = useMemo(() => ({side: new THREE.MeshStandardMaterial({color: '#7A4E2D', roughness: 0.9}), top: new THREE.MeshStandardMaterial({color: '#EFE3CC', roughness: 0.95})}), []);
	return (
		<group position={[center[0], 0, center[1]]}>
			<mesh material={m.side} position={[0, -0.4, 0]}>
				<boxGeometry args={[size[0], 0.8, size[1]]} />
			</mesh>
			<mesh material={m.top} position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
				<planeGeometry args={size} />
			</mesh>
		</group>
	);
};

const hold = (v: number) => () => v;
/** Occasional flicker for a lot that is loading: a few frames of slices every ~2.5 s. */
const flicker = (seed: number) => (f: number) => ((f + seed * 23) % 75 < 4 ? 0.55 : 0);

/**
 * The neighbourhood: a back row behind the café (bakery open, flower shop loading, bookshop not loaded) and a row
 * across the road (record shop and laundromat not loaded). `unlockAt`: the frame the flower shop starts to be
 * recovered (heavy glitch, line-art to colour, slices snap shut); omit to keep it loading.
 */
export const Neighbors: React.FC<{unlockAt?: number}> = ({unlockAt}) => {
	const flowerState = (f: number) => {
		if (unlockAt === undefined || f < unlockAt + 14) return 1;
		return 1 + Math.min(1, (f - unlockAt - 14) / 22);
	};
	const flowerGlitch = (f: number) => {
		if (unlockAt === undefined || f < unlockAt) return flicker(1)(f);
		const t = f - unlockAt;
		if (t < 12) return 0.25 + t * 0.05;           // building up
		if (t < 40) return 0.9;                         // tearing while the colour comes in
		return 0;                                       // snaps shut
	};
	return (
		<group>
			<Lot center={[10, -9.5]} size={[28, 11]} />
			<Lot center={[7, -22]} size={[30, 11]} />
			<Lot center={[-17, -2]} size={[11, 30]} />
			{/* the row right behind the café: open, loading, not loaded */}
			<Shop look={SHOPS.bakery} at={[1.5, -10]} state={hold(2)} />
			<Shop look={SHOPS.flowers} at={[10, -10]} state={flowerState} glitch={flowerGlitch} />
			<Shop look={SHOPS.books} at={[18.5, -10]} state={hold(0)} />
			{/* farther away: not loaded yet */}
			<Shop look={SHOPS.records} at={[-1.5, -22.5]} state={hold(0)} h={7} />
			<Shop look={SHOPS.laundry} at={[7, -22.5]} state={hold(0)} h={5} />
			<Shop look={SHOPS.books} at={[14, -22.5]} state={hold(0)} h={8} />
			{/* across the road */}
			<Shop look={SHOPS.laundry} at={[-17.5, 4]} rot={Math.PI / 2} state={hold(0)} />
			<Shop look={SHOPS.records} at={[-17.5, -6]} rot={Math.PI / 2} state={hold(0)} h={7} />
		</group>
	);
};
