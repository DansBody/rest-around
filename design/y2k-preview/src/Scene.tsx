// The café in 3D with the game's own models, recoloured to the Y2K palette. Room layout follows the game:
// 1 tile = 2 world units, 8×8 tiles from (0,0) to (16,16), door in the x = 0 wall, the street beyond it.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useLoader, useThree} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone as skClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from './style';
import {poseCamera} from './camera';
import {doorTexture, floorTexture, menuPoster, pavingTexture, roadTexture, starPoster} from './paint';

// ---------------------------------------------------------------- materials
const greyCache = new Map<string, THREE.Texture>();
/** Luminance copy of a texture lifted toward white, so a colour multiply reads as a clean recolour (as the game does). */
function greyTex(t: THREE.Texture) {
	const hit = greyCache.get(t.uuid);
	if (hit) return hit;
	const img = t.image as {width: number; height: number};
	const c = document.createElement('canvas');
	c.width = img.width;
	c.height = img.height;
	const g = c.getContext('2d')!;
	g.drawImage(img as CanvasImageSource, 0, 0);
	const d = g.getImageData(0, 0, c.width, c.height);
	const p = d.data;
	for (let i = 0; i < p.length; i += 4) {
		const l = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255;
		p[i] = p[i + 1] = p[i + 2] = Math.round(255 * (0.5 + 0.5 * Math.pow(l, 0.8)));
	}
	g.putImageData(d, 0, 0);
	const out = new THREE.CanvasTexture(c);
	out.flipY = t.flipY;
	out.colorSpace = THREE.SRGBColorSpace;
	out.wrapS = t.wrapS;
	out.wrapT = t.wrapT;
	out.channel = t.channel;
	greyCache.set(t.uuid, out);
	return out;
}

export type Look = {tint?: string; chrome?: boolean};
export function restyle(o: THREE.Object3D, look: Look) {
	o.traverse((m) => {
		const mesh = m as THREE.Mesh;
		if (!mesh.isMesh) return;
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		const fix = (mat: THREE.Material) => {
			const n = (mat as THREE.MeshStandardMaterial).clone();
			if (look.tint) {
				if (n.map) n.map = greyTex(n.map);
				n.color = new THREE.Color(look.tint);
			}
			if (look.chrome) {
				n.metalness = 0.85;
				n.roughness = 0.22;
			} else {
				n.metalness = 0;
				n.roughness = Math.max(n.roughness ?? 0.8, 0.7);
			}
			return n;
		};
		mesh.material = Array.isArray(mesh.material) ? mesh.material.map(fix) : fix(mesh.material);
	});
}

/** Bbox centre on x/z = 0, bottom on y = 0. */
export function normalize(o: THREE.Object3D) {
	const b = new THREE.Box3().setFromObject(o);
	o.position.x -= (b.min.x + b.max.x) / 2;
	o.position.z -= (b.min.z + b.max.z) / 2;
	o.position.y -= b.min.y;
}

export const useModel = (file: string) => useLoader(GLTFLoader, staticFile('models/' + file));

// ---------------------------------------------------------------- props and characters
export const Prop: React.FC<{file: string; at: [number, number]; y?: number; rot?: number; scale?: number} & Look> = ({file, at, y = 0, rot = 0, scale = 1, ...look}) => {
	const gltf = useModel(file);
	const obj = useMemo(() => {
		const o = gltf.scene.clone(true);
		restyle(o, look);
		normalize(o);
		const g = new THREE.Group();
		g.add(o);
		return g;
	}, [gltf]);
	return <primitive object={obj} position={[at[0], y, at[1]]} rotation={[0, rot, 0]} scale={scale} />;
};

export type Pose = {x: number; z: number; rot: number; clip: string; y?: number};
const Char: React.FC<{file: string; pose: (f: number) => Pose; tint?: string; hold?: string; offset?: number}> = ({file, pose, tint, hold, offset = 0}) => {
	const gltf = useModel(file);
	const held = useModel(hold ?? 'cafe/cup_latte.gltf');
	const rig = useMemo(() => {
		const root = skClone(gltf.scene);
		restyle(root, tint ? {tint} : {});
		const mixer = new THREE.AnimationMixer(root);
		const actions: Record<string, THREE.AnimationAction> = {};
		for (const a of gltf.animations) actions[a.name] = mixer.clipAction(a);
		let cup: THREE.Object3D | null = null;
		if (hold) {
			cup = held.scene.clone(true);
			restyle(cup, {});
			cup.scale.setScalar(0.9);
			root.getObjectByName('hand_r')?.add(cup);
		}
		return {root, mixer, actions, cup};
	}, [gltf, held]);
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = pose(frame);
	for (const a of Object.values(rig.actions)) a.stop();
	rig.actions[p.clip]?.play();
	rig.mixer.setTime((frame + offset) / fps);
	if (rig.cup) rig.cup.visible = p.clip === 'Carry';
	return <primitive object={rig.root} position={[p.x, p.y ?? 0, p.z]} rotation={[0, p.rot, 0]} />;
};

