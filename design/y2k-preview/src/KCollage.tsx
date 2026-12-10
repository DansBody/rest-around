// Refillit OS, Iced Latte theme turned Klein-blue collage: the Mac OS 8 windows set free on a board of orbit lines,
// halftone panels, circles, pigeons and typewriter notes; windows sit at angles and glitch in slices now and then,
// and a halftone cut-out of the partner breaks out of the staff window.
import React from 'react';
import {AbsoluteFill, Img, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {SceneCanvas} from './SceneCanvas';
import {VIEW} from './camera';
import type {PixelKind} from './PaperScene';
import {P, PaperScene} from './PaperScene';
import {FOV, H, W} from './camera';
import {rng, STAR, torn} from './style';
import {Live} from './Panels';
import {B, Bar, Field, Hand, KButton, KWin, OnOff, PX, Pix, THEMES, Theme, bevel} from './Kaleido';

/** Ink sets for the collage: a main ink (blue, at different strengths), `alt` for what is happening (events, alerts,
 *  money; coral in the chosen set) and `deco` for the second colour of the decoration. */
export const INKS = {
	klein: {klein: '#1530E6', deep: '#0B1A9E', lilac: '#B9BEF5', grey: '#8C8C94', light: '#ECECEF', paper: '#F6F6F7', black: '#111114', alt: '#1530E6', deco: '#1530E6', stripe: '#4F67FF', ink: '#101A4A', grid: 'rgba(21,48,230,0.06)'},
	denim: {klein: '#4560A8', deep: '#2C3F78', lilac: '#C6CDE4', grey: '#9A968F', light: '#ECE8E0', paper: '#F5F1EA', black: '#1E1C1A', alt: '#4560A8', deco: '#4560A8', stripe: '#6E86C6', ink: '#1F2A4A', grid: 'rgba(69,96,168,0.07)'},
	coral: {klein: '#3F5DAA', deep: '#2A3F7A', lilac: '#F6CDBF', grey: '#9A9590', light: '#EEE8E1', paper: '#F4EFE6', black: '#1E1C1A', alt: '#E5664A', deco: '#3F5DAA', stripe: '#6A84C8', ink: '#1F2A4A', grid: 'rgba(63,93,170,0.07)'},
	crema: {klein: '#4A63A6', deep: '#2E3F72', lilac: '#E9D6B8', grey: '#A39A8E', light: '#EFE7DA', paper: '#F5EFE4', black: '#2A1D16', alt: '#C4873F', deco: '#C4873F', stripe: '#7088C4', ink: '#22283F', grid: 'rgba(74,99,166,0.07)'},
};
export type InkName = keyof typeof INKS;
// Module-level so every piece below reads the current ink; set once per render by CollageScreen (one screen per tab).
let K = INKS.klein;
let T: Theme = THEMES.ice;
function useInk(name: InkName) {
	K = INKS[name];
	T = {...THEMES.ice, accent: K.klein, bar: K.klein, barStripe: K.stripe, flag: K.klein, knob: K.lilac, menuHi: K.klein, ink: K.ink};
}
const MONO = "'Courier New', monospace";
const pop = (frame: number, at: number, fps: number, damping = 12) => spring({frame: frame - at, fps, config: {damping, stiffness: 200, mass: 0.6}});

// ---------------------------------------------------------------- collage pieces
/** Thin orbit lines over the whole screen: big tilted ellipses and a few straight cuts, turning slowly. */
const Orbits: React.FC = () => {
	const frame = useCurrentFrame();
	const e = (cx: number, cy: number, rx: number, ry: number, rot: number, speed: number, w = 2) => (
		<ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={K.klein} strokeWidth={w} transform={`rotate(${rot + frame * speed} ${cx} ${cy})`} opacity={0.55} />
	);
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
			{e(540, 760, 620, 240, -24, 0.05)}
			{e(300, 300, 280, 90, 18, -0.08)}
			{e(860, 1500, 360, 120, -12, 0.06, 3)}
			<circle cx={540} cy={980} r={700} fill="none" stroke={K.klein} strokeWidth={1.5} opacity={0.45} />
			<line x1={0} y1={420} x2={1080} y2={1160} stroke={K.klein} strokeWidth={1.5} opacity={0.6} />
			<line x1={1080} y1={260} x2={160} y2={1920} stroke={K.klein} strokeWidth={1.5} opacity={0.5} />
			<line x1={70} y1={0} x2={70} y2={1920} stroke={K.klein} strokeWidth={1.5} opacity={0.6} />
		</svg>
	);
};

