// Three takes on the bottom menu, Y2K × Persona "out of the frame": whatever is selected breaks out of its bar.
//  sticker  a taped paper strip of die-cut stickers; the chosen one peels up, its name in ransom letters
//  slash    a Persona-style slanted slab; the chosen tab's name bursts out huge, the partner cuts in
//  wheel    a Y2K click wheel rising from the bottom edge; the partner pops out of its LCD centre
import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {C, CHROME, F, STAR, torn} from './style';
import {Figure} from './Scene';
import {Icon} from './UI';
import {P} from './PaperScene';
import {LiquidDock} from './ChromeDock';

export type DockKind = 'chrome' | 'sticker' | 'slash' | 'wheel' | 'liquid';
const TABS = ['build', 'staff', 'menu', 'rank', 'shop', 'gear'];
const NAMES: Record<string, string> = {build: 'BUILD', staff: 'STAFF', menu: 'MENU', rank: 'RANK', shop: 'SHOP', gear: 'SETUP'};
const pop = (frame: number, at: number, fps: number, damping = 11) => spring({frame: frame - at, fps, config: {damping, stiffness: 190, mass: 0.6}});

/** The partner, live, as a white-edged cut-out. */
const Partner: React.FC<{w: number; h: number; clip?: string; edge?: number; bust?: boolean}> = ({w, h, clip = 'Cheer', edge = 9, bust = true}) => (
	<div style={{width: w, height: h, filter: `drop-shadow(${edge}px 0 0 #fff) drop-shadow(-${edge}px 0 0 #fff) drop-shadow(0 ${edge}px 0 #fff) drop-shadow(0 -${edge}px 0 #fff) drop-shadow(0 12px 18px rgba(20,24,58,0.3))`}}>
		<ThreeCanvas width={w} height={h} gl={{alpha: true, antialias: true, preserveDrawingBuffer: true}} camera={{fov: 24}}>
			<Figure file="characters/MochaLatte.gltf" clip={clip} rot={-0.35} eye={bust ? [-0.6, 1.7, 4.6] : [-1.2, 1.5, 7.4]} look={bust ? [0, 1.2, 0] : [0, 0.95, 0]} fov={24} />
		</ThreeCanvas>
	</div>
);

/** A word cut from a magazine, every letter its own scrap. */
const Ransom: React.FC<{text: string; size: number; at: number; tilt?: number}> = ({text, size, at, tilt = -6}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const looks = [
		{bg: C.klein, fg: C.cream, font: F.black},
		{bg: '#fff', fg: C.navy, font: F.serif, italic: true},
		{bg: C.pink, fg: '#fff', font: F.rubik},
		{bg: P.lemon, fg: C.navy, font: F.black},
		{bg: C.navy, fg: C.lime, font: F.pixel},
	];
	return (
		<div style={{display: 'flex', gap: 4, transform: `rotate(${tilt}deg)`}}>
			{[...text].map((ch, i) => {
				const l = looks[(i * 3 + text.length) % looks.length];
				const s = pop(frame, at + i * 2, fps, 9);
				const r = ((i * 37) % 13) - 6;
				return (
					<div key={i} style={{background: l.bg, color: l.fg, fontFamily: l.font, fontStyle: l.italic ? 'italic' : 'normal', fontSize: l.font === F.pixel ? size * 0.62 : size, lineHeight: 1, padding: `${size * 0.1}px ${size * 0.14}px`, border: `3px solid ${C.navy}`, boxShadow: `4px 4px 0 ${C.navy}`, transform: `rotate(${r}deg) scale(${s}) translateY(${(i % 2) * 6}px)`}}>
						{ch}
					</div>
				);
			})}
		</div>
	);
};

