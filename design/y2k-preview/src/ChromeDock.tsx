// Slash dock, liquid-chrome take: an espresso-dark slanted slab with a crema stripe, and the chosen tab's name as
// real 3D chrome that drips like an espresso shot. The chrome reflects a coffee-tinted studio (crema, roast,
// iced-latte blue bands), a chrome coffee bean stands in for the ✦, and chrome steam curls rise beside it.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {FontLoader} from 'three/examples/jsm/loaders/FontLoader.js';
import {TextGeometry} from 'three/examples/jsm/geometries/TextGeometry.js';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import helvetiker from 'three/examples/fonts/helvetiker_bold.typeface.json';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, F} from './style';
import {Figure} from './Scene';
import {Icon} from './UI';

export const ROAST = {
	espresso: '#1B110C',
	roast: '#2E1D14',
	crema: '#E2B26A',
	foam: '#F4E6CF',
	iced: '#9FD8FF',
};
const TABS = ['build', 'staff', 'menu', 'rank', 'shop', 'gear'];
const NAMES: Record<string, string> = {build: 'BUILD', staff: 'STAFF', menu: 'MENU', rank: 'RANK', shop: 'SHOP', gear: 'SETUP'};

// ---------------------------------------------------------------- chrome
/** A studio of horizontal bands for the chrome to reflect: foam white, iced blue, a dark roast horizon, crema. */
function studio() {
	const c = document.createElement('canvas');
	c.width = 1024;
	c.height = 512;
	const g = c.getContext('2d')!;
	const grad = g.createLinearGradient(0, 0, 0, 512);
	const stops: [number, string][] = [
		[0, '#FFFFFF'], [0.16, ROAST.iced], [0.3, '#FFFFFF'], [0.42, '#3A2A20'], [0.46, ROAST.foam], [0.52, '#FFFFFF'],
		[0.58, ROAST.crema], [0.66, '#FFF6E6'], [0.74, ROAST.roast], [0.84, '#8A6A55'], [1, ROAST.espresso],
	];
	for (const [o, col] of stops) grad.addColorStop(o, col);
	g.fillStyle = grad;
	g.fillRect(0, 0, 1024, 512);
	// a few soft-box highlights so edges catch a hard glint
	g.fillStyle = 'rgba(255,255,255,0.95)';
	g.fillRect(140, 70, 120, 40);
	g.fillRect(640, 120, 220, 26);
	const t = new THREE.CanvasTexture(c);
	t.mapping = THREE.EquirectangularReflectionMapping;
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

/** Chrome that wobbles a little, like liquid metal settling. */
function liquidChrome(time: {value: number}) {
	const m = new THREE.MeshPhysicalMaterial({color: '#FFFFFF', metalness: 1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.25});
	m.onBeforeCompile = (sh) => {
		sh.uniforms.uTime = time;
		sh.vertexShader = sh.vertexShader
			.replace('void main() {', 'uniform float uTime;\nvoid main() {')
			.replace(
				'#include <begin_vertex>',
				`#include <begin_vertex>
				transformed.x += sin(position.y * 2.6 + uTime * 2.1) * 0.035;
				transformed.y += sin(position.x * 1.9 + uTime * 1.7) * 0.03;`,
			);
	};
	m.customProgramCacheKey = () => 'liquid';
	return m;
}

const font = new FontLoader().parse(helvetiker as never);

/** The word in chrome: italic, wide, bevelled, with espresso drips hanging off the bottom of some letters. */
const ChromeWord: React.FC<{text: string; at: number}> = ({text, at}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const time = useMemo(() => ({value: 0}), []);
	time.value = frame / fps;
	const mat = useMemo(() => liquidChrome(time), [time]);
	const {geo, drips, width} = useMemo(() => {
		let g: THREE.BufferGeometry = new TextGeometry(text, {font, size: 1, depth: 0.42, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.055, bevelSegments: 8});
		g.deleteAttribute('normal');
		g = mergeVertices(g, 1e-4);
		g.computeVertexNormals();
		g.computeBoundingBox();
		const b = g.boundingBox!;
		const cx = (b.min.x + b.max.x) / 2; // translate() recomputes the box, so keep the centre
		g.translate(-cx, -b.min.y, 0);
		// italic and a touch wider, Y2K display style
		g.applyMatrix4(new THREE.Matrix4().set(1.18, 0.3, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
		const w = (b.max.x - b.min.x) * 1.18;
		// drips hang from every other letter, at the letter's real centre
		const adv = (str: string) => {
			if (!str) return 0;
			const m = new TextGeometry(str, {font, size: 1, depth: 0.1, curveSegments: 2});
			m.computeBoundingBox();
			return m.boundingBox!.max.x;
		};
		const ds: {x: number; len: number; r: number; delay: number}[] = [];
		for (let i = 0; i < text.length; i++) {
			if (i % 2 || i === text.length - 1) continue;
			const mid = (adv(text.slice(0, i)) + adv(text.slice(0, i + 1))) / 2 + (i ? 0.04 : 0.1);
			ds.push({x: (mid - cx) * 1.18 + 0.09, len: 0.55 + ((i * 7) % 5) * 0.13, r: 0.1 + ((i * 3) % 3) * 0.02, delay: i * 3});
		}
		return {geo: g, drips: ds, width: w};
	}, [text]);
	const s = spring({frame: frame - at, fps, config: {damping: 11, stiffness: 150, mass: 0.7}});
	return (
		<group scale={0.35 + 0.65 * s} rotation={[0.05, -0.18 + 0.05 * Math.sin(frame / 25), 0.12]}>
			<mesh geometry={geo} material={mat} />
			{drips.map((d, i) => {
				const grow = Math.min(1, Math.max(0, (frame - at - 6 - d.delay) / 22));
				const len = 0.3 + d.len * grow;
				return (
					<group key={i} position={[d.x, 0.3, 0.21]}>
						<mesh material={mat} position={[0, -len / 2, 0]}>
							<cylinderGeometry args={[d.r * 0.7, d.r, len + 0.001, 16]} />
						</mesh>
						<mesh material={mat} position={[0, -len, 0]} scale={[1, 1.25, 1]}>
							<sphereGeometry args={[d.r * 1.25, 20, 16]} />
						</mesh>
					</group>
				);
			})}
			<group position={[width / 2 + 0.55, 1.15, 0]}>
				<Bean mat={mat} />
			</group>
		</group>
	);
};

/** A chrome coffee bean, turning: the ✦ of this café. */
const Bean: React.FC<{mat: THREE.Material}> = ({mat}) => {
	const frame = useCurrentFrame();
	const groove = useMemo(() => {
		const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.42, 0.2), new THREE.Vector3(0.07, -0.15, 0.27), new THREE.Vector3(-0.07, 0.15, 0.27), new THREE.Vector3(0, 0.42, 0.2)]);
		return new THREE.TubeGeometry(curve, 24, 0.035, 8, false);
	}, []);
	const dark = useMemo(() => new THREE.MeshStandardMaterial({color: ROAST.espresso, roughness: 0.4}), []);
	return (
		<group rotation={[0.3, frame / 14, 0.5]} scale={0.62}>
			<mesh material={mat} scale={[0.36, 0.5, 0.28]}>
				<sphereGeometry args={[1, 32, 24]} />
			</mesh>
			<mesh geometry={groove} material={dark} />
		</group>
	);
};

