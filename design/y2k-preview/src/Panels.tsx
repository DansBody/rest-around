// The STAFF.EXE window and the level-up collage.
import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, CHROME, F, STAR, clamp, torn} from './style';
import {Figure} from './Scene';
import {Barcode, Sparkle, Win} from './UI';

const pop = (frame: number, at: number, fps: number, damping = 12) => spring({frame: frame - at, fps, config: {damping, stiffness: 190, mass: 0.6}});

/** A character rendered live in a small canvas. */
export const Live: React.FC<{file: string; clip: string; w: number; h: number; bust?: boolean; offset?: number; rot?: number}> = ({file, clip, w, h, bust, offset, rot}) => (
	<ThreeCanvas width={w} height={h} gl={{alpha: true, antialias: true, preserveDrawingBuffer: true}} camera={{fov: 26}}>
		<Figure
			file={file}
			clip={clip}
			offset={offset}
			rot={rot}
			eye={bust ? [0.9, 1.75, 4.4] : [1.4, 1.6, 7.4]}
			look={bust ? [0, 1.25, 0] : [0, 0.95, 0]}
			fov={bust ? 24 : 24}
		/>
	</ThreeCanvas>
);

const Energy: React.FC<{value: number; segs?: number}> = ({value, segs = 12}) => (
	<div style={{display: 'flex', gap: 5, alignItems: 'center'}}>
		<div style={{fontFamily: F.black, fontSize: 26, color: C.navy, width: 26}}>⚡</div>
		<div style={{display: 'flex', gap: 4, padding: 5, border: `3px solid ${C.navy}`, borderRadius: 8, background: C.paper}}>
			{Array.from({length: segs}, (_, i) => (
				<div key={i} style={{width: 22, height: 22, borderRadius: 3, background: i < Math.round(value * segs) ? C.lime : 'rgba(30,42,120,0.1)', border: i < Math.round(value * segs) ? `2px solid ${C.navy}` : '2px solid transparent'}} />
			))}
		</div>
	</div>
);

const Card: React.FC<{y: number; file: string; clip: string; name: string; role: string; lv: number; energy: number; skill: string; pressAt?: number; tone: string}> = ({y, file, clip, name, role, lv, energy, skill, pressAt, tone}) => {
	const frame = useCurrentFrame();
	const pressed = pressAt !== undefined && frame >= pressAt && frame < pressAt + 6;
	const fed = pressAt !== undefined && frame >= pressAt;
	const e = fed ? Math.min(1, energy + 0.25 * clamp((frame - pressAt!) / 10)) : energy;
	return (
		<div style={{position: 'absolute', left: 26, top: y, width: 902, height: 270, background: '#FFFDF6', border: `4px solid ${C.navy}`, borderRadius: 18, display: 'flex', gap: 26, padding: 20}}>
			<div style={{width: 224, height: 224, borderRadius: 14, border: `4px solid ${C.navy}`, overflow: 'hidden', position: 'relative', background: tone, flexShrink: 0}}>
				<AbsoluteFill style={{backgroundImage: 'linear-gradient(rgba(30,42,120,0.16) 2px, transparent 2px), linear-gradient(90deg, rgba(30,42,120,0.16) 2px, transparent 2px)', backgroundSize: '28px 28px'}} />
				<Live file={file} clip={clip} w={224} h={224} bust offset={y} />
				<div style={{position: 'absolute', right: 8, top: 8, width: 30, height: 30, clipPath: STAR, background: C.navy}} />
			</div>
			<div style={{flex: 1, position: 'relative'}}>
				<div style={{display: 'flex', alignItems: 'center', gap: 16}}>
					<div style={{fontFamily: F.black, fontSize: 46, color: C.navy, letterSpacing: -1}}>{name}</div>
					<div style={{fontFamily: F.pixel, fontSize: 15, color: C.navy, border: `3px solid ${C.navy}`, borderRadius: 20, padding: '7px 12px', background: C.lime}}>LV {lv}</div>
				</div>
				<div style={{fontFamily: F.serif, fontStyle: 'italic', fontSize: 32, color: C.klein, marginTop: -2}}>{role}</div>
				<div style={{marginTop: 14}}><Energy value={e} /></div>
				<div style={{position: 'absolute', left: 0, bottom: 4, fontFamily: F.pixel, fontSize: 14, color: C.navy, border: `3px solid ${C.navy}`, borderRadius: 10, padding: '12px 16px', background: C.cream}}>✦ {skill}</div>
				<div style={{position: 'absolute', right: 6, bottom: pressed ? -2 : 4, fontFamily: F.black, fontSize: 30, color: C.cream, background: C.pink, border: `4px solid ${C.navy}`, borderRadius: 40, padding: '10px 34px', boxShadow: pressed ? 'none' : `5px 5px 0 ${C.navy}`, transform: pressed ? 'translate(4px, 4px)' : 'none'}}>FEED</div>
				{fed && frame < pressAt! + 34 ? (
					<div style={{position: 'absolute', right: 40, bottom: 90 + (frame - pressAt!) * 2.4, opacity: 1 - clamp((frame - pressAt! - 22) / 12), fontFamily: F.black, fontStyle: 'italic', fontSize: 40, color: C.lime, WebkitTextStroke: `2px ${C.navy}`, textShadow: `4px 4px 0 ${C.navy}`}}>+10 ⚡</div>
				) : null}
			</div>
		</div>
	);
};