const Halftone: React.FC<{x: number; y: number; w: number; h: number; dot?: number; color?: string; outline?: boolean; rot?: number}> = ({x, y, w, h, dot = 16, color = K.klein, outline = true, rot = 0}) => (
	<div style={{position: 'absolute', left: x, top: y, width: w, height: h, transform: `rotate(${rot}deg)`, backgroundImage: `radial-gradient(${color} 30%, transparent 32%)`, backgroundSize: `${dot}px ${dot}px`, border: outline ? `3px solid ${color}` : 'none'}} />
);

/** A pigeon in flight, as a flat silhouette. */
const Dove: React.FC<{x: number; y: number; s: number; rot: number; fill?: string; phase?: number; flip?: boolean}> = ({x, y, s, rot, fill = '#FFFFFF', phase = 0, flip}) => {
	const frame = useCurrentFrame();
	const drift = Math.sin((frame + phase) / 18) * 8;
	const flap = 1 + 0.12 * Math.sin((frame + phase) / 4);
	return (
		<svg width={100 * s} height={70 * s} viewBox="0 0 100 70" style={{position: 'absolute', left: x, top: y + drift, transform: `rotate(${rot}deg) scaleX(${flip ? -1 : 1}) scaleY(${flap})`, filter: `drop-shadow(3px 3px 0 ${K.klein})`}}>
			<path d="M6 40 C18 33 29 33 37 37 C39 25 45 11 60 1 C58 15 56 25 52 35 C62 29 77 27 94 29 C82 38 67 44 55 46 C49 54 41 58 31 58 L18 67 L21 56 C14 54 8 48 6 40 Z" fill={fill} />
		</svg>
	);
};

const StarDisc: React.FC<{x: number; y: number; r: number}> = ({x, y, r}) => {
	const frame = useCurrentFrame();
	return (
		<div style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', background: K.grey}}>
			<div style={{position: 'absolute', inset: r * 0.28, clipPath: STAR, background: '#FFFFFF', transform: `rotate(${Math.sin(frame / 30) * 10}deg)`}} />
		</div>
	);
};

