// Sprite bake, step 1 (after the Dan RPG pipeline): render one character from the game's own GLTF + clips,
// one frame per Remotion frame, on a fixed pixel grid at SUPER× size: orthographic camera, feet on the ground
// row, three-step toon shading with cool shadows. tools/pixelize.py turns the PNG sequence into pixel sprites.
// Directions: f = front-diagonal (facing the camera, turned to screen right), b = back-diagonal; the game
// mirrors them for the left. With grid moves and a 45° camera these two are all a walk ever shows.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {clone as skClone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {restyle, useModel} from './Scene';
import S from './bake_schedule.json';

export const CELLS = (() => {
	const out: {dir: string; clip: string; k: number; n: number}[] = [];
	for (const dir of S.dirs) for (const [clip, n] of S.clips as [string, number][]) for (let k = 0; k < n; k++) out.push({dir, clip, k, n});
	return out;
})();
export type Grid = {canvas: number; ppu: number; ground: number};
const G0: Grid = {canvas: S.canvas, ppu: S.ppu, ground: S.ground};

/** Three flat steps of light; the cool tint of the shadows comes from the hemisphere's ground colour. */
function toonRamp() {
	const d = new Uint8Array([120, 120, 120, 255, 205, 205, 205, 255, 255, 255, 255, 255]);
	const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
	t.minFilter = t.magFilter = THREE.NearestFilter;
	t.needsUpdate = true;
	return t;
}

const Rig: React.FC<{file: string; g: Grid; tint?: string}> = ({file, g, tint}) => {
	const frame = useCurrentFrame();
	const gltf = useModel(file);
	const cupModel = useModel('cafe/cup_latte.gltf');
	const {camera, gl} = useThree();
	const rig = useMemo(() => {
		const root = skClone(gltf.scene);
		if (tint) restyle(root, {tint});   // guests: one body, recoloured per guest
		const ramp = toonRamp();
		root.traverse((o) => {
			const m = o as THREE.Mesh;
			if (!m.isMesh) return;
			const src = m.material as THREE.MeshStandardMaterial;
			m.material = new THREE.MeshToonMaterial({map: src.map, color: src.color, gradientMap: ramp});
		});
		const mixer = new THREE.AnimationMixer(root);
		const clips: Record<string, THREE.AnimationClip> = {};
		for (const a of gltf.animations) clips[a.name] = a;
		// the cup a server carries, in the right hand (as the game does)
		const cup = cupModel.scene.clone(true);
		cup.scale.setScalar(0.5);
		root.getObjectByName('hand_r')?.add(cup);
		return {root, mixer, clips, cup};
	}, [gltf, cupModel, tint]);
	useMemo(() => {
		gl.toneMapping = THREE.NeutralToneMapping;   // same look as the smooth standees, so the colours match
		gl.setClearColor(0x000000, 0);
	}, [gl]);
	// fixed grid: S.ppu sprite px per world unit, feet (origin) on the ground row
	const cam = camera as THREE.OrthographicCamera;
	const e = (S.elev * Math.PI) / 180;
	cam.left = -g.canvas / 2 / g.ppu;
	cam.right = g.canvas / 2 / g.ppu;
	cam.top = g.ground / g.ppu;
	cam.bottom = -(g.canvas - g.ground) / g.ppu;
	cam.near = 0.1;
	cam.far = 50;
	cam.position.set(0, 10 * Math.sin(e), 10 * Math.cos(e));
	cam.lookAt(0, 0, 0);
	cam.zoom = 1;
	cam.updateProjectionMatrix();

	const cell = CELLS[Math.min(frame, CELLS.length - 1)];
	const clip = rig.clips[cell.clip];
	rig.mixer.stopAllAction();
	const act = rig.mixer.clipAction(clip);
	act.play();
	rig.mixer.setTime((cell.k / cell.n) * clip.duration);
	const rot = cell.dir === 'f' ? S.turn : Math.PI - S.turn;
	rig.cup.visible = cell.clip === 'Carry';
	return (
		<>
			<hemisphereLight args={['#FFF8EC', '#B7A9C9', 1.7]} />
			<directionalLight position={[-3, 6, 6]} intensity={2.0} />
			<primitive object={rig.root} rotation={[0, rot, 0]} />
		</>
	);
};

export const Bake: React.FC<{file: string; grid?: Grid; tint?: string}> = ({file, grid = G0, tint}) => (
	<AbsoluteFill style={{background: 'transparent'}}>
		<ThreeCanvas orthographic width={grid.canvas * S.super} height={grid.canvas * S.super} gl={{alpha: true, antialias: true, preserveDrawingBuffer: true}} camera={{position: [0, 3, 9]}}>
			<Rig file={file} g={grid} tint={tint} />
		</ThreeCanvas>
	</AbsoluteFill>
);