/** STAFF.EXE slides up over the café (frame 0 = opening), closes at `close`. */
export const StaffWindow: React.FC<{close: number}> = ({close}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const open = pop(frame, 0, fps, 15) * (1 - spring({frame: frame - close, fps, config: {damping: 18, stiffness: 160}}));
	return (
		<AbsoluteFill style={{background: `rgba(20,24,58,${0.25 * open})`}}>
			<div style={{transform: `translateY(${(1 - open) * 1100}px)`}}>
				<Win x={42} y={760} w={996} h={930} title="STAFF.EXE" buttons>
					<div style={{display: 'flex', gap: 10, padding: '18px 26px 0'}}>
						{['TEAM', 'HIRE', 'TRAINING'].map((t, i) => (
							<div key={t} style={{fontFamily: F.wide, fontSize: 22, color: C.navy, padding: '14px 30px', borderRadius: '14px 14px 0 0', border: `3px solid ${C.navy}`, borderBottom: 'none', background: i === 0 ? C.lime : C.paper}}>{t}</div>
						))}
						<div style={{flex: 1}} />
						<div style={{fontFamily: F.mono, fontSize: 20, color: C.navy, alignSelf: 'center'}}>2 / 5 SLOTS</div>
					</div>
					<div style={{position: 'relative', borderTop: `3px solid ${C.navy}`, height: 780}}>
						<Card y={26} file="characters/Bbaekko.gltf" clip="Talk" name="Bbaekko" role="Barista" lv={3} energy={0.42} skill="BREW" pressAt={46} tone={C.lilac} />
						<Card y={322} file="characters/MochaLatte.gltf" clip="Idle" name="Mocha Latte" role="Server" lv={2} energy={0.75} skill="SERVE" tone="#BFE3FF" />
						<div style={{position: 'absolute', left: 26, top: 620, width: 902, height: 120, border: `4px dashed ${C.navy}`, borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.pixel, fontSize: 18, color: C.navy, opacity: 0.6}}>+ HIRE NEW STAFF</div>
						{/* scrollbar */}
						<div style={{position: 'absolute', right: 14, top: 26, width: 20, height: 714, border: `3px solid ${C.navy}`, borderRadius: 10, background: C.paper}}>
							<div style={{margin: 2, height: 330, borderRadius: 7, background: CHROME, border: `2px solid ${C.navy}`}} />
						</div>
					</div>
				</Win>
			</div>
		</AbsoluteFill>
	);
};

// ---------------------------------------------------------------- level up
const LETTERS: {ch: string; bg: string; fg: string; font: string; size: number; rot: number; italic?: boolean}[] = [
	{ch: 'L', bg: C.klein, fg: C.cream, font: F.black, size: 150, rot: -6},
	{ch: 'E', bg: C.cream, fg: C.navy, font: F.serif, size: 170, rot: 4, italic: true},
	{ch: 'V', bg: C.pink, fg: C.cream, font: F.rubik, size: 130, rot: -3},
	{ch: 'E', bg: C.navy, fg: C.lime, font: F.pixel, size: 104, rot: 6},
	{ch: 'L', bg: '#FFFFFF', fg: C.navy, font: F.wide, size: 130, rot: -4},
];

const StickerFigure: React.FC<{file: string; at: number; x: number; y: number; rot: number; tape: string; offset: number}> = ({file, at, x, y, rot, tape, offset}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const s = pop(frame, at, fps, 10);
	if (frame < at) return null;
	const edge = 10;
	return (
		<div style={{position: 'absolute', left: x, top: y, width: 380, height: 520, transform: `scale(${1.4 - 0.4 * s}) rotate(${rot + 14 * (1 - s)}deg)`, opacity: clamp(s * 2)}}>
			<div style={{position: 'absolute', inset: 0, filter: `drop-shadow(${edge}px 0 0 #fff) drop-shadow(-${edge}px 0 0 #fff) drop-shadow(0 ${edge}px 0 #fff) drop-shadow(0 -${edge}px 0 #fff) drop-shadow(0 18px 24px rgba(20,24,58,0.35))`}}>
				<Live file={file} clip="Cheer" w={380} h={520} offset={offset} rot={0.2} />
			</div>
			<div style={{position: 'absolute', left: '50%', top: 24, width: 200, height: 56, transform: `translateX(-50%) rotate(${-rot * 2}deg)`, background: `repeating-linear-gradient(90deg, ${tape} 0 14px, rgba(255,255,255,0.8) 14px 28px)`, opacity: 0.9, clipPath: torn(at, 6, 5)}} />
		</div>
	);
};

