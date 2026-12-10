// Paper doll, SVG route (design/paper_doll): the head and torso stay the pixel layers cut from the gpt-image parts
// sheet (public/doll/*.png), the arms and legs are vector shapes on a skeleton posed in code, frame by frame. Drawn in
// sprite pixels (viewBox 64x112, the doll cell) at 8x; tools/doll/svg_pixelize.py votes it back down to pixels.
//   npx remotion render DollSvgWalk out/dollsvg --sequence --image-format=png
import React from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame} from 'remotion';

const INK = '#1f2a4a';
// the front sheet's own colours; the far side a step darker
const C = {
	near: {tights: '#483c3f', tightsDk: '#352625', boot: '#865945', bootLt: '#97654d', bootDk: '#5e423a', sole: '#281e1d',
		shirt: '#fdefdc', shirtDk: '#eec6a9', cuff: '#d7aa92', skin: '#fde0c3', skinDk: '#d7aa92'},
	far: {tights: '#352625', tightsDk: '#281e1d', boot: '#64463c', bootLt: '#7b5242', bootDk: '#412e2a', sole: '#281e1d',
		shirt: '#eec6a9', shirtDk: '#d7aa92', cuff: '#9f8276', skin: '#d7aa92', skinDk: '#9f8276'},
};
// rest joints in the 64x112 cell (from the assembled figure: head and torso offsets, hips under the shorts)
const HEAD = {x: 9, y: 8}, TORSO = {x: 21, y: 47};
const HIP = {near: {x: 24, y: 80}, far: {x: 39, y: 80}};
const SHOULDER = {near: {x: 23, y: 56}, far: {x: 48, y: 56}};
const THIGH = 11, SHIN = 10, ANKLE = 5, UPPER = 11, FORE = 9;
const GROUND = 106;
const SW = 1;   // outline width in sprite px: survives the vote back down

// walk keys after the LPC base walk (design/paper_doll/lpc_ref): thigh swing (+ forward), knee bend, for the near and
// far leg; the 3/4 view shows ~60% of a swing
const PROJ = 0.6;
const WALK: [number, number, number, number][] = [
	[22, 4, -18, 12], [14, 8, -12, 30], [2, 4, 6, 48], [-10, 2, 18, 24],
	[-18, 12, 22, 4], [-12, 30, 14, 8], [6, 48, 2, 4], [18, 24, -10, 2],
];

const rad = (d: number) => (d * Math.PI) / 180;
// SVG rotate(+a) turns a hanging limb toward -x; forward (the way she faces, +x) is negative
const swing = (a: number) => -a * PROJ;

function footY(thigh: number, knee: number) {
	const t = rad(swing(thigh)), s = rad(swing(thigh) + knee);
	return THIGH * Math.cos(t) + SHIN * Math.cos(s) + ANKLE;
}

const Leg: React.FC<{side: 'near' | 'far'; thigh: number; knee: number; planted: boolean; dy: number}> = ({side, thigh, knee, planted, dy}) => {
	const c = C[side], h = HIP[side];
	const t = swing(thigh), foot = planted ? -(t + knee) : -(t + knee) + 12;   // a planted sole stays flat, a swinging toe dips
	return (
		<g transform={`translate(${h.x} ${h.y + dy}) rotate(${t})`}>
			<path d={`M-4.3 -1 L4.3 -1 L3.7 ${THIGH} L-3.7 ${THIGH} Z`} fill={c.tights} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
			<g transform={`translate(0 ${THIGH}) rotate(${knee})`}>
				<circle r={3.7} fill={c.tights} />
				<path d={`M-3.6 0 L3.6 0 L2.9 ${SHIN} L-2.9 ${SHIN} Z`} fill={c.tights} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
				<path d={`M1.2 1 L2.4 1 L1.8 ${SHIN - 1} L0.8 ${SHIN - 1} Z`} fill={c.tightsDk} />
				<g transform={`translate(0 ${SHIN}) rotate(${foot})`}>
					{/* boot pointing right: shaft, toe, lug sole, laces */}
					<path d={`M-3.9 -3 L3.6 -3 L4 0.5 Q7.6 1 7.4 3.6 L7.2 ${ANKLE} L-4.2 ${ANKLE} L-4.3 1 Z`} fill={c.boot} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
					<path d={`M-3.4 -2.4 L3 -2.4 L3.2 -1 L-3.4 -1 Z`} fill={c.bootLt} />
					<path d={`M-4.2 ${ANKLE - 1.4} L7.2 ${ANKLE - 1.4} L7.2 ${ANKLE} L-4.2 ${ANKLE} Z`} fill={c.sole} />
					<path d="M1.2 -2 L3.4 -1.2 M1.2 0 L3.6 0.8 M1.6 2 L4.4 2.4" stroke={c.bootDk} strokeWidth={0.9} />
				</g>
			</g>
		</g>
	);
};