// ---------------------------------------------------------------- the room
export const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.85, ...extra});

export const Box: React.FC<{p: [number, number, number]; s: [number, number, number]; m: THREE.Material}> = ({p, s, m}) => (
	<mesh position={p} material={m} castShadow receiveShadow>
		<boxGeometry args={s} />
	</mesh>
);

export const Plane: React.FC<{p: [number, number, number]; s: [number, number]; m: THREE.Material; r?: [number, number, number]}> = ({p, s, m, r = [-Math.PI / 2, 0, 0]}) => (
	<mesh position={p} rotation={r} material={m} receiveShadow>
		<planeGeometry args={s} />
	</mesh>
);

/** A wall from `from` to `to` along one axis, with a navy band low on its inner side and a chrome cap. */
export const Wall: React.FC<{axis: 'x' | 'z'; at: number; from: number; to: number; h: number; inner: 1 | -1; colors?: [string, string]}> = ({axis, at, from, to, h, inner, colors = [C.cream, C.navy]}) => {
	const len = to - from;
	const mid = (from + to) / 2;
	const t = 0.24;
	const m = useMemo(() => ({wall: mat(colors[0]), band: mat(colors[1]), cap: mat(C.silver, {metalness: 0.8, roughness: 0.25})}), [colors[0], colors[1]]);
	const P = (along: number, y: number, off: number): [number, number, number] => (axis === 'x' ? [at + off, y, along] : [along, y, at + off]);
	const S = (l: number, hh: number, th: number): [number, number, number] => (axis === 'x' ? [th, hh, l] : [l, hh, th]);
	const bandH = Math.min(0.9, h * 0.55);
	return (
		<group>
			<Box p={P(mid, h / 2, (-inner * t) / 2)} s={S(len, h, t)} m={m.wall} />
			<Box p={P(mid, bandH / 2, inner * 0.02)} s={S(len, bandH, 0.04)} m={m.band} />
			<Box p={P(mid, h + 0.04, (-inner * t) / 2)} s={S(len + 0.02, 0.08, t + 0.06)} m={m.cap} />
		</group>
	);
};

export const Sparkle: React.FC<{p: [number, number, number]; r?: [number, number, number]; size: number; color: string}> = ({p, r = [0, 0, 0], size, color}) => {
	const geo = useMemo(() => {
		const s = new THREE.Shape();
		const k = 0.16;
		s.moveTo(0, 1);
		s.quadraticCurveTo(k, k, 1, 0);
		s.quadraticCurveTo(k, -k, 0, -1);
		s.quadraticCurveTo(-k, -k, -1, 0);
		s.quadraticCurveTo(-k, k, 0, 1);
		return new THREE.ShapeGeometry(s, 12);
	}, []);
	const m = useMemo(() => mat(color, {side: THREE.DoubleSide}), [color]);
	return <mesh geometry={geo} position={p} rotation={r} scale={size} material={m} />;
};

export const LollipopTree: React.FC<{at: [number, number]; color: string}> = ({at, color}) => {
	const m = useMemo(() => ({top: mat(color, {roughness: 0.45}), stick: mat(C.silver, {metalness: 0.9, roughness: 0.2})}), [color]);
	return (
		<group position={[at[0], 0, at[1]]}>
			<mesh material={m.stick} position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.12, 0.16, 2.2, 12]} /></mesh>
			<mesh material={m.stick} position={[0, 0.08, 0]} castShadow><cylinderGeometry args={[0.55, 0.6, 0.16, 20]} /></mesh>
			<mesh material={m.top} position={[0, 2.9, 0]} castShadow><sphereGeometry args={[1.05, 24, 18]} /></mesh>
			<mesh material={m.top} position={[0.55, 2.25, 0.3]} castShadow><sphereGeometry args={[0.72, 24, 18]} /></mesh>
		</group>
	);
};

