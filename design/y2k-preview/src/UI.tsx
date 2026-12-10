// The Y2K collage layer: paper board behind the café, tape and stickers on top of it, and the game UI
// (café window, LCD readout, chrome dock, system dialogs).
import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, CHROME, F, STAR, clamp, rng, torn} from './style';
import {project} from './camera';

// ---------------------------------------------------------------- small parts
const pop = (frame: number, at: number, fps: number, damping = 12) => spring({frame: frame - at, fps, config: {damping, stiffness: 190, mass: 0.6}});

export const Sparkle: React.FC<{x: number; y: number; size: number; color?: string; phase?: number; chrome?: boolean}> = ({x, y, size, color = C.klein, phase = 0, chrome}) => {
	const frame = useCurrentFrame();
	const tw = 0.75 + 0.25 * Math.sin((frame + phase) / 7);
	return (
		<div
			style={{
				position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size,
				clipPath: STAR, background: chrome ? CHROME : color,
				transform: `scale(${tw}) rotate(${Math.sin((frame + phase) / 30) * 8}deg)`,
			}}
		/>
	);
};

export const Barcode: React.FC<{x: number; y: number; w: number; h: number; color?: string; seed?: number}> = ({x, y, w, h, color = C.navy, seed = 3}) => {
	const r = rng(seed);
	const bars: React.ReactNode[] = [];
	let at = 0;
	while (at < w) {
		const bw = 1 + Math.floor(r() * 4);
		if (r() > 0.35) bars.push(<div key={at} style={{position: 'absolute', left: at, top: 0, width: bw, height: h, background: color}} />);
		at += bw + 1 + Math.floor(r() * 3);
	}
	return <div style={{position: 'absolute', left: x, top: y, width: w, height: h}}>{bars}</div>;
};

/** Seven-segment LCD text: digits, ':' ',' '.' and spaces; unlit segments show faintly like a real LCD. */
const SEG: Record<string, string> = {'0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcfgd', '-': 'g', ' ': ''};
export const SevenSeg: React.FC<{text: string; h: number; on?: string; off?: string}> = ({text, h, on = C.ink, off = 'rgba(20,24,58,0.09)'}) => {
	const w = h * 0.52, t = h * 0.12, sk = 'skewX(-8deg)';
	const seg = (k: string, lit: boolean) => {
		const s: Record<string, React.CSSProperties> = {
			a: {left: t * 0.6, top: 0, width: w - t * 1.2, height: t},
			b: {left: w - t, top: t * 0.55, width: t, height: h / 2 - t * 0.8},
			c: {left: w - t, top: h / 2 + t * 0.25, width: t, height: h / 2 - t * 0.8},
			d: {left: t * 0.6, top: h - t, width: w - t * 1.2, height: t},
			e: {left: 0, top: h / 2 + t * 0.25, width: t, height: h / 2 - t * 0.8},
			f: {left: 0, top: t * 0.55, width: t, height: h / 2 - t * 0.8},
			g: {left: t * 0.6, top: h / 2 - t / 2, width: w - t * 1.2, height: t},
		};
		return <div key={k} style={{position: 'absolute', borderRadius: t / 2, background: lit ? on : off, ...s[k]}} />;
	};
	return (
		<div style={{display: 'flex', alignItems: 'flex-end', gap: h * 0.12, transform: sk}}>
			{[...text].map((ch, i) => {
				if (ch === ':' || ch === '.' || ch === ',')
					return (
						<div key={i} style={{width: t * 1.1, height: h, position: 'relative'}}>
							{ch === ':' ? <div style={{position: 'absolute', top: h * 0.25, width: t, height: t, borderRadius: t, background: on}} /> : null}
							<div style={{position: 'absolute', top: ch === ',' ? h - t : h * 0.68, width: t, height: ch === ',' ? t * 1.6 : t, borderRadius: t, background: on}} />
						</div>
					);
				const lit = SEG[ch] ?? '';
				return <div key={i} style={{width: w, height: h, position: 'relative'}}>{'abcdefg'.split('').map((k) => seg(k, lit.includes(k)))}</div>;
			})}
		</div>
	);
};