/** Chrome steam: three curls rising and swaying. */
const Steam: React.FC<{x: number; y: number}> = ({x, y}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const time = useMemo(() => ({value: 0}), []);
	time.value = frame / fps;
	const mat = useMemo(() => liquidChrome(time), [time]);
	const curls = useMemo(
		() =>
			[0, 1, 2].map((k) => {
				const pts = [];
				for (let i = 0; i <= 12; i++) {
					const t = i / 12;
					pts.push(new THREE.Vector3(Math.sin(t * 7 + k * 2) * 0.28 * (0.4 + t) + (k - 1) * 0.42, t * 2.6, 0));
				}
				return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.055 - k * 0.008, 10, false);
			}),
		[],
	);
	return (
		<group position={[x, y + Math.sin(frame / 20) * 0.06, 0]} rotation={[0, 0, Math.sin(frame / 30) * 0.06]}>
			{curls.map((g, i) => (
				<mesh key={i} geometry={g} material={mat} />
			))}
		</group>
	);
};

const ChromeStage: React.FC<{text: string}> = ({text}) => {
	const {gl, scene, camera} = useThree();
	useMemo(() => {
		gl.toneMapping = THREE.NeutralToneMapping;
		const pm = new THREE.PMREMGenerator(gl);
		scene.environment = pm.fromEquirectangular(studio()).texture;
		const cam = camera as THREE.PerspectiveCamera;
		cam.position.set(0, 0.4, 11);
		cam.lookAt(0, 0.4, 0);
	}, [gl, scene, camera]);
	return (
		<>
			<group position={[-1.7, 0.2, 0]}>
				<ChromeWord text={text} at={4} />
			</group>
			<Steam x={-4.7} y={0.9} />
		</>
	);
};