export const Lamp: React.FC<{at: [number, number]}> = ({at}) => {
	const chrome = useMemo(() => mat(C.silver, {metalness: 0.95, roughness: 0.18}), []);
	const glow = useMemo(() => mat('#FFFFFF', {emissive: new THREE.Color('#FFF6D8'), emissiveIntensity: 0.9}), []);
	return (
		<group position={[at[0], 0, at[1]]}>
			<mesh material={chrome} position={[0, 2.2, 0]} castShadow><cylinderGeometry args={[0.08, 0.12, 4.4, 12]} /></mesh>
			<mesh material={glow} position={[0, 4.6, 0]} castShadow><sphereGeometry args={[0.38, 20, 16]} /></mesh>
			<mesh material={chrome} position={[0, 0.06, 0]}><cylinderGeometry args={[0.4, 0.45, 0.12, 18]} /></mesh>
		</group>
	);
};

export const Bollard: React.FC<{at: [number, number]}> = ({at}) => {
	const chrome = useMemo(() => mat(C.silver, {metalness: 0.95, roughness: 0.2}), []);
	return (
		<group position={[at[0], 0, at[1]]}>
			<mesh material={chrome} position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.16, 0.18, 1, 14]} /></mesh>
			<mesh material={chrome} position={[0, 1.02, 0]} castShadow><sphereGeometry args={[0.2, 16, 12]} /></mesh>
		</group>
	);
};

const Room: React.FC = () => {
	const t = useMemo(
		() => ({
			floor: new THREE.MeshStandardMaterial({map: floorTexture(8), roughness: 0.75}),
			lime: new THREE.MeshStandardMaterial({map: floorTexture(4, true), roughness: 0.75}),
			paving: new THREE.MeshStandardMaterial({map: pavingTexture([11, 11]), roughness: 0.9}),
			road: new THREE.MeshStandardMaterial({map: roadTexture(8), roughness: 0.9}),
			navy: mat(C.navy),
			cream: mat(C.cream),
			door: new THREE.MeshStandardMaterial({map: doorTexture(), roughness: 0.6}),
			menu: new THREE.MeshStandardMaterial({map: menuPoster(), roughness: 0.8}),
			star: new THREE.MeshStandardMaterial({map: starPoster(), roughness: 0.8}),
		}),
		[],
	);
	return (
		<group>
			{/* the block the café stands on: paving on top, navy sides, the road beyond the door */}
			<Box p={[8, -0.4, 8]} s={[22, 0.8, 22]} m={t.navy} />
			<Plane p={[8, 0.002, 8]} s={[22, 22]} m={t.paving} />
			<Plane p={[-7, -0.55, 8]} s={[8, 34]} m={t.road} />
			{/* floor */}
			<Plane p={[8, 0.01, 8]} s={[16, 16]} m={t.floor} />
			<Plane p={[12, 0.015, 3]} s={[8, 6]} m={t.lime} />
			{/* back walls with the door gap, low front walls */}
			<Wall axis="x" at={0} from={0} to={6} h={3} inner={1} />
			<Wall axis="x" at={0} from={8} to={16} h={3} inner={1} />
			<Box p={[-0.12, 2.75, 7]} s={[0.24, 0.5, 2]} m={t.cream} />
			<Plane p={[0.02, 1.25, 7]} s={[2, 2.5]} m={t.door} r={[0, Math.PI / 2, 0]} />
			<Wall axis="z" at={0} from={-0.24} to={16} h={3} inner={1} />
			<Wall axis="x" at={16.24} from={0} to={16.24} h={0.7} inner={-1} />
			<Wall axis="z" at={16.24} from={0} to={16.48} h={0.7} inner={-1} />
			{/* posters and sparkles on the walls */}
			<Plane p={[5.4, 1.95, 0.03]} s={[2.8, 2.1]} m={t.menu} r={[0, 0, 0]} />
			<Plane p={[0.03, 1.85, 11.8]} s={[1.4, 1.96]} m={t.star} r={[0, Math.PI / 2, 0]} />
			<Sparkle p={[2.4, 2.35, 0.04]} size={0.32} color={C.klein} />
			<Sparkle p={[8.4, 2.5, 0.04]} size={0.22} color={C.klein} />
			<Sparkle p={[0.04, 2.4, 4.2]} r={[0, Math.PI / 2, 0]} size={0.3} color={C.klein} />
			<Sparkle p={[0.04, 2.2, 14.6]} r={[0, Math.PI / 2, 0]} size={0.22} color={C.pink} />
			{/* street */}
			<Lamp at={[-2, 3]} />
			<Bollard at={[-2, 5.6]} />
			<Bollard at={[-2, 8.4]} />
			<LollipopTree at={[-1.6, 14]} color={C.navy} />
			<LollipopTree at={[17.6, -1.6]} color={C.klein} />
		</group>
	);
};