const XDisc: React.FC<{x: number; y: number; r: number}> = ({x, y, r}) => (
	<div style={{position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', background: '#FFFFFF', border: `3px solid ${K.deco}`, overflow: 'hidden', fontFamily: MONO, fontSize: 18, color: K.deco, lineHeight: '22px', letterSpacing: 6, wordBreak: 'break-all', padding: 8}}>
		{'×'.repeat(80)}
	</div>
);

/** Typewritten note on a scrap of paper. */
const Note: React.FC<{x: number; y: number; w: number; lines: string[]; rot?: number; blue?: boolean}> = ({x, y, w, lines, rot = 0, blue}) => (
	<div style={{position: 'absolute', left: x, top: y, width: w, transform: `rotate(${rot}deg)`, background: blue ? K.klein : '#FFFFFF', color: blue ? '#FFFFFF' : K.black, fontFamily: MONO, fontSize: 24, lineHeight: 1.25, padding: '14px 18px', clipPath: blue ? undefined : torn(rot * 13 + 5, 2.2, 10), boxShadow: blue ? 'none' : `6px 6px 0 ${K.deco}`}}>
		{lines.map((l) => (
			<div key={l}>{l}</div>
		))}
	</div>
);

/** Now and then the content tears into horizontal slices that slide sideways, like a bad scan. */
const Glitch: React.FC<{seed: number; children: React.ReactNode; style?: React.CSSProperties}> = ({seed, children, style}) => {
	const frame = useCurrentFrame();
	const r = rng(seed * 97 + Math.floor(frame / 3) * 13 + 1);
	const on = r() < 0.32;
	const slices = on ? [0, 1, 2].map(() => ({top: r() * 85, h: 3 + r() * 10, dx: (r() - 0.5) * 60})) : [];
	return (
		<div style={{position: 'absolute', inset: 0, ...style}}>
			<div style={{position: 'absolute', inset: 0, clipPath: slices.length ? undefined : undefined}}>{children}</div>
			{slices.map((s, i) => (
				<div key={i} style={{position: 'absolute', inset: 0, clipPath: `inset(${s.top}% 0 ${100 - s.top - s.h}% 0)`, transform: `translateX(${s.dx}px)`, background: 'transparent'}}>
					{children}
				</div>
			))}
		</div>
	);
};

/** The partner as a halftone cut-out with a white edge, glitched. */
const HalftoneCutout: React.FC<{src: string; x: number; y: number; w: number; rot: number; at: number}> = ({src, x, y, w, rot, at}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const s = pop(frame, at, fps, 11);
	const h = (w * 800) / 600;
	const url = staticFile(src);
	const img = (
		<div style={{position: 'absolute', inset: 0}}>
			<Img src={url} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', filter: 'grayscale(1) contrast(1.45) brightness(1.05)'}} />
			{/* dot screen over the figure only */}
			<div style={{position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(10,10,20,0.55) 32%, transparent 36%)', backgroundSize: '9px 9px', WebkitMaskImage: `url(${url})`, WebkitMaskSize: '100% 100%', mixBlendMode: 'multiply'}} />
		</div>
	);
	return (
		<div style={{position: 'absolute', left: x, top: y, width: w, height: h, transform: `rotate(${rot}deg) scale(${0.6 + 0.4 * s})`, opacity: Math.min(1, s * 2), filter: `drop-shadow(8px 0 0 #fff) drop-shadow(-8px 0 0 #fff) drop-shadow(0 8px 0 #fff) drop-shadow(0 -8px 0 #fff) drop-shadow(10px 10px 0 ${K.deco})`, zIndex: 6}}>
			<Glitch seed={x}>{img}</Glitch>
		</div>
	);
};

/** Klein strip with white typewriter text across something, like a label stuck on. */
const Strip: React.FC<{x: number; y: number; w: number; text: string; rot?: number; alt?: boolean}> = ({x, y, w, text, rot = 0, alt}) => (
	<div style={{position: 'absolute', left: x, top: y, width: w, transform: `rotate(${rot}deg)`, background: alt ? K.alt : K.klein, color: '#FFFFFF', fontFamily: MONO, fontSize: 22, padding: '8px 16px', whiteSpace: 'nowrap', overflow: 'hidden', zIndex: 7}}>{text}</div>
);

// ---------------------------------------------------------------- board and windows
const Board: React.FC = () => (
	<AbsoluteFill style={{background: K.paper}}>
		<AbsoluteFill style={{backgroundImage: `linear-gradient(${K.grid} 2px, transparent 2px), linear-gradient(90deg, ${K.grid} 2px, transparent 2px)`, backgroundSize: '60px 60px'}} />
		<div style={{position: 'absolute', left: 0, top: 0, width: 64, height: 1920, background: K.klein}} />
		<div style={{position: 'absolute', left: 120, top: 30, width: 380, height: 30, background: '#2B2B30'}} />
		<div style={{position: 'absolute', left: 150, top: 70, width: 360, height: 14, background: K.grey}} />
		<Halftone x={760} y={360} w={300} h={420} dot={18} rot={0} />
		<Halftone x={90} y={1240} w={260} h={300} dot={14} color={K.deco} outline={false} />
		<div style={{position: 'absolute', left: 620, top: 1420, width: 640, height: 640, borderRadius: '50%', background: K.lilac, border: `14px solid ${K.klein}`}} />
	</AbsoluteFill>
);

const CafeWin: React.FC = () => (
	<KWin t={T} x={110} y={112} w={540} h={190} title="SUNNY CAFÉ" flag knob rot={-2} at={2} z={3}>
		<div style={{padding: '18px 22px', display: 'flex', alignItems: 'center', gap: 18}}>
			<div style={{fontFamily: PX.title, fontSize: 30, color: '#fff', background: K.klein, border: `${B}px solid ${T.ink}`, padding: '6px 14px', boxShadow: `4px 4px 0 ${T.ink}`}}>LV 7</div>
			<div>
				<div style={{fontFamily: PX.small, fontSize: 16, color: T.fieldText, marginBottom: 6}}>NEXT LEVEL 81%</div>
				<Bar t={T} value={0.81} w={310} />
			</div>
		</div>
	</KWin>
);

const StatusWin: React.FC = () => (
	<KWin t={T} x={640} y={130} w={410} h={262} title="Status" rot={3} at={5} z={3}>
		<div style={{padding: 14, display: 'flex', flexDirection: 'column', gap: 10}}>
			<Field t={T} icon="coin" text="1,280" w={360} />
			<div style={{display: 'flex', gap: 10}}>
				<Field t={T} icon="star" text="4.2" w={165} />
				<Field t={T} icon="clock" text="14:26" w={185} />
			</div>
		</div>
	</KWin>
);

const Row: React.FC<{y: number; file: string; clip: string; name: string; role: string; energy: number; bat: boolean; run: boolean; offset: number}> = ({y, file, clip, name, role, energy, bat, run, offset}) => (
	<div style={{position: 'absolute', left: 18, top: y, right: 18, height: 262, background: '#FFFFFF', border: `${B}px solid ${T.ink}`, boxShadow: `6px 6px 0 ${K.klein}`, display: 'flex', gap: 18, padding: 14}}>
		<div style={{width: 196, height: 226, background: K.light, border: `${B}px solid ${T.ink}`, position: 'relative', overflow: 'hidden', flexShrink: 0}}>
			<div style={{position: 'absolute', inset: 0, backgroundImage: `radial-gradient(${K.klein}55 28%, transparent 30%)`, backgroundSize: '14px 14px'}} />
			<div style={{position: 'absolute', left: -14, top: 0}}><Live file={file} clip={clip} w={224} h={226} bust offset={offset} /></div>
		</div>
		<div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 9}}>
			<div style={{display: 'flex', alignItems: 'baseline', gap: 12}}>
				<div style={{fontFamily: PX.title, fontSize: 40, color: T.ink, lineHeight: 1}}>{name}</div>
				<div style={{fontFamily: MONO, fontSize: 18, color: K.klein}}>{role}</div>
			</div>
			<div style={{display: 'flex', alignItems: 'center', gap: 10}}>
				<div style={{fontFamily: PX.small, fontSize: 15, color: T.ink, width: 86}}>ENERGY</div>
				<Bar t={T} value={energy} w={300} />
			</div>
			{[['HOME RUN', bat], ['CHASE DOWN', run]].map(([label, on]) => (
				<div key={label as string} style={{display: 'flex', alignItems: 'center', gap: 12}}>
					<div style={{fontFamily: PX.small, fontSize: 15, color: T.ink, width: 140}}>{label as string}</div>
					<OnOff t={T} on={on as boolean} />
				</div>
			))}
		</div>
	</div>
);

const StaffWin: React.FC = () => (
	<KWin t={T} x={70} y={800} w={900} h={720} title="Staff" rot={-1.5} at={8} z={4}>
		<div style={{display: 'flex', gap: 6, padding: '14px 16px 0'}}>
			{['Team', 'Hire', 'Training'].map((l, i) => (
				<div key={l} style={{padding: '8px 26px', fontFamily: PX.title, fontSize: 26, color: i === 0 ? '#fff' : T.ink, background: i === 0 ? K.klein : T.frame, border: `${B}px solid ${T.ink}`, borderBottom: 'none', borderRadius: '12px 12px 0 0', boxShadow: bevel(T)}}>{l}</div>
			))}
		</div>
		<div style={{position: 'absolute', left: 0, right: 0, top: 60, bottom: 0, borderTop: `${B}px solid ${T.ink}`}}>
			<Row y={16} file="characters/Bbaekko.gltf" clip="Talk" name="Bbaekko" role="barista / lv3" energy={0.45} bat run={false} offset={0} />
			<Row y={296} file="characters/MochaLatte.gltf" clip="Idle" name="Mocha Latte" role="server / lv2" energy={0.8} bat={false} run offset={9} />
		</div>
	</KWin>
);

const ControlStrip: React.FC<{active: string; menu: boolean}> = ({active, menu}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const m = pop(frame, 22, fps, 14);
	const tabs = ['build', 'staff', 'menu', 'rank', 'shop', 'gear'];
	return (
		<>
			<div style={{position: 'absolute', left: 64, top: 1730, height: 150, width: 980, background: T.frame, border: `${B}px solid ${T.ink}`, borderLeft: 'none', borderRadius: '0 40px 40px 0', boxShadow: `${bevel(T)}, 10px 10px 0 ${K.klein}`, display: 'flex', alignItems: 'center', padding: '0 0 0 18px', gap: 10, zIndex: 8}}>
				{tabs.map((k) => {
					const on = k === active;
					return (
						<div key={k} style={{width: 126, height: 112, border: `${B}px solid ${T.ink}`, background: on ? K.klein : '#FFFFFF', boxShadow: bevel(T, on), display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative'}}>
							<Pix name={k} px={6} ink={on ? '#FFFFFF' : T.ink} fill={on ? K.lilac : K.klein} />
							<div style={{position: 'absolute', right: 6, bottom: 2, fontSize: 16, color: on ? '#fff' : T.ink}}>▾</div>
						</div>
					);
				})}
				<div style={{marginLeft: 'auto', width: 56, height: '100%', borderLeft: `${B}px solid ${T.ink}`, background: `repeating-linear-gradient(90deg, ${T.lo} 0 3px, #fff 3px 6px)`, borderRadius: '0 36px 36px 0'}} />
			</div>
			{menu ? (
				<div style={{position: 'absolute', left: 210, top: 1700 - 330 * m, width: 380, zIndex: 9, transform: `scaleY(${m}) rotate(2deg)`, transformOrigin: '50% 100%', background: '#FFFFFF', border: `${B}px solid ${T.ink}`, boxShadow: `8px 8px 0 ${K.klein}`}}>
					{['Team', 'Hire…', 'Training', '-', 'Skills On/Off…'].map((it, i) =>
						it === '-' ? (
							<div key={i} style={{height: 3, background: K.light, margin: '6px 0'}} />
						) : (
							<div key={i} style={{padding: '12px 22px', fontFamily: PX.title, fontSize: 30, background: i === 0 ? K.klein : 'transparent', color: i === 0 ? '#fff' : T.ink}}>
								{i === 0 ? '✓ ' : '  '}
								{it}
							</div>
						),
					)}
				</div>
			) : null}
		</>
	);
};

// ---------------------------------------------------------------- events (the event ink)
/** Something happening: a window in the event ink, flag and all. */
const EventWin: React.FC = () => {
	const E: Theme = {...T, flag: K.alt, accent: K.alt, menuHi: K.alt, knob: K.alt, stripeB: '#F2B7A8'};
	return (
		<KWin t={E} x={96} y={470} w={500} h={230} title="TROUBLE!" flag rot={-4} at={20} z={5}>
			<div style={{display: 'flex', gap: 16, padding: '16px 18px', alignItems: 'flex-start'}}>
				<Pix name="cup" px={6} ink={T.ink} fill={K.alt} />
				<div style={{fontFamily: PX.title, fontSize: 26, color: T.ink, lineHeight: 1.2}}>A rude guest walked in. Bbaekko is on it!</div>
			</div>
			<div style={{position: 'absolute', right: 16, bottom: 12}}><KButton t={E} label="Watch" def w={130} /></div>
		</KWin>
	);
};

/** Money in: the bill paid at a table, in the event ink. */
const PaidPop: React.FC<{x: number; y: number}> = ({x, y}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const s = pop(frame, 30, fps, 9);
	return (
		<div style={{position: 'absolute', left: x, top: y - 40 * s, transform: `scale(${s}) rotate(-6deg)`, zIndex: 6, display: 'flex', alignItems: 'center', gap: 10}}>
			<div style={{fontFamily: PX.title, fontSize: 64, color: '#FFFFFF', background: K.alt, border: `${B}px solid ${T.ink}`, padding: '2px 18px', boxShadow: `6px 6px 0 ${T.ink}`}}>+30</div>
			<Pix name="coin" px={6} ink={T.ink} fill={K.alt} />
		</div>
	);
};

// ---------------------------------------------------------------- screens
export const CollageScreen: React.FC<{idle?: boolean; ink?: InkName; pixel?: PixelKind; lowres?: number; mid?: boolean; edge?: boolean}> = ({idle, ink = 'coral', pixel, lowres, mid, edge}) => {
	useInk(ink);
	if (mid) {
		VIEW.dist = 64;
		VIEW.target = [8.2, -1.4, 8.2];
	}
	return (
	<AbsoluteFill>
		<Board />
		<Sequence from={-140}>
			<SceneCanvas paper pixel={pixel} lowres={lowres} edge={edge} />
		</Sequence>
		<Orbits />
		<StarDisc x={600} y={330} r={86} />
		<div style={{position: 'absolute', left: 90, top: 1560, width: 120, height: 120, borderRadius: '50%', background: K.black}} />
		<XDisc x={960} y={1610} r={70} />
		<Dove x={820} y={30} s={1.3} rot={-14} phase={0} />
		<Dove x={20} y={600} s={1.1} rot={10} phase={20} flip fill={K.deco} />
		<Dove x={880} y={1080} s={1.5} rot={-6} phase={40} />
		<Dove x={330} y={1640} s={1.0} rot={20} phase={60} flip />
		<div style={{position: 'absolute', inset: 0}}>
			<Glitch seed={3}>
				<CafeWin />
			</Glitch>
			<Glitch seed={7}>
				<StatusWin />
			</Glitch>
		</div>
		<Strip x={600} y={404} w={470} text="all is brewing well, the bar is still warm…" rot={3} />
		{idle ? (
			<>
				<Note x={92} y={1280} w={460} rot={-3} lines={['No matter how long the line,', 'every cup finds its table.', 'I will brew, I will pour,', 'I will refill.']} />
				<HalftoneCutout src="cutouts/mocha.png" x={640} y={1180} w={360} rot={8} at={10} />
				<PaidPop x={330} y={720} />
				<Strip x={250} y={1650} w={440} text="table 2 paid · +30 coins" rot={-3} alt />
			</>
		) : (
			<>
				<StaffWin />
				<EventWin />
				<HalftoneCutout src="cutouts/mocha.png" x={600} y={560} w={330} rot={10} at={14} />
				<Strip x={90} y={790} w={520} text="2 / 5 on shift · you finally have a reason to stay" rot={-1.5} />
			</>
		)}
		<ControlStrip active={idle ? 'build' : 'staff'} menu={!idle} />
	</AbsoluteFill>
	);
};