/** The level-up board (frame 0 = it slams in), torn away again at `leave`. */
export const LevelUp: React.FC<{leave: number}> = ({leave}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const inn = spring({frame, fps, config: {damping: 14, stiffness: 170, mass: 0.8}});
	const out = spring({frame: frame - leave, fps, config: {damping: 20, stiffness: 140}});
	const y = (1 - inn) * -2100 - out * 2300;
	const lines = ['> +2 SEATS  (12 → 14)', '> NEW DRINK: MATCHA LATTE', '> 2 STUDY VOUCHERS'];
	const typed = Math.max(0, Math.floor((frame - 50) * 1.6));
	let left = typed;
	const star = pop(frame, 22, fps, 9);
	return (
		<AbsoluteFill style={{transform: `translateY(${y}px) rotate(${out * -4}deg)`}}>
			<div style={{position: 'absolute', left: -40, top: -40, width: 1160, height: 2000, clipPath: torn(77, 1.2, 18), background: C.lime, overflow: 'hidden'}}>
				<AbsoluteFill style={{backgroundImage: 'linear-gradient(rgba(30,42,120,0.18) 2px, transparent 2px), linear-gradient(90deg, rgba(30,42,120,0.18) 2px, transparent 2px)', backgroundSize: '60px 60px'}} />
				<div style={{position: 'absolute', right: -60, top: 1340, width: 520, height: 520, borderRadius: '50%', backgroundImage: `radial-gradient(${C.navy} 26%, transparent 28%)`, backgroundSize: '20px 20px', opacity: 0.35}} />
				<div style={{position: 'absolute', left: -20, top: 120, width: 700, height: 220, background: C.klein, transform: 'rotate(-5deg)', clipPath: torn(5, 3, 10)}} />
			</div>
			{/* the word, cut out letter by letter */}
			<div style={{position: 'absolute', left: 70, top: 170, display: 'flex', gap: 10}}>
				{LETTERS.map((l, i) => {
					const s = pop(frame, 8 + i * 3, fps, 9);
					return (
						<div key={i} style={{width: 176, height: 206, background: l.bg, border: `4px solid ${C.navy}`, boxShadow: `6px 6px 0 ${C.navy}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `rotate(${l.rot}deg) scale(${s})`, fontFamily: l.font, fontSize: l.size, fontStyle: l.italic ? 'italic' : 'normal', color: l.fg, lineHeight: 1}}>{l.ch}</div>
					);
				})}
			</div>
			<div style={{position: 'absolute', left: 120, top: 400, fontFamily: F.black, fontStyle: 'italic', fontSize: 230, lineHeight: 1, background: CHROME, WebkitBackgroundClip: 'text', color: 'transparent', WebkitTextStroke: `6px ${C.navy}`, transform: `scale(${pop(frame, 26, fps, 8)})`, transformOrigin: '20% 50%', filter: `drop-shadow(10px 10px 0 ${C.navy})`}}>UP!</div>
			{/* the new level on a chrome star */}
			<div style={{position: 'absolute', left: 690, top: 360, width: 330, height: 330, transform: `scale(${star}) rotate(${(1 - star) * 120 + Math.sin(frame / 18) * 5}deg)`}}>
				<div style={{position: 'absolute', inset: -10, clipPath: STAR, background: C.navy}} />
				<div style={{position: 'absolute', inset: 6, clipPath: STAR, background: CHROME}} />
				<div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.black, fontSize: 120, color: C.navy}}>8</div>
			</div>
			<StickerFigure file="characters/Bbaekko.gltf" at={30} x={40} y={700} rot={-7} tape={C.pink} offset={0} />
			<StickerFigure file="characters/MochaLatte.gltf" at={38} x={600} y={740} rot={6} tape={C.klein} offset={11} />
			<Sparkle x={560} y={780} size={80} chrome phase={0} />
			<Sparkle x={980} y={1240} size={50} color={C.pink} phase={20} />
			{/* unlocks, typed out */}
			<Win x={70} y={1310} w={940} h={330} title="UNLOCKED.LOG" style={{transform: `translateY(${(1 - pop(frame, 44, fps, 14)) * 600}px)`}}>
				<div style={{padding: '24px 30px', fontFamily: F.mono, fontWeight: 700, fontSize: 34, color: C.navy, lineHeight: 1.6}}>
					{lines.map((ln) => {
						const shown = ln.slice(0, Math.max(0, left));
						left -= ln.length;
						return <div key={ln} style={{minHeight: 54}}>{shown}{shown.length > 0 && shown.length < ln.length ? '▌' : ''}</div>;
					})}
				</div>
			</Win>
			<Barcode x={74} y={1690} w={260} h={50} seed={9} />
			<div style={{position: 'absolute', left: 360, top: 1700, fontFamily: F.pixel, fontSize: 20, color: C.navy, opacity: Math.floor(frame / 10) % 2 ? 1 : 0.2}}>PRESS ✦ TO CONTINUE</div>
		</AbsoluteFill>
	);
};

/** One white flash frame on a hit. */
export const Flash: React.FC<{at: number}> = ({at}) => {
	const frame = useCurrentFrame();
	const o = interpolate(frame, [at, at + 1, at + 5], [0, 0.85, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return <AbsoluteFill style={{background: C.cream, opacity: o, pointerEvents: 'none'}} />;
};