const Arm: React.FC<{side: 'near' | 'far'; swingA: number; elbow: number; dy: number}> = ({side, swingA, elbow, dy}) => {
	const c = C[side], s = SHOULDER[side];
	return (
		<g transform={`translate(${s.x} ${s.y + dy}) rotate(${swing(swingA) + (side === 'near' ? 6 : -6)})`}>
			{/* puffed rolled sleeve to the elbow, then the forearm and a mitten hand */}
			<path d={`M-4.2 -2 Q-4.8 4 -3.6 ${UPPER - 2} L3.6 ${UPPER - 2} Q4.8 4 4.2 -2 Q0 -4 -4.2 -2 Z`} fill={c.shirt} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
			<path d={`M-3.9 ${UPPER - 3} L3.9 ${UPPER - 3} L3.7 ${UPPER} L-3.7 ${UPPER} Z`} fill={c.shirtDk} stroke={INK} strokeWidth={SW * 0.8} />
			<g transform={`translate(0 ${UPPER}) rotate(${-elbow})`}>
				<path d={`M-2.6 -0.5 L2.6 -0.5 L2.2 ${FORE} L-2.2 ${FORE} Z`} fill={c.skin} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
				<ellipse cx={0} cy={FORE + 2.2} rx={2.8} ry={3.2} fill={c.skin} stroke={INK} strokeWidth={SW} />
				<path d={`M1.2 ${FORE + 0.5} L2 ${FORE + 3.6}`} stroke={c.skinDk} strokeWidth={0.8} />
			</g>
		</g>
	);
};

export const DollSvg: React.FC<{clip?: 'walk'}> = () => {
	const f = useCurrentFrame() % WALK.length;
	const [nt, nk, ft, fk] = WALK[f];
	// the body sits so the lower foot is on the ground: the bob falls out of the legs' bends
	const lift = Math.round(GROUND - (HIP.near.y + Math.max(footY(nt, nk), footY(ft, fk))));
	const dy = Math.max(-2, Math.min(2, lift));
	const nearPlanted = footY(nt, nk) >= footY(ft, fk);
	return (
		<AbsoluteFill style={{backgroundColor: 'transparent'}}>
			<svg viewBox="0 0 64 112" width="100%" height="100%" shapeRendering="geometricPrecision">
				<Arm side="far" swingA={-ft * 0.7} elbow={8 + Math.max(0, -ft) * 0.6} dy={dy} />
				<Leg side="far" thigh={ft} knee={fk} planted={!nearPlanted} dy={dy} />
				<Leg side="near" thigh={nt} knee={nk} planted={nearPlanted} dy={dy} />
				<image href={staticFile('doll/torso.png')} x={TORSO.x} y={TORSO.y + dy} width={27} height={37} style={{imageRendering: 'pixelated'}} />
				<Arm side="near" swingA={-nt * 0.7} elbow={8 + Math.max(0, -nt) * 0.6} dy={dy} />
				<image href={staticFile('doll/head.png')} x={HEAD.x} y={HEAD.y + dy} width={46} height={46} style={{imageRendering: 'pixelated'}} />
			</svg>
		</AbsoluteFill>
	);
};

export const DOLL_FRAMES = WALK.length;
