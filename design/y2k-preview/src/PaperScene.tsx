// Paper Mario take on the café: a 3D papercraft room, and the characters (and the plants) as paper standees
// with a white die-cut edge that always face the camera and flip over when they turn round.
// In the game the standee frames would be baked into sprite sheets; here each frame is rendered live from the
// game's own 3D model into a small texture, on twos (12 fps), which is what a baked sheet would look like.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useFrame, useLoader, useThree} from '@react-three/fiber';
import {clone as skClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import SPR from './bake_schedule.json';
import {Neighbors} from './Neighbors';
import {C} from './style';
import {poseCamera, yawAt} from './camera';
import {Bollard, Box, Lamp, LollipopTree, Plane, Pose, Prop, Sparkle, Wall, mat, newGuest, normalize, path, restyle, useModel} from './Scene';
import {menuPoster} from './paint';

/** The wider palette: warm neutrals for most of the world, candy pastels for the furniture, loud colours as accents. */
export const P = {
	paper: '#F6EEDF',
	butter: '#F7E7C4',
	caramel: '#C99566',
	coffee: '#7A4E2D',
	espresso: '#4A2E1C',
	lilac: '#C9B8F5',
	sky: '#9FD3FF',
	mint: '#A8E6CF',
	peach: '#FFC9A8',
	lemon: '#FFE07A',
	lime: C.lime,
	pink: C.pink,
	klein: C.klein,
	ink: C.navy,
};

// ---------------------------------------------------------------- textures
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	draw(c.getContext('2d')!);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	if (repeat) {
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.repeat.set(...repeat);
	}
	return t;
}

/** Caramel planks, each a slightly different shade, with a fine coffee line between them. */
const planks = () =>
	canvasTex(
		512,
		512,
		(g) => {
			const shades = ['#C99566', '#D2A273', '#C08B5C', '#CE9C6C'];
			for (let i = 0; i < 8; i++) {
				g.fillStyle = shades[(i * 3) % 4];
				g.fillRect(0, i * 64, 512, 64);
				g.fillStyle = 'rgba(74,46,28,0.55)';
				g.fillRect(0, i * 64, 512, 3);
				const cut = ((i * 197) % 400) + 40;
				g.fillRect(cut, i * 64, 3, 64);
			}
		},
		[4, 4],
	);

const checker = () =>
	canvasTex(
		256,
		256,
		(g) => {
			for (let x = 0; x < 2; x++)
				for (let y = 0; y < 2; y++) {
					g.fillStyle = (x + y) % 2 ? P.butter : P.mint;
					g.fillRect(x * 128, y * 128, 128, 128);
				}
		},
		[4, 3],
	);

const paving = () =>
	canvasTex(
		256,
		256,
		(g) => {
			g.fillStyle = '#EFE3CC';
			g.fillRect(0, 0, 256, 256);
			g.strokeStyle = 'rgba(122,78,45,0.35)';
			g.lineWidth = 4;
			g.strokeRect(2, 2, 252, 124);
			g.strokeRect(-126, 130, 252, 124);
			g.strokeRect(130, 130, 252, 124);
		},
		[11, 22],
	);

const road = () =>
	canvasTex(
		256,
		256,
		(g) => {
			g.fillStyle = '#8E8AA8';
			g.fillRect(0, 0, 256, 256);
			g.fillStyle = P.lemon;
			g.fillRect(118, 20, 20, 120);
		},
		[1, 8],
	);

const doorTex = () =>
	canvasTex(256, 512, (g) => {
		g.fillStyle = P.pink;
		g.fillRect(0, 0, 256, 512);
		g.strokeStyle = P.espresso;
		g.lineWidth = 12;
		g.strokeRect(6, 6, 244, 500);
		g.fillStyle = P.sky;
		g.beginPath();
		g.arc(128, 150, 58, 0, Math.PI * 2);
		g.fill();
		g.strokeStyle = '#FFFFFF';
		g.stroke();
		g.fillStyle = P.lemon;
		g.font = 'bold 60px sans-serif';
		g.fillText('✦', 104, 380);
	});