const Furniture: React.FC = () => (
	<group>
		{/* bar: counters along the back wall, the chrome machine, the pastry case */}
		<Prop file="cafe/counter_plain.gltf" at={[9, 2.6]} tint={C.navy} />
		<Prop file="cafe/counter_plain.gltf" at={[11, 2.6]} tint={C.navy} />
		<Prop file="cafe/counter_plain.gltf" at={[13, 2.6]} tint={C.navy} />
		<Prop file="cafe/espresso_machine_silver.gltf" at={[13, 2.6]} y={1.44} chrome scale={0.95} />
		<Prop file="cafe/pastry_case.gltf" at={[15, 2.4]} rot={-Math.PI / 2} tint={C.cream} />
		<Prop file="cafe/bookshelf.gltf" at={[3, 1]} tint={C.cream} />
		<Prop file="cafe/monstera.gltf" at={[1.2, 1.4]} />
		<Prop file="cafe/hanging_plant.gltf" at={[7.6, 0.5]} y={1.6} />
		{/* lounge */}
		<Prop file="cafe/sofa.gltf" at={[1.1, 12.8]} rot={Math.PI / 2} tint={C.klein} />
		<Prop file="cafe/floor_lamp.gltf" at={[1.1, 15]} tint={C.lime} />
		<Prop file="cafe/welcome_sign.gltf" at={[2.2, 9]} rot={Math.PI / 2} tint={C.navy} />
		{/* two tables for two */}
		<Prop file="restaurant/table_round_A_small.gltf" at={[7, 9]} tint={C.silver} chrome />
		<Prop file="restaurant/chair_A.gltf" at={[5.2, 9]} rot={Math.PI / 2} tint={C.lime} />
		<Prop file="restaurant/chair_A.gltf" at={[8.8, 9]} rot={-Math.PI / 2} tint={C.lime} />
		<Prop file="restaurant/table_round_A_small.gltf" at={[11, 12.4]} tint={C.silver} chrome />
		<Prop file="restaurant/chair_A.gltf" at={[11, 10.6]} rot={0} tint={C.klein} />
		<Prop file="restaurant/chair_A.gltf" at={[11, 14.2]} rot={Math.PI} tint={C.klein} />
		<Prop file="cafe/cup_latte.gltf" at={[7.2, 9.1]} y={1.0} />
		<Prop file="cafe/monstera.gltf" at={[14.8, 14.8]} />
		{/* flower boxes on the paving outside the low walls */}
		<Prop file="cafe/flower_box.gltf" at={[17.3, 4]} rot={Math.PI / 2} />
		<Prop file="cafe/flower_box.gltf" at={[17.3, 10]} rot={Math.PI / 2} />
		<Prop file="cafe/flower_box.gltf" at={[5, 17.3]} />
		<Prop file="cafe/flower_box.gltf" at={[11, 17.3]} />
	</group>
);

// ---------------------------------------------------------------- who does what
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const face = (dx: number, dz: number) => Math.atan2(dx, dz);
type Way = {f: number; x: number; z: number; clip: string};
/** Walk between keyframes; between two equal points the earlier key's clip plays. */
export const path =
	(keys: Way[]) =>
	(frame: number): Pose => {
		if (frame <= keys[0].f) return {x: keys[0].x, z: keys[0].z, rot: 0, clip: keys[0].clip};
		for (let i = 1; i < keys.length; i++) {
			const a = keys[i - 1];
			const b = keys[i];
			if (frame <= b.f) {
				const t = (frame - a.f) / (b.f - a.f);
				const moving = a.x !== b.x || a.z !== b.z;
				return {x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), rot: moving ? face(b.x - a.x, b.z - a.z) : face(0, 1), clip: moving ? b.clip : a.clip};
			}
		}
		const l = keys[keys.length - 1];
		return {x: l.x, z: l.z, rot: face(0, 1), clip: l.clip};
	};