/** A retro OS window: navy title bar with dots or window buttons, hard border, offset shadow. */
export const Win: React.FC<{x: number; y: number; w: number; h: number; title: string; children?: React.ReactNode; buttons?: boolean; bg?: string; style?: React.CSSProperties; bar?: string; ink?: string; drop?: string}> = ({x, y, w, h, title, children, buttons, bg = C.cream, style, bar = C.navy, ink = C.navy, drop = C.navy}) => (
	<div style={{position: 'absolute', left: x, top: y, width: w, height: h, background: bg, border: `4px solid ${ink}`, borderRadius: 14, boxShadow: `8px 8px 0 ${drop}`, overflow: 'hidden', ...style}}>
		<div style={{height: 46, background: bar, display: 'flex', alignItems: 'center', padding: '0 16px', gap: 10}}>
			<div style={{fontFamily: F.pixel, fontSize: 15, color: C.cream, letterSpacing: 1, flex: 1}}>✦ {title}</div>
			{buttons
				? ['–', '□', '×'].map((b) => (
						<div key={b} style={{width: 30, height: 28, borderRadius: 6, background: b === '×' ? C.pink : C.cream, color: C.navy, fontFamily: F.black, fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `2px solid ${C.navy}`}}>{b}</div>
					))
				: [C.lime, C.pink, C.cream].map((c) => <div key={c} style={{width: 14, height: 14, borderRadius: 7, background: c}} />)}
		</div>
		{children}
	</div>
);