// ---------------------------------------------------------------- the dock
const Partner: React.FC = () => (
	<div style={{width: 430, height: 480, filter: 'drop-shadow(10px 0 0 #fff) drop-shadow(-10px 0 0 #fff) drop-shadow(0 10px 0 #fff) drop-shadow(0 -10px 0 #fff) drop-shadow(0 14px 22px rgba(0,0,0,0.45))'}}>
		<ThreeCanvas width={430} height={480} gl={{alpha: true, antialias: true, preserveDrawingBuffer: true}} camera={{fov: 24}}>
			<Figure file="characters/MochaLatte.gltf" clip="Cheer" rot={-0.35} eye={[-0.6, 1.7, 4.6]} look={[0, 1.2, 0]} fov={24} />
		</ThreeCanvas>
	</div>
);

export const LiquidDock: React.FC<{active: string}> = ({active}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const burst = spring({frame: frame - 4, fps, config: {damping: 12, stiffness: 190, mass: 0.6}});
	return (
		<AbsoluteFill>
			{/* partner cut-in: crema and iced-blue speed lines */}
			<div style={{position: 'absolute', left: 560, top: 1250, width: 640, height: 640, transform: `scale(${burst}) rotate(${frame * 0.4}deg)`, background: `repeating-conic-gradient(${ROAST.crema} 0 5deg, transparent 5deg 11deg, ${ROAST.iced} 11deg 13deg, transparent 13deg 20deg)`, WebkitMask: 'radial-gradient(circle, #000 28%, transparent 66%)'}} />
			<div style={{position: 'absolute', left: 640, top: 1290, transform: `translateX(${(1 - burst) * 300}px) rotate(-6deg)`}}>
				<Partner />
			</div>
			{/* slabs: crema stripe, chrome edge, espresso body */}
			<div style={{position: 'absolute', left: -80, top: 1650, width: 1260, height: 360, background: ROAST.crema, transform: 'rotate(-7deg)', transformOrigin: '0 0'}} />
			<div style={{position: 'absolute', left: -80, top: 1678, width: 1260, height: 12, background: 'linear-gradient(180deg, #FFFFFF, #8C93A3 50%, #F4F6FA)', transform: 'rotate(-7deg)', transformOrigin: '0 0'}} />
			<div style={{position: 'absolute', left: -80, top: 1690, width: 1260, height: 360, background: `linear-gradient(180deg, ${ROAST.roast}, ${ROAST.espresso} 40%)`, transform: 'rotate(-7deg)', transformOrigin: '0 0'}} />
			<div style={{position: 'absolute', left: 40, top: 1905, transform: 'rotate(-7deg)', transformOrigin: '0 0', fontFamily: F.pixel, fontSize: 13, color: ROAST.crema, opacity: 0.7, letterSpacing: 2}}>ROAST LV.07 ✦ SINGLE ORIGIN OS</div>
			{TABS.map((t, i) => {
				const on = t === active;
				const x = 40 + i * 165;
				const y = 1765 - i * 20.5;
				return (
					<div
						key={t}
						style={{
							position: 'absolute', left: x, top: y - (on ? 24 : 0), width: on ? 150 : 120, height: on ? 120 : 96,
							transform: `rotate(-7deg) skewX(-14deg) scale(${on ? 1 + 0.12 * burst : 1})`,
							background: on ? `linear-gradient(180deg, #F0FF9A, ${C.lime})` : 'linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04))',
							border: on ? '4px solid #FFFFFF' : '2px solid rgba(226,178,106,0.55)',
							boxShadow: on ? `8px 8px 0 ${ROAST.crema}, 0 0 26px rgba(220,247,99,0.55)` : 'inset 0 1px 0 rgba(255,255,255,0.25)',
							display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: on ? 3 : 1,
						}}
					>
						<div style={{transform: 'skewX(14deg)'}}>
							<Icon name={t} size={on ? 62 : 50} color={on ? ROAST.espresso : ROAST.foam} />
						</div>
					</div>
				);
			})}
			{/* the chosen name in liquid chrome, bursting out of the slab */}
			<div style={{position: 'absolute', left: 0, top: 1180, width: 1080, height: 640, pointerEvents: 'none'}}>
				<ThreeCanvas width={1080} height={640} gl={{alpha: true, antialias: true, preserveDrawingBuffer: true}} camera={{fov: 30}}>
					<ChromeStage text={NAMES[active]} />
				</ThreeCanvas>
			</div>
		</AbsoluteFill>
	);
};