export const puppy = path([
	{f: 0, x: 11, z: 5, clip: 'Wait'},
	{f: 70, x: 11, z: 5, clip: 'Wait'},
	{f: 110, x: 8.6, z: 10.6, clip: 'Carry'},
	{f: 132, x: 8.6, z: 10.6, clip: 'Talk'},
	{f: 170, x: 11.6, z: 5.6, clip: 'Walk'},
	{f: 400, x: 11.6, z: 5.6, clip: 'Idle'},
]);
export const newGuest = path([
	{f: 0, x: -6, z: 7, clip: 'Walk'},
	{f: 40, x: -6, z: 7, clip: 'Walk'},
	{f: 62, x: -1.5, z: 7, clip: 'Walk'},
	{f: 84, x: 2.5, z: 7, clip: 'Walk'},
	{f: 104, x: 4, z: 9, clip: 'Walk'},
	{f: 400, x: 4, z: 9, clip: 'Wait'},
]);

const Cast: React.FC = () => (
	<group>
		<Char file="characters/Bbaekko.gltf" pose={(f) => ({x: 11, z: 1.05, rot: 0, clip: f % 120 < 70 ? 'Work' : 'Idle'})} />
		<Char file="characters/MochaLatte.gltf" pose={puppy} hold="cafe/cup_latte.gltf" />
		<Char file="characters/GuestB.gltf" tint={C.lilac} offset={17} pose={() => ({x: 11, z: 10.8, rot: 0, clip: 'Eat'})} />
		<Char
			file="characters/GuestB.gltf"
			tint="#BFE3FF"
			offset={40}
			pose={(f) => {
				const p = newGuest(f);
				return f >= 104 ? {...p, x: 5.35, z: 9, rot: Math.PI / 2, clip: 'Sit'} : p;
			}}
		/>
	</group>
);

// ---------------------------------------------------------------- stage
export const CafeScene: React.FC = () => {
	const {camera, gl, scene} = useThree();
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	useMemo(() => {
		gl.toneMapping = THREE.NeutralToneMapping;
		gl.toneMappingExposure = 1.0;
		gl.shadowMap.enabled = true;
		gl.shadowMap.type = THREE.PCFSoftShadowMap;
		const pm = new THREE.PMREMGenerator(gl);
		scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
		scene.environmentIntensity = 0.55;
	}, [gl, scene]);
	poseCamera(camera as THREE.PerspectiveCamera, frame);
	// the block drops onto the paper at the start
	const drop = spring({frame: frame - 2, fps, config: {damping: 13, stiffness: 120, mass: 0.9}});
	const sun = useMemo(() => {
		const l = new THREE.DirectionalLight('#FFF4E2', 2.3);
		l.position.set(-10, 30, 18);
		l.target.position.set(8, 0, 8);
		l.castShadow = true;
		l.shadow.mapSize.set(2048, 2048);
		const s = l.shadow.camera as THREE.OrthographicCamera;
		s.left = -22;
		s.right = 22;
		s.top = 22;
		s.bottom = -22;
		s.near = 1;
		s.far = 80;
		l.shadow.bias = -0.0004;
		l.shadow.normalBias = 0.03;
		return l;
	}, []);
	return (
		<>
			<hemisphereLight args={['#FFF8EC', '#9C98B8', 1.25]} />
			<primitive object={sun} />
			<primitive object={sun.target} />
			<group position={[0, (1 - drop) * 26, 0]}>
				<Room />
				<Furniture />
				<Cast />
			</group>
		</>
	);
};

/** One character alone, framed by its own camera: staff portraits and level-up stickers. */
export const Figure: React.FC<{file: string; clip: string; offset?: number; eye: [number, number, number]; look: [number, number, number]; fov?: number; rot?: number}> = ({file, clip, offset = 0, eye, look, fov = 26, rot = 0.35}) => {
	const {camera, gl} = useThree();
	useMemo(() => {
		gl.toneMapping = THREE.NeutralToneMapping;
	}, [gl]);
	const cam = camera as THREE.PerspectiveCamera;
	cam.fov = fov;
	cam.position.set(...eye);
	cam.lookAt(...look);
	cam.updateProjectionMatrix();
	return (
		<>
			<hemisphereLight args={['#FFF8EC', '#9C98B8', 1.5]} />
			<directionalLight position={[-3, 6, 5]} intensity={2.2} />
			<Char file={file} offset={offset} pose={() => ({x: 0, z: 0, rot, clip})} />
		</>
	);
};