const posterTex = () =>
	canvasTex(320, 448, (g) => {
		g.fillStyle = P.lilac;
		g.fillRect(0, 0, 320, 448);
		g.fillStyle = P.pink;
		g.beginPath();
		g.arc(160, 170, 110, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = '#FFFFFF';
		g.font = 'italic bold 120px sans-serif';
		g.fillText('☕', 92, 215);
		g.fillStyle = P.espresso;
		g.font = 'italic bold 44px sans-serif';
		g.fillText('REFILL', 40, 350);
		g.fillStyle = P.klein;
		g.fillText('IT!', 40, 400);
	});

const blobTex = () =>
	canvasTex(128, 128, (g) => {
		const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
		r.addColorStop(0, 'rgba(74,46,28,0.45)');
		r.addColorStop(1, 'rgba(74,46,28,0)');
		g.fillStyle = r;
		g.fillRect(0, 0, 128, 128);
	});

// ---------------------------------------------------------------- the standee
const RT_W = 384;
const RT_H = 512;
const SPRITE_FOV = 22;
const SPRITE_EYE = new THREE.Vector3(0, 1.75, 7.6);
const SPRITE_LOOK = new THREE.Vector3(0, 1.05, 0);
const TURN = 0.62; // how far the sprite model is turned to show its 3/4 side

/** The die-cut sticker look on top of a plain texture: a solid white border and a thin grey cut line. */
function stickerMaterial(map: THREE.Texture, border: number) {
	const m = new THREE.MeshBasicMaterial({map, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide});
	m.onBeforeCompile = (sh) => {
		sh.uniforms.uBorder = {value: new THREE.Vector2(border / RT_W, border / RT_H)};
		sh.fragmentShader = sh.fragmentShader
			.replace('void main() {', 'uniform vec2 uBorder;\nvoid main() {')
			.replace(
				'#include <map_fragment>',
				`#ifdef USE_MAP
				vec4 s = texture2D( map, vMapUv );
				float ring = 0.0;
				float cut = 0.0;
				for (int i = 0; i < 24; i++) {
					float an = 6.2831853 * float(i) / 24.0;
					vec2 d = vec2(cos(an), sin(an)) * uBorder;
					ring = max(ring, texture2D(map, vMapUv + d).a);
					ring = max(ring, texture2D(map, vMapUv + d * 0.55).a);
					cut = max(cut, texture2D(map, vMapUv + d * 1.22).a);
				}
				vec3 col = mix(vec3(1.0), s.rgb / max(s.a, 0.001), s.a);
				col = mix(col, vec3(0.70, 0.66, 0.74), clamp(cut - ring, 0.0, 1.0));
				diffuseColor *= vec4(col, max(max(s.a, ring), cut));
				#endif`,
			);
	};
	m.customProgramCacheKey = () => 'sticker';
	return m;
}

type Facing = {front: boolean; right: boolean};
/** Which sprite a heading shows from the camera: front or back, facing screen-right or left. */
function facing(rot: number, frame: number): Facing {
	const yaw = yawAt(frame);
	const fx = Math.sin(rot), fz = Math.cos(rot);
	const toCam = fx * Math.sin(yaw) + fz * Math.cos(yaw);
	const right = fx * Math.cos(yaw) - fz * Math.sin(yaw);
	return {front: toCam > -0.15, right: right >= 0};
}

/**
 * A character or prop as a paper standee. `pose` drives a model rendered into a texture each frame (on twos);
 * the card turns to the camera around y and flips edge-on when the facing changes.
 */
const Standee: React.FC<{file: string; pose: (f: number) => Pose; tint?: string; hold?: string; offset?: number; still?: boolean; scale?: number; border?: number}> = ({
	file,
	pose,
	tint,
	hold,
	offset = 0,
	still,
	scale = 1,
	border = 24,
}) => {
	const gltf = useModel(file);
	const held = useModel(hold ?? 'cafe/cup_latte.gltf');
	const kit = useMemo(() => {
		const scene = new THREE.Scene();
		scene.add(new THREE.HemisphereLight('#FFF8EC', '#B7A9C9', 1.7));
		const key = new THREE.DirectionalLight('#FFF4E2', 2.0);
		key.position.set(-3, 6, 6);
		scene.add(key);
		const root = still ? gltf.scene.clone(true) : skClone(gltf.scene);
		restyle(root, tint ? {tint} : {});
		if (still) normalize(root);
		const holder = new THREE.Group();
		holder.add(root);
		scene.add(holder);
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
		const cam = new THREE.PerspectiveCamera(SPRITE_FOV, RT_W / RT_H, 0.5, 50);
		cam.position.copy(SPRITE_EYE);
		cam.lookAt(SPRITE_LOOK);
		cam.updateMatrixWorld();
		const rt = new THREE.WebGLRenderTarget(RT_W, RT_H, {samples: 4});
		rt.texture.colorSpace = THREE.SRGBColorSpace;
		// the card's size in world units, and where the feet sit on it
		const dist = SPRITE_EYE.distanceTo(SPRITE_LOOK);
		const h = 2 * dist * Math.tan((SPRITE_FOV * Math.PI) / 360) * scale;
		const w = h * (RT_W / RT_H);
		const foot = new THREE.Vector3(0, 0, 0).project(cam).y * 0.5 + 0.5;
		const card = new THREE.Mesh(new THREE.PlaneGeometry(w, h), stickerMaterial(rt.texture, border));
		card.position.y = h * (0.5 - foot);
		card.castShadow = false;
		const blob = new THREE.Mesh(new THREE.CircleGeometry(0.85 * scale, 32), new THREE.MeshBasicMaterial({map: blobTex(), transparent: true, depthWrite: false}));
		blob.rotation.x = -Math.PI / 2;
		blob.scale.y = 0.75;
		blob.position.y = 0.03;
		return {scene, root, holder, mixer, actions, cup, cam, rt, card, blob};
	}, [gltf, held]);

	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const p = pose(frame);
	const f = facing(p.rot, frame);
	// how long ago the facing last changed (the flip takes 6 frames)
	let since = 99;
	for (let k = 1; k <= 8; k++) {
		const q = facing(pose(frame - k).rot, frame - k);
		if (q.front !== f.front || q.right !== f.right) {
			since = k - 1;
			break;
		}
	}
	const flip = since < 6 ? 0.06 + 0.94 * Math.sin(((since + 1) / 6) * (Math.PI / 2)) : 1;

	useFrame(({gl}) => {
		kit.holder.rotation.y = f.front ? TURN : Math.PI - TURN;
		if (!still) {
			for (const a of Object.values(kit.actions)) a.stop();
			kit.actions[p.clip]?.play();
			const t = Math.floor((frame + offset) / 2) * 2; // on twos, like a sprite sheet at 12 fps
			kit.mixer.setTime(t / fps);
			if (kit.cup) kit.cup.visible = p.clip === 'Carry';
		}
		const prev = gl.getRenderTarget();
		const tm = gl.toneMapping;
		gl.setRenderTarget(kit.rt);
		gl.setClearColor(0x000000, 0);
		gl.clear();
		gl.render(kit.scene, kit.cam);
		gl.setRenderTarget(prev);
		gl.toneMapping = tm;
	});

	return (
		<group position={[p.x, p.y ?? 0, p.z]}>
			<primitive object={kit.blob} />
			<group rotation={[0, yawAt(frame), 0]} scale={[(f.right ? 1 : -1) * flip, 1, 1]}>
				<primitive object={kit.card} />
			</group>
		</group>
	);
};

// ---------------------------------------------------------------- pixel standee
/**
 * A baked pixel sprite (tools/pixelize.py strips) on a card: front or back sprite by heading, mirrored for the
 * left, 8 sprite frames a second, nearest-pixel sampling. The card stands upright (a tilted one cuts into the
 * furniture behind it) and is a little taller to make up for the camera looking down on it. Same world size as the model: 1 unit = SPR.ppu sprite px.
 */
export type PixelKind = 'plain' | 'sticker' | 'chunky' | 'mid';
const CHUNKY = {canvas: 48, ppu: 18, ground: 44};
const MID = {canvas: 64, ppu: 24, ground: 58};
const PixelStandee: React.FC<{sheet: string; kind: PixelKind; pose: (f: number) => Pose; offset?: number; grid?: {canvas: number; ppu: number; ground: number}}> = ({sheet, kind, pose, offset = 0, grid = SPR}) => {
	const clips = SPR.clips as [string, number][];
	const keys = clips.flatMap(([c]) => SPR.dirs.map((d) => `${c}_${d}`));
	const texs = useLoader(THREE.TextureLoader, keys.map((k) => staticFile(`${sheet}/${kind}/${k}.png`)));
	const kit = useMemo(() => {
		const byKey: Record<string, {tex: THREE.Texture; n: number}> = {};
		keys.forEach((k, i) => {
			const t = texs[i];
			t.magFilter = t.minFilter = THREE.NearestFilter;
			t.generateMipmaps = false;
			t.colorSpace = THREE.SRGBColorSpace;
			t.needsUpdate = true;
			byKey[k] = {tex: t, n: clips.find(([c]) => k.startsWith(c + '_'))![1]};
		});
		const size = grid.canvas / grid.ppu;
		const mat = new THREE.MeshBasicMaterial({transparent: true, alphaTest: 0.5, toneMapped: false, side: THREE.DoubleSide});
		const card = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
		card.position.y = (grid.canvas / 2 - (grid.canvas - grid.ground)) / grid.ppu;   // feet row on the floor
		const blob = new THREE.Mesh(new THREE.CircleGeometry(0.8, 32), new THREE.MeshBasicMaterial({map: blobTex(), transparent: true, depthWrite: false}));
		blob.rotation.x = -Math.PI / 2;
		blob.scale.y = 0.75;
		blob.position.y = 0.03;
		return {byKey, card, mat, blob};
	}, [texs]);
	const frame = useCurrentFrame();
	const p = pose(frame);
	const f = facing(p.rot, frame);
	const strip = kit.byKey[`${p.clip}_${f.front ? 'f' : 'b'}`] ?? kit.byKey[`Idle_${f.front ? 'f' : 'b'}`];
	const k = Math.floor((frame + offset) / (30 / 8)) % strip.n;
	strip.tex.repeat.set(1 / strip.n, 1);
	strip.tex.offset.set(k / strip.n, 0);
	kit.mat.map = strip.tex;
	kit.mat.needsUpdate = true;
	return (
		<group position={[p.x, p.y ?? 0, p.z]}>
			<primitive object={kit.blob} />
			<group rotation={[0, yawAt(frame), 0]}>
				<group scale={[f.right ? 1 : -1, 1.12, 1]}>
					<primitive object={kit.card} />
				</group>
			</group>
		</group>
	);
};

// ---------------------------------------------------------------- the room, papercraft
const PaperRoom: React.FC = () => {
	const t = useMemo(
		() => ({
			floor: new THREE.MeshStandardMaterial({map: planks(), roughness: 0.8}),
			checker: new THREE.MeshStandardMaterial({map: checker(), roughness: 0.8}),
			paving: new THREE.MeshStandardMaterial({map: paving(), roughness: 0.95}),
			road: new THREE.MeshStandardMaterial({map: road(), roughness: 0.95}),
			side: mat(P.coffee),
			butter: mat(P.butter),
			door: new THREE.MeshStandardMaterial({map: doorTex(), roughness: 0.7}),
			menu: new THREE.MeshStandardMaterial({map: menuPoster(), roughness: 0.8}),
			poster: new THREE.MeshStandardMaterial({map: posterTex(), roughness: 0.8}),
		}),
		[],
	);
	const back: [string, string] = [P.butter, P.lilac];
	const front: [string, string] = [P.butter, P.mint];
	return (
		<group>
			<Box p={[8, -0.4, 8]} s={[22, 0.8, 22]} m={t.side} />
			<Plane p={[8, 0.002, 8]} s={[22, 22]} m={t.paving} />
			<Plane p={[-7, -0.55, -2]} s={[8, 60]} m={t.road} />
			<Plane p={[8, 0.01, 8]} s={[16, 16]} m={t.floor} />
			<Plane p={[12, 0.015, 3]} s={[8, 6]} m={t.checker} />
			<Wall axis="x" at={0} from={0} to={6} h={3} inner={1} colors={back} />
			<Wall axis="x" at={0} from={8} to={16} h={3} inner={1} colors={back} />
			<Box p={[-0.12, 2.75, 7]} s={[0.24, 0.5, 2]} m={t.butter} />
			<Plane p={[0.02, 1.25, 7]} s={[2, 2.5]} m={t.door} r={[0, Math.PI / 2, 0]} />
			<Wall axis="z" at={0} from={-0.24} to={16} h={3} inner={1} colors={back} />
			<Wall axis="x" at={16.24} from={0} to={16.24} h={0.7} inner={-1} colors={front} />
			<Wall axis="z" at={16.24} from={0} to={16.48} h={0.7} inner={-1} colors={front} />
			<Plane p={[5.4, 1.95, 0.03]} s={[2.8, 2.1]} m={t.menu} r={[0, 0, 0]} />
			<Plane p={[0.03, 1.85, 11.8]} s={[1.4, 1.96]} m={t.poster} r={[0, Math.PI / 2, 0]} />
			<Sparkle p={[2.4, 2.35, 0.04]} size={0.32} color={P.pink} />
			<Sparkle p={[8.4, 2.5, 0.04]} size={0.22} color={P.klein} />
			<Sparkle p={[0.04, 2.4, 4.2]} r={[0, Math.PI / 2, 0]} size={0.3} color={P.lime} />
			<Lamp at={[-2, 3]} />
			<Bollard at={[-2, 5.6]} />
			<Bollard at={[-2, 8.4]} />
			<LollipopTree at={[-1.6, 14]} color={P.mint} />
			<LollipopTree at={[17.6, -1.6]} color={P.pink} />
		</group>
	);
};

const PaperFurniture: React.FC = () => (
	<group>
		<Prop file="cafe/counter_plain.gltf" at={[9, 2.6]} tint={P.coffee} />
		<Prop file="cafe/counter_plain.gltf" at={[11, 2.6]} tint={P.coffee} />
		<Prop file="cafe/counter_plain.gltf" at={[13, 2.6]} tint={P.coffee} />
		<Prop file="cafe/espresso_machine.gltf" at={[13, 2.6]} y={1.44} scale={0.95} />
		<Prop file="cafe/pastry_case.gltf" at={[15, 2.4]} rot={-Math.PI / 2} />
		<Prop file="cafe/bookshelf.gltf" at={[3, 1]} />
		<Prop file="cafe/hanging_plant.gltf" at={[7.6, 0.5]} y={1.6} />
		<Prop file="cafe/sofa.gltf" at={[1.1, 12.8]} rot={Math.PI / 2} tint={P.sky} />
		<Prop file="restaurant/table_round_A_small.gltf" at={[7, 9]} tint={C.silver} chrome />
		<Prop file="restaurant/chair_A.gltf" at={[5.2, 9]} rot={Math.PI / 2} tint={P.lemon} />
		<Prop file="restaurant/chair_A.gltf" at={[8.8, 9]} rot={-Math.PI / 2} tint={P.lemon} />
		<Prop file="restaurant/table_round_A_small.gltf" at={[11, 12.4]} tint={C.silver} chrome />
		<Prop file="restaurant/chair_A.gltf" at={[11, 10.6]} rot={0} tint={P.mint} />
		<Prop file="restaurant/chair_A.gltf" at={[11, 14.2]} rot={Math.PI} tint={P.mint} />
		<Prop file="cafe/cup_latte.gltf" at={[7.2, 9.1]} y={1.0} />
		<Prop file="cafe/flower_box.gltf" at={[17.3, 4]} rot={Math.PI / 2} />
		<Prop file="cafe/flower_box.gltf" at={[17.3, 10]} rot={Math.PI / 2} />
		<Prop file="cafe/flower_box.gltf" at={[5, 17.3]} />
		<Prop file="cafe/flower_box.gltf" at={[11, 17.3]} />
	</group>
);

const fixed = (x: number, z: number, rot = 0, clip = 'Idle') => () => ({x, z, rot, clip});

/**
 * `edge`: standees get the white die-cut edge (default off: the ink outline alone, decided 2026-10-21).
 * In `mid` pixel mode every character is a baked 64-px sprite (public/pixel/<name>64).
 */
const PaperCast: React.FC<{pixel?: PixelKind; edge?: boolean}> = ({pixel, edge = false}) => {
	const prop = edge ? 18 : 0;
	const ch = edge ? 24 : 0;
	const mid = pixel === 'mid';
	const kind: PixelKind = edge ? 'sticker' : 'plain';
	const bar = (f: number) => ({x: 11, z: 1.05, rot: 0.3, clip: f % 120 < 70 ? 'Work' : 'Idle'});
	const seated = (f: number) => {
		const p = newGuest(f);
		return f >= 104 ? {...p, x: 5.35, z: 9, rot: Math.PI / 2, clip: 'Sit'} : p;
	};
	return (
		<group>
			{/* plants and the lamp as standees too */}
			<Standee file="cafe/monstera.gltf" still pose={fixed(1.3, 1.5)} scale={0.95} border={prop} />
			<Standee file="cafe/monstera.gltf" still pose={fixed(14.8, 14.8)} scale={0.95} border={prop} />
			<Standee file="cafe/floor_lamp.gltf" still pose={fixed(1.2, 15.2)} scale={1.1} border={prop} />
			<Standee file="cafe/welcome_sign.gltf" still pose={fixed(2.4, 9.4)} scale={0.8} border={prop} />
			{/* the team and the guests */}
			{mid ? (
				<>
					<PixelStandee sheet="pixel/bbaekko64" kind={kind} grid={MID} pose={bar} />
					<PixelStandee sheet="pixel/mocha64" kind={kind} grid={MID} pose={paperPuppy} />
					<PixelStandee sheet="pixel/guest_lilac64" kind={kind} grid={MID} offset={17} pose={fixed(11, 10.8, 0, 'Eat')} />
					<PixelStandee sheet="pixel/guest_sky64" kind={kind} grid={MID} offset={40} pose={seated} />
				</>
			) : (
				<>
					<Standee file="characters/Bbaekko.gltf" border={ch} pose={bar} />
					{pixel === 'chunky' ? <PixelStandee sheet="pixel/mocha48" kind="sticker" grid={CHUNKY} pose={paperPuppy} /> : pixel ? <PixelStandee sheet="pixel/mocha" kind={pixel} pose={paperPuppy} /> : <Standee file="characters/MochaLatte.gltf" border={ch} pose={paperPuppy} hold="cafe/cup_latte.gltf" />}
					<Standee file="characters/GuestB.gltf" border={ch} tint={P.lilac} offset={17} pose={fixed(11, 10.8, 0, 'Eat')} />
					<Standee file="characters/GuestB.gltf" border={ch} tint={P.sky} offset={40} pose={seated} />
				</>
			)}
		</group>
	);
};

// the server's round: serve table 1, chat, back to the bar (turns round on the way back: the flip shows)
const paperPuppy = path([
	{f: 0, x: 11, z: 5, clip: 'Wait'},
	{f: 70, x: 11, z: 5, clip: 'Wait'},
	{f: 110, x: 8.6, z: 10.6, clip: 'Carry'},
	{f: 132, x: 8.6, z: 10.6, clip: 'Talk'},
	{f: 170, x: 11.6, z: 5.6, clip: 'Walk'},
	{f: 400, x: 11.6, z: 5.6, clip: 'Idle'},
]);

export const PaperScene: React.FC<{pixel?: PixelKind; edge?: boolean; street?: boolean; unlockAt?: number}> = ({pixel, edge, street, unlockAt}) => {
	const {camera, gl, scene} = useThree();
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	useMemo(() => {
		scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
		scene.environmentIntensity = 0.55;
		gl.toneMapping = THREE.NeutralToneMapping;
		gl.shadowMap.enabled = true;
		gl.shadowMap.type = THREE.PCFSoftShadowMap;
	}, [gl]);
	poseCamera(camera as THREE.PerspectiveCamera, frame);
	const drop = spring({frame: frame - 2, fps, config: {damping: 13, stiffness: 120, mass: 0.9}});
	const sun = useMemo(() => {
		const l = new THREE.DirectionalLight('#FFF1DC', 2.1);
		l.position.set(-10, 30, 18);
		l.target.position.set(8, 0, 8);
		l.castShadow = true;
		l.shadow.mapSize.set(2048, 2048);
		const s = l.shadow.camera as THREE.OrthographicCamera;
		s.left = -34;
		s.right = 34;
		s.top = 34;
		s.bottom = -34;
		s.near = 1;
		s.far = 80;
		l.shadow.bias = -0.0004;
		l.shadow.normalBias = 0.03;
		return l;
	}, []);
	return (
		<>
			<hemisphereLight args={['#FFF6E6', '#B7A08C', 1.35]} />
			<primitive object={sun} />
			<primitive object={sun.target} />
			<group position={[0, (1 - drop) * 26, 0]}>
				<PaperRoom />
				<PaperFurniture />
				<PaperCast pixel={pixel} edge={edge} />
				{street ? <Neighbors unlockAt={unlockAt} /> : null}
			</group>
		</>
	);
};