// ---------------------------------------------------------------- A: sticker strip
const StickerDock: React.FC<{active: string}> = ({active}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const colours = [P.lemon, P.sky, P.peach, P.mint, P.lilac, P.butter];
	const lift = pop(frame, 4, fps, 10);
	return (
		<AbsoluteFill>
			{/* the paper strip, taped down at both ends */}
			<div style={{position: 'absolute', left: -40, top: 1610, width: 1160, height: 330, transform: 'rotate(-2.5deg)', background: '#F1DDBA', clipPath: torn(51, 3, 18), boxShadow: '0 -4px 0 rgba(0,0,0,0.04)'}}>
				<AbsoluteFill style={{backgroundImage: 'linear-gradient(rgba(122,78,45,0.12) 2px, transparent 2px), linear-gradient(90deg, rgba(122,78,45,0.12) 2px, transparent 2px)', backgroundSize: '36px 36px'}} />
			</div>
			{[[-10, 1620, -24, C.pink], [960, 1580, 18, C.klein]].map(([x, y, r, c], i) => (
				<div key={i} style={{position: 'absolute', left: x as number, top: y as number, width: 170, height: 52, transform: `rotate(${r}deg)`, background: `repeating-linear-gradient(90deg, ${c} 0 14px, rgba(255,255,255,0.8) 14px 28px)`, opacity: 0.9, clipPath: torn(i + 3, 6, 5)}} />
			))}
			{TABS.map((t, i) => {
				const on = t === active;
				const x = 52 + i * 140;
				const rot = on ? -9 : [5, -4, 3, -6, 4, -3][i];
				const s = on ? 1 + 0.38 * lift : 1;
				const up = on ? -86 * lift : 0;
				return (
					<div key={t} style={{position: 'absolute', left: x, top: 1690 + i * -6 + up, width: 118, height: 118, transform: `rotate(${rot}deg) scale(${s})`, zIndex: on ? 3 : 1}}>
						<div style={{width: '100%', height: '100%', borderRadius: t === 'gear' || t === 'rank' ? 59 : 26, background: colours[i], border: '9px solid #fff', boxShadow: on ? '0 22px 28px rgba(20,24,58,0.35)' : '0 6px 10px rgba(20,24,58,0.22)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
							<Icon name={t} size={54} color={P.espresso} />
						</div>
						{on ? <div style={{position: 'absolute', right: -14, top: -14, width: 34, height: 34, clipPath: STAR, background: C.pink}} /> : null}
					</div>
				);
			})}
			{/* the chosen tab's name, cut from a magazine, breaking out above the strip */}
			<div style={{position: 'absolute', left: 150, top: 1470}}>
				<Ransom text={NAMES[active]} size={64} at={8} />
			</div>
			{/* the partner peeks over the strip, cut off by the screen edge */}
			<div style={{position: 'absolute', left: 880, top: 1420, transform: 'rotate(8deg)', zIndex: 0}}>
				<Partner w={260} h={300} clip="Talk" />
			</div>
		</AbsoluteFill>
	);
};

// ---------------------------------------------------------------- B: Persona slash
const SlashDock: React.FC<{active: string}> = ({active}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const burst = pop(frame, 4, fps, 12);
	const word = NAMES[active];
	return (
		<AbsoluteFill>
			{/* partner cut-in: speed lines behind, bursting out over the slab */}
			<div style={{position: 'absolute', left: 560, top: 1260, width: 620, height: 620, transform: `scale(${burst})`, background: `repeating-conic-gradient(${C.pink} 0 6deg, transparent 6deg 14deg)`, WebkitMask: 'radial-gradient(circle, #000 30%, transparent 68%)', opacity: 0.9}} />
			<div style={{position: 'absolute', left: 640, top: 1290, transform: `translateX(${(1 - burst) * 300}px) rotate(-6deg)`}}>
				<Partner w={430} h={480} clip="Cheer" edge={10} />
			</div>
			{/* layered slabs */}
			<div style={{position: 'absolute', left: -80, top: 1660, width: 1260, height: 340, background: C.pink, transform: 'rotate(-7deg)', transformOrigin: '0 0'}} />
			<div style={{position: 'absolute', left: -80, top: 1695, width: 1260, height: 340, background: C.navy, transform: 'rotate(-7deg)', transformOrigin: '0 0'}} />
			{TABS.map((t, i) => {
				const on = t === active;
				const x = 40 + i * 165;
				const y = 1770 - i * 20.5;
				return (
					<div key={t} style={{position: 'absolute', left: x, top: y - (on ? 24 : 0), width: on ? 150 : 120, height: on ? 120 : 96, transform: `rotate(-7deg) skewX(-14deg) scale(${on ? 1 + 0.12 * burst : 1})`, background: on ? C.lime : C.cream, border: `4px solid ${on ? '#fff' : C.cream}`, boxShadow: on ? `8px 8px 0 ${C.pink}` : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: on ? 3 : 1}}>
						<div style={{transform: 'skewX(14deg)'}}><Icon name={t} size={on ? 62 : 50} /></div>
					</div>
				);
			})}
			{/* the chosen name, huge, breaking out of the slab */}
			<div style={{position: 'absolute', left: 30, top: 1430, transform: `rotate(-7deg) scale(${0.6 + 0.4 * burst})`, transformOrigin: '0 100%'}}>
				{[...word].map((ch, i) => (
					<span key={i} style={{display: 'inline-block', fontFamily: F.black, fontStyle: 'italic', fontSize: i === 0 ? 220 : 150 + ((i * 29) % 40), lineHeight: 1, color: i % 2 ? '#fff' : C.lime, WebkitTextStroke: `6px ${C.navy}`, textShadow: `10px 10px 0 ${C.pink}`, transform: `translateY(${(i % 2) * 18}px) rotate(${((i * 13) % 9) - 4}deg)`, marginRight: -6}}>
						{ch}
					</span>
				))}
			</div>
		</AbsoluteFill>
	);
};

// ---------------------------------------------------------------- C: click wheel
const WheelDock: React.FC<{active: string}> = ({active}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const s = pop(frame, 4, fps, 12);
	const cx = 540, cy = 1985, R = 380;
	const ai = TABS.indexOf(active);
	// six slots on the upper half circle, left to right
	const ang = (i: number) => Math.PI + (Math.PI * (i + 0.5)) / TABS.length;
	const wedge = (i: number) => {
		const a0 = ang(i) - Math.PI / 12, a1 = ang(i) + Math.PI / 12;
		const p = (a: number, r: number) => `${50 + (Math.cos(a) * r) / 8}% ${50 + (Math.sin(a) * r) / 8}%`;
		return `polygon(50% 50%, ${p(a0, 400)}, ${p((a0 + a1) / 2, 400)}, ${p(a1, 400)})`;
	};
	return (
		<AbsoluteFill>
			{/* the partner leans out from behind the wheel's shoulder */}
			<div style={{position: 'absolute', left: cx + 120, top: cy - R - 250 + (1 - s) * 220, transform: 'rotate(12deg)'}}>
				<Partner w={300} h={340} clip="Cheer" />
			</div>
			{/* chrome wheel */}
			<div style={{position: 'absolute', left: cx - R, top: cy - R, width: R * 2, height: R * 2, borderRadius: '50%', background: CHROME, border: `5px solid ${C.navy}`, boxShadow: `0 -10px 0 ${C.navy}`}} />
			<div style={{position: 'absolute', left: cx - R + 26, top: cy - R + 26, width: R * 2 - 52, height: R * 2 - 52, borderRadius: '50%', background: `linear-gradient(180deg, #FFFFFF, ${P.butter})`, border: `3px solid ${C.navy}`}} />
			{/* the chosen slot lit lime */}
			<div style={{position: 'absolute', left: cx - R + 26, top: cy - R + 26, width: R * 2 - 52, height: R * 2 - 52, borderRadius: '50%', background: C.lime, clipPath: wedge(ai), opacity: s}} />
			{TABS.map((t, i) => {
				const a = ang(i), r = R - 92;
				const on = i === ai;
				return (
					<div key={t} style={{position: 'absolute', left: cx + Math.cos(a) * r - 40, top: cy + Math.sin(a) * r - 40, width: 80, height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${on ? 1 + 0.25 * s : 1})`}}>
						<Icon name={t} size={56} />
					</div>
				);
			})}
			{/* LCD centre with the partner popping out of it */}
			<div style={{position: 'absolute', left: cx - 150, top: cy - 150, width: 300, height: 300, borderRadius: '50%', background: `linear-gradient(180deg, #E8FF7A, ${C.lime})`, border: `5px solid ${C.navy}`, boxShadow: 'inset 0 6px 14px rgba(20,24,58,0.35)'}} />
			<div style={{position: 'absolute', left: cx - 110, top: cy - 120, width: 220, textAlign: 'center'}}>
				<div style={{fontFamily: F.pixel, fontSize: 26, color: C.ink}}>{NAMES[active]}</div>
				<div style={{fontFamily: F.pixel, fontSize: 12, color: C.ink, opacity: 0.6, marginTop: 10}}>✦ 2 / 5 ON SHIFT</div>
			</div>
			{/* a little track tag, Y2K player style */}
			<div style={{position: 'absolute', left: 40, top: 1640, transform: 'rotate(-5deg)', background: C.navy, color: C.lime, fontFamily: F.pixel, fontSize: 16, padding: '12px 16px', border: `3px solid ${C.lime}`, borderRadius: 10}}>
				TRACK 0{ai + 1} ▶ {NAMES[active]}
			</div>
		</AbsoluteFill>
	);
};

export const Dock: React.FC<{kind: DockKind; active: string}> = ({kind, active}) =>
	kind === 'sticker' ? <StickerDock active={active} /> : kind === 'slash' ? <SlashDock active={active} /> : kind === 'wheel' ? <WheelDock active={active} /> : kind === 'liquid' ? <LiquidDock active={active} /> : null;