// ---------------------------------------------------------------- icons (line icons, 3px stroke)
const I: React.FC<{d: React.ReactNode; size?: number; color?: string}> = ({d, size = 54, color = C.navy}) => (
	<svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke={color} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
export const ICONS: Record<string, React.ReactNode> = {
	build: <><path d="M10 38 L28 20" /><path d="M24 10 L38 24 L33 29 L19 15 Z" /></>,
	staff: <><circle cx="18" cy="17" r="6" /><path d="M7 37c1-7 6-10 11-10s10 3 11 10" /><circle cx="33" cy="19" r="5" /><path d="M31 27c5 0 9 3 10 9" /></>,
	menu: <><path d="M14 8v12a4 4 0 0 0 8 0V8" /><path d="M18 8v32" /><path d="M33 40V8c-5 3-6 9-6 15h6" /></>,
	rank: <><circle cx="24" cy="19" r="10" /><path d="M18 28l-4 12 10-5 10 5-4-12" /></>,
	shop: <><path d="M8 18l3-9h26l3 9" /><path d="M8 18c0 4 6 4 8 0 2 4 6 4 8 0 2 4 6 4 8 0 2 4 8 4 8 0" /><path d="M11 24v15h26V24" /><path d="M20 39v-9h8v9" /></>,
	gear: <><circle cx="24" cy="24" r="6" /><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M37 11l-4 4M15 33l-4 4" /></>,
	list: <><path d="M20 14h18M20 24h18M20 34h18" /><path d="M9 14l2 2 4-4M9 24l2 2 4-4M9 34l2 2 4-4" /></>,
	add: <><circle cx="20" cy="17" r="7" /><path d="M7 39c1-8 7-11 13-11 3 0 6 1 8 3" /><path d="M36 26v12M30 32h12" /></>,
	coin: <><circle cx="24" cy="24" r="15" /><path d="M24 16v16M19 20h8a3 3 0 0 1 0 6h-6a3 3 0 0 0 0 6h8" /></>,
};
export const Icon: React.FC<{name: string; size?: number; color?: string}> = ({name, size, color}) => <I d={ICONS[name]} size={size} color={color} />;

// ---------------------------------------------------------------- the paper board behind everything
export const Board: React.FC<{colors?: [string, string, string, string]}> = ({colors = [C.klein, C.lime, C.lilac, C.cream]}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const slide = (at: number) => pop(frame, at, fps, 15);
	const block = (seed: number, x: number, y: number, w: number, h: number, rot: number, bg: string, at: number, from: [number, number], extra?: React.ReactNode) => {
		const s = slide(at);
		return (
			<div style={{position: 'absolute', left: x + from[0] * (1 - s), top: y + from[1] * (1 - s), width: w, height: h, transform: `rotate(${rot}deg)`, clipPath: torn(seed), background: bg, overflow: 'hidden'}}>
				{extra}
			</div>
		);
	};
	const dots = (col: string, size = 18) => <AbsoluteFill style={{backgroundImage: `radial-gradient(${col} 28%, transparent 30%)`, backgroundSize: `${size}px ${size}px`}} />;
	return (
		<AbsoluteFill style={{background: C.paper}}>
			<AbsoluteFill style={{backgroundImage: `linear-gradient(rgba(30,42,120,0.10) 2px, transparent 2px), linear-gradient(90deg, rgba(30,42,120,0.10) 2px, transparent 2px)`, backgroundSize: '54px 54px'}} />
			{block(11, -80, 330, 470, 420, -7, colors[0], 0, [-500, 0], dots('rgba(237,230,214,0.35)', 22))}
			{block(23, 690, 1320, 520, 470, 5, colors[1], 3, [500, 0])}
			{block(37, -60, 1290, 330, 230, 3, colors[2], 6, [-400, 0], dots('rgba(30,42,120,0.18)', 14))}
			{block(41, 760, 300, 380, 260, -4, colors[3], 4, [400, 0], <AbsoluteFill style={{backgroundImage: `repeating-linear-gradient(45deg, rgba(30,42,120,0.16) 0 6px, transparent 6px 22px)`}} />)}
			{/* background lettering, cut from a magazine */}
			<div style={{position: 'absolute', left: 60, top: 1540, fontFamily: F.black, fontSize: 210, fontStyle: 'italic', color: 'transparent', WebkitTextStroke: `4px ${C.navy}`, opacity: 0.22, letterSpacing: -6}}>2000</div>
			<div style={{position: 'absolute', right: 34, top: 840, writingMode: 'vertical-rl', fontFamily: F.wide, fontSize: 30, color: C.navy, opacity: 0.55, letterSpacing: 12}}>REFILLIT · EST. 2026 · ✦</div>
			<Barcode x={64} y={1238} w={180} h={40} seed={7} />
			<div style={{position: 'absolute', left: 64, top: 1284, fontFamily: F.mono, fontSize: 18, color: C.navy}}>RF-0007 / CAFÉ OS</div>
			<Sparkle x={930} y={1240} size={70} chrome phase={10} />
			<Sparkle x={110} y={740} size={46} color={C.lime} phase={30} />
			<Sparkle x={1000} y={760} size={40} color={C.pink} phase={50} />
		</AbsoluteFill>
	);
};

/** Washi tape holding the café block onto the paper, pinned to the block's corners. */
export const Tape: React.FC = () => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const s = pop(frame, 26, fps);
	const piece = (p: [number, number, number], rot: number, stripes: [string, string]) => {
		const q = project(p, frame);
		return (
			<div style={{position: 'absolute', left: q.x - 95, top: q.y - 26, width: 190, height: 52, transform: `rotate(${rot}deg) scale(${s})`, opacity: 0.88, background: `repeating-linear-gradient(90deg, ${stripes[0]} 0 16px, ${stripes[1]} 16px 32px)`, clipPath: torn(rot * 7 + 99, 6, 6), boxShadow: '0 3px 8px rgba(20,24,58,0.2)'}} />
		);
	};
	return (
		<AbsoluteFill>
			{piece([-3, 0, 19], -32, [C.lime, 'rgba(255,255,255,0.8)'])}
			{piece([19, 0, -3], -30, [C.pink, 'rgba(255,255,255,0.8)'])}
		</AbsoluteFill>
	);
};

/** A round die-cut sticker. */
export const RoundSticker: React.FC<{x: number; y: number; at: number; text: string; sub: string; bg: string}> = ({x, y, at, text, sub, bg}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const s = pop(frame, at, fps, 10);
	return (
		<div style={{position: 'absolute', left: x - 90, top: y - 90, width: 180, height: 180, borderRadius: 90, background: bg, border: '10px solid #fff', boxShadow: '0 10px 20px rgba(20,24,58,0.25)', transform: `scale(${s}) rotate(${-12 + 3 * Math.sin(frame / 20)}deg)`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
			<div style={{fontFamily: F.black, fontSize: 44, color: C.cream, fontStyle: 'italic', lineHeight: 1}}>{text}</div>
			<div style={{fontFamily: F.pixel, fontSize: 13, color: C.cream, marginTop: 8}}>{sub}</div>
		</div>
	);
};

// ---------------------------------------------------------------- HUD
export type HudInk = {ink: string; drop: string; bar: string; bg: string; text: string; chip: string};
export const NAVY_INK: HudInk = {ink: C.navy, drop: C.navy, bar: C.navy, bg: C.cream, text: C.navy, chip: C.navy};
export const Hud: React.FC<{coins: number; active: string; dock?: boolean; theme?: HudInk}> = ({coins, active, dock = true, theme = NAVY_INK}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const a = pop(frame, 18, fps), b = pop(frame, 24, fps), c = pop(frame, 30, fps), d = pop(frame, 34, fps);
	const min = 25 + Math.floor(frame / 120);
	const blink = Math.floor(frame / 15) % 2 === 0;
	const coinText = coins.toLocaleString('en-US');
	return (
		<AbsoluteFill>
			{/* café window */}
			<div style={{transform: `translateY(${(1 - a) * -260}px)`}}>
				<Win x={34} y={70} w={510} h={176} title="REFILLIT.CAFE" ink={theme.ink} drop={theme.drop} bar={theme.bar} bg={theme.bg}>
					<div style={{padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 14}}>
						<div style={{fontFamily: F.black, fontStyle: 'italic', fontSize: 50, color: theme.text, letterSpacing: -1, lineHeight: 1}}>SUNNY</div>
						<div style={{fontFamily: F.pixel, fontSize: 18, color: C.lime, background: theme.chip, padding: '9px 12px', borderRadius: 30}}>LV 7</div>
					</div>
					<div style={{position: 'absolute', left: 20, top: 128}}><Barcode x={0} y={0} w={170} h={26} seed={5} color={theme.text} /></div>
					<div style={{position: 'absolute', left: 206, top: 132, fontFamily: F.mono, fontSize: 18, color: theme.text}}>DAY 23 · ✦ 4.2</div>
				</Win>
			</div>
			{/* LCD readout in a chrome bezel */}
			<div style={{position: 'absolute', left: 574, top: 70, width: 472, height: 176, borderRadius: 30, background: CHROME, border: `4px solid ${theme.ink}`, boxShadow: `8px 8px 0 ${theme.drop}`, transform: `translateY(${(1 - b) * -260}px)`, padding: 14}}>
				<div style={{width: '100%', height: '100%', borderRadius: 18, background: `linear-gradient(180deg, #E8FF7A, ${C.lime})`, border: `3px solid ${C.ink}`, boxShadow: 'inset 0 4px 10px rgba(20,24,58,0.35)', padding: '10px 18px', position: 'relative'}}>
					<div style={{display: 'flex', justifyContent: 'space-between', fontFamily: F.pixel, fontSize: 11, color: C.ink, opacity: 0.75}}>
						<span>COINS</span><span>RATE</span><span>TIME</span>
					</div>
					<div style={{display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 12}}>
						<SevenSeg text={coinText} h={48} />
						<div style={{display: 'flex', alignItems: 'center', gap: 4}}>
							<div style={{width: 24, height: 24, clipPath: STAR, background: C.ink}} />
							<SevenSeg text="4.2" h={34} />
						</div>
						<SevenSeg text={blink ? `14:${min}` : `14 ${min}`} h={34} />
					</div>
					<div style={{position: 'absolute', right: 12, bottom: 8, fontFamily: F.pixel, fontSize: 9, color: C.ink, opacity: 0.6}}>RF-2000</div>
				</div>
			</div>
			{/* side buttons */}
			{[{icon: 'list', y: 290, ring: 0.82}, {icon: 'add', y: 420}].map((btn, i) => (
				<div key={btn.icon} style={{position: 'absolute', left: 40, top: btn.y, width: 104, height: 104, borderRadius: 52, background: CHROME, border: `4px solid ${theme.ink}`, boxShadow: `5px 5px 0 ${theme.drop}`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${i ? d : c})`}}>
					{btn.ring ? <div style={{position: 'absolute', inset: 6, borderRadius: '50%', background: `conic-gradient(${C.lime} ${btn.ring * 360}deg, transparent 0)`, WebkitMask: 'radial-gradient(circle, transparent 60%, #000 61%)'}} /> : null}
					<div style={{width: 74, height: 74, borderRadius: 37, background: C.cream, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `2px solid ${C.navy}`}}><Icon name={btn.icon} size={46} /></div>
				</div>
			))}
			{/* dock */}
			{dock ? <div style={{position: 'absolute', left: 34, top: 1736, width: 1012, height: 142, borderRadius: 72, background: CHROME, border: `4px solid ${C.navy}`, boxShadow: `8px 8px 0 ${C.navy}`, transform: `translateY(${(1 - d) * 300}px)`, display: 'flex', alignItems: 'center', justifyContent: 'space-around', padding: '0 26px'}}>
				{['build', 'staff', 'menu', 'rank', 'shop', 'gear'].map((n) => {
					const on = n === active;
					return (
						<div key={n} style={{width: 120, height: 98, borderRadius: 49, display: 'flex', alignItems: 'center', justifyContent: 'center', background: on ? `linear-gradient(180deg, #F0FF9A, ${C.lime})` : 'rgba(237,230,214,0.85)', border: `3px solid ${C.navy}`, boxShadow: on ? `0 0 22px ${C.lime}, inset 0 3px 6px rgba(20,24,58,0.25)` : 'inset 0 -4px 0 rgba(20,24,58,0.15)'}}>
							<Icon name={n} size={52} />
						</div>
					);
				})}
			</div> : null}
		</AbsoluteFill>
	);
};

/** System dialog pinned to a world point, e.g. a guest coming in. */
export const Dialog: React.FC<{at: number; until: number; world: [number, number, number]; title: string; text: string; color?: string}> = ({at, until, world, title, text, color = C.klein}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	if (frame < at || frame > until) return null;
	const s = pop(frame, at, fps, 11) * (1 - clamp((frame - (until - 6)) / 6));
	const q = project(world, frame);
	return (
		<div style={{position: 'absolute', left: q.x - 150, top: q.y - 150, width: 300, transform: `scale(${s})`, transformOrigin: '50% 100%'}}>
			<div style={{background: C.cream, border: `4px solid ${C.navy}`, borderRadius: 12, boxShadow: `6px 6px 0 ${C.navy}`, overflow: 'hidden'}}>
				<div style={{background: color, padding: '7px 12px', fontFamily: F.pixel, fontSize: 12, color: C.cream, display: 'flex', justifyContent: 'space-between'}}><span>{title}</span><span>×</span></div>
				<div style={{padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
					<div style={{fontFamily: F.black, fontStyle: 'italic', fontSize: 30, color: C.navy}}>✦ {text}</div>
					<div style={{fontFamily: F.pixel, fontSize: 12, color: C.navy, border: `3px solid ${C.navy}`, borderRadius: 8, padding: '6px 9px', background: C.lime}}>OK</div>
				</div>
			</div>
			<div style={{width: 0, height: 0, margin: '0 auto', borderLeft: '16px solid transparent', borderRight: '16px solid transparent', borderTop: `20px solid ${C.navy}`}} />
		</div>
	);
};

/** "+30" rising off a table when the bill is paid. */
export const CoinPop: React.FC<{at: number; world: [number, number, number]; text: string}> = ({at, world, text}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	if (frame < at || frame > at + 40) return null;
	const s = pop(frame, at, fps, 9);
	const q = project(world, frame);
	const rise = interpolate(frame, [at, at + 40], [0, -110]);
	const fade = 1 - clamp((frame - at - 28) / 12);
	return (
		<div style={{position: 'absolute', left: q.x - 120, top: q.y - 60 + rise, width: 240, textAlign: 'center', opacity: fade, transform: `scale(${s})`}}>
			<span style={{fontFamily: F.black, fontStyle: 'italic', fontSize: 64, color: C.lime, WebkitTextStroke: `3px ${C.navy}`, textShadow: `5px 5px 0 ${C.navy}`}}>{text}</span>
		</div>
	);
};
