// "Refillit OS": classic Mac OS 8 Appearance themes (Kaleidoscope: Scherzo, Onyx, Ice) as the café UI, over the
// Paper Mario café. Pinstriped title bars, hard 3-px bevels, thick-ringed default buttons, On/Off segments, a
// Control Strip for the bottom menu, pixel icons and the pointing-hand cursor; Scherzo-style flags and knobs that
// stick out of their windows, and windows overlapping like a collage.
import React from 'react';
import {AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {loadFont as pixelify} from '@remotion/google-fonts/PixelifySans';
import {loadFont as silkscreen} from '@remotion/google-fonts/Silkscreen';
import {loadFont as vt323} from '@remotion/google-fonts/VT323';
import {P, PaperScene} from './PaperScene';
import {FOV, H, W} from './camera';
import {Board} from './UI';
import {Live} from './Panels';

export const PX = {title: pixelify().fontFamily, small: silkscreen().fontFamily, lcd: vt323().fontFamily};

// ---------------------------------------------------------------- themes
export type Theme = {
	id: string; name: string;
	ink: string; frame: string; hi: string; lo: string;
	stripeA: string; stripeB: string; titleText: string;
	body: string; field: string; fieldText: string;
	accent: string; accentText: string; bar: string; barStripe?: string;
	flag: string; flagText: string; knob: string; hazard?: boolean; menuHi: string;
};
export const THEMES: Record<string, Theme> = {
	latte: {
		id: 'latte', name: 'Latte Scherzo',
		ink: '#2B1D3F', frame: '#F7C95E', hi: '#FFF1C2', lo: '#C48A2C',
		stripeA: '#FFE39A', stripeB: '#E9B64A', titleText: '#2B1D3F',
		body: '#9FDCC9', field: '#FFFDF6', fieldText: '#2B1D3F',
		accent: '#6E5BD8', accentText: '#FFFFFF', bar: '#6E5BD8', barStripe: '#8E7EF0',
		flag: '#6E5BD8', flagText: '#FFFFFF', knob: '#B04A8C', menuHi: '#6E5BD8',
	},
	onyx: {
		id: 'onyx', name: 'Espresso Onyx',
		ink: '#000000', frame: '#2A201A', hi: '#5A4636', lo: '#0E0907',
		stripeA: '#E2B26A', stripeB: '#1B110C', titleText: '#F4E6CF',
		body: '#3A2C22', field: '#140D0A', fieldText: '#F4E6CF',
		accent: '#E2B26A', accentText: '#1B110C', bar: '#E2B26A', barStripe: '#FFD98F',
		flag: '#E2B26A', flagText: '#1B110C', knob: '#E2B26A', hazard: true, menuHi: '#E2B26A',
	},
	ice: {
		id: 'ice', name: 'Iced Latte',
		ink: '#1F3550', frame: '#E6EEF5', hi: '#FFFFFF', lo: '#9DB2C6',
		stripeA: '#FFFFFF', stripeB: '#C7D6E3', titleText: '#1F3550',
		body: '#F6FAFE', field: '#FFFFFF', fieldText: '#1F3550',
		accent: '#3D86E0', accentText: '#FFFFFF', bar: '#5AA2F0', barStripe: '#8CC2FF',
		flag: '#3D86E0', flagText: '#FFFFFF', knob: '#9FD8FF', menuHi: '#3D86E0',
	},
};

export const B = 3; // one "pixel" of the UI, in screen px
export const bevel = (t: Theme, inset = false) => (inset ? `inset ${B}px ${B}px 0 ${t.lo}, inset -${B}px -${B}px 0 ${t.hi}` : `inset ${B}px ${B}px 0 ${t.hi}, inset -${B}px -${B}px 0 ${t.lo}`);
export const stripes = (t: Theme) =>
	t.hazard
		? `repeating-linear-gradient(-45deg, ${t.stripeA} 0 14px, ${t.stripeB} 14px 28px)`
		: `repeating-linear-gradient(0deg, ${t.stripeA} 0 ${B}px, ${t.stripeB} ${B}px ${B * 2}px)`;
const pop = (frame: number, at: number, fps: number, damping = 12) => spring({frame: frame - at, fps, config: {damping, stiffness: 200, mass: 0.6}});

// ---------------------------------------------------------------- pixel art
const BITMAPS: Record<string, string[]> = {
	build: ['............', '...######...', '..#oooooo#..', '..#oooooo#..', '...######...', '.....##.....', '.....##.....', '.....##.....', '.....##.....', '.....##.....', '....####....', '............'],
	staff: ['............', '...##...##..', '..#oo#.#oo#.', '..#oo#.#oo#.', '...##...##..', '............', '..####.####.', '.#oooo#oooo#', '.#oooo#oooo#', '.#oooo#oooo#', '.##########.', '............'],
	menu: ['...#..#..#..', '....#..#....', '...#..#..#..', '............', '.#########..', '.#ooooooo###', '.#ooooooo#.#', '.#ooooooo###', '..#ooooo#...', '...#####....', '.#########..', '............'],
	rank: ['....####....', '...#oooo#...', '..#oo##oo#..', '..#o#..#o#..', '..#oo##oo#..', '...#oooo#...', '....####....', '...#o##o#...', '..#o#..#o#..', '..##....##..', '............', '............'],
	shop: ['............', '.##########.', '#o#o#o#o#o##', '#oooooooooo#', '.##########.', '.#........#.', '.#.###..#.#.', '.#.#o#..#.#.', '.#.#o#....#.', '.##########.', '............', '............'],
	gear: ['.....##.....', '..##.##.##..', '..#oo##oo#..', '.##o####o##.', '##o##..##o##', '...#....#...', '...#....#...', '##o##..##o##', '.##o####o##.', '..#oo##oo#..', '..##.##.##..', '.....##.....'],
	coin: ['..####..', '.#oooo#.', '#oo##oo#', '#o#oo#o#', '#oo##oo#', '.#oooo#.', '..####..', '........'],
	star: ['....#....', '....#....', '...#o#...', '..#ooo#..', '##ooooo##', '..#ooo#..', '...#o#...', '....#....', '....#....'],
	clock: ['..####..', '.#oooo#.', '#ooo#oo#', '#ooo#oo#', '#ooo##o#', '#oooooo#', '.#oooo#.', '..####..'],
	hand: ['......##........', '.....#oo#.......', '.....#oo#.......', '.....#oo#.......', '.....#oo###.....', '.....#oo#oo##...', '.##..#oo#oo#o#..', '#oo#.#ooooooo#..', '#ooo##ooooooo#..', '.#ooo#ooooooo#..', '..#oooooooooo#..', '..#ooooooooo#...', '...#oooooooo#...', '....#oooooo#....', '.....#ooooo#....', '.....######.....'],
	cup: ['..#.#.#...', '...#.#....', '.#######..', '.#ooooo###', '.#ooooo#.#', '.#ooooo###', '..#ooo#...', '#########.'],
};
export const Pix: React.FC<{name: string; px: number; ink: string; fill: string}> = ({name, px, ink, fill}) => {
	const rows = BITMAPS[name];
	return (
		<svg width={rows[0].length * px} height={rows.length * px} style={{display: 'block', imageRendering: 'pixelated'}} shapeRendering="crispEdges">
			{rows.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x * px} y={y * px} width={px} height={px} fill={c === '#' ? ink : fill} />)))}
		</svg>
	);
};

// ---------------------------------------------------------------- widgets
const TitleBox: React.FC<{t: Theme; size?: number}> = ({t, size = 30}) => (
	<div style={{width: size, height: size, border: `${B}px solid ${t.ink}`, background: t.frame, boxShadow: bevel(t), flexShrink: 0}} />
);

/** A window: frame, pinstriped (or hazard) title bar, inset body. `flag` puts the title on a ribbon that sticks out. */
export const KWin: React.FC<{t: Theme; x: number; y: number; w: number; h: number; title: string; flag?: boolean; knob?: boolean; rot?: number; children?: React.ReactNode; z?: number; at?: number}> = ({t, x, y, w, h, title, flag, knob, rot = 0, children, z = 1, at = 0}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const s = pop(frame, at, fps);
	return (
		<div style={{position: 'absolute', left: x, top: y, width: w, height: h, zIndex: z, transform: `rotate(${rot}deg) scale(${0.85 + 0.15 * s})`, opacity: Math.min(1, s * 2)}}>
			<div style={{position: 'absolute', inset: 0, background: t.frame, border: `${B}px solid ${t.ink}`, boxShadow: `${bevel(t)}, 10px 12px 0 rgba(20,14,30,0.28)`, borderRadius: flag ? '4px 26px 4px 4px' : 4}} />
			<div style={{position: 'absolute', left: 9, right: 9, top: 9, height: 40, background: stripes(t), border: `${B}px solid ${t.ink}`, display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px'}}>
				<TitleBox t={t} />
				<div style={{flex: 1}} />
				{flag ? null : (
					<div style={{background: t.frame, padding: '0 14px', fontFamily: PX.title, fontSize: 26, color: t.titleText, height: '100%', display: 'flex', alignItems: 'center'}}>{title}</div>
				)}
				<div style={{flex: 1}} />
				<TitleBox t={t} />
				<TitleBox t={t} />
			</div>
			<div style={{position: 'absolute', left: 9, right: 9, top: 58, bottom: 9, background: t.body, border: `${B}px solid ${t.ink}`, boxShadow: bevel(t, true), overflow: 'hidden'}}>{children}</div>
			{flag ? (
				<div style={{position: 'absolute', left: 54, top: -30, height: 64, padding: '0 46px 0 22px', background: t.flag, border: `${B}px solid ${t.ink}`, boxShadow: `${bevel({...t, hi: 'rgba(255,255,255,0.45)', lo: 'rgba(0,0,0,0.3)'})}, 6px 6px 0 ${t.ink}`, clipPath: 'polygon(0 0, 100% 0, calc(100% - 22px) 50%, 100% 100%, 0 100%)', display: 'flex', alignItems: 'center', fontFamily: PX.title, fontSize: 34, color: t.flagText, transform: 'rotate(-4deg)'}}>
					{title}
				</div>
			) : null}
			{knob ? <div style={{position: 'absolute', left: -26, top: -26, width: 60, height: 60, borderRadius: 30, background: `radial-gradient(circle at 35% 35%, #FFFFFF 0 10%, ${t.knob} 30%, ${t.ink} 100%)`, border: `${B}px solid ${t.ink}`}} /> : null}
		</div>
	);
};

export const KButton: React.FC<{t: Theme; label: string; def?: boolean; pressed?: boolean; w?: number}> = ({t, label, def, pressed, w = 150}) => (
	<div style={{padding: def ? 6 : 0, border: def ? `${B * 2}px solid ${t.ink}` : 'none', borderRadius: 20, display: 'inline-block'}}>
		<div style={{width: w, height: 56, borderRadius: 14, border: `${B}px solid ${t.ink}`, background: pressed ? t.ink : t.frame, color: pressed ? t.frame : t.titleText, boxShadow: pressed ? 'none' : bevel(t), display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: PX.title, fontSize: 28}}>{label}</div>
	</div>
);

/** On / Off as two segments, the chosen one inverted. */
export const OnOff: React.FC<{t: Theme; on: boolean}> = ({t, on}) => (
	<div style={{display: 'flex', border: `${B}px solid ${t.ink}`, boxShadow: `4px 4px 0 ${t.ink}`}}>
		{['On', 'Off'].map((l) => {
			const sel = (l === 'On') === on;
			return (
				<div key={l} style={{width: 76, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: PX.title, fontSize: 24, background: sel ? (l === 'On' ? t.accent : t.ink) : t.field, color: sel ? (l === 'On' ? t.accentText : '#FFFFFF') : t.fieldText, borderLeft: l === 'Off' ? `${B}px solid ${t.ink}` : 'none'}}>{l}</div>
			);
		})}
	</div>
);

export const Bar: React.FC<{t: Theme; value: number; w: number}> = ({t, value, w}) => (
	<div style={{width: w, height: 28, border: `${B}px solid ${t.ink}`, background: t.field, boxShadow: bevel(t, true), padding: 3}}>
		<div style={{width: `${value * 100}%`, height: '100%', background: t.hazard ? `repeating-linear-gradient(-45deg, ${t.bar} 0 8px, ${t.barStripe} 8px 16px)` : `linear-gradient(180deg, ${t.barStripe}, ${t.bar})`, borderRight: `${B}px solid ${t.ink}`}} />
	</div>
);

export const Field: React.FC<{t: Theme; icon: string; text: string; w: number}> = ({t, icon, text, w}) => (
	<div style={{width: w, height: 58, background: t.field, border: `${B}px solid ${t.ink}`, boxShadow: bevel(t, true), display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px'}}>
		<Pix name={icon} px={4} ink={t.ink} fill={t.accent} />
		<div style={{fontFamily: PX.lcd, fontSize: 48, color: t.fieldText, lineHeight: 1}}>{text}</div>
	</div>
);

export const Hand: React.FC<{x: number; y: number; t: Theme}> = ({x, y, t}) => (
	<div style={{position: 'absolute', left: x, top: y, zIndex: 20, filter: `drop-shadow(3px 3px 0 rgba(0,0,0,0.35))`}}>
		<Pix name="hand" px={4} ink="#000000" fill="#FFFFFF" />
	</div>
);

// ---------------------------------------------------------------- screen parts
const CafeWindow: React.FC<{t: Theme}> = ({t}) => (
	<KWin t={t} x={36} y={92} w={560} h={190} title="SUNNY CAFÉ" flag knob at={2}>
		<div style={{padding: '18px 22px', display: 'flex', alignItems: 'center', gap: 18}}>
			<div style={{fontFamily: PX.title, fontSize: 30, color: t.accentText, background: t.accent, border: `${B}px solid ${t.ink}`, padding: '6px 14px', boxShadow: `4px 4px 0 ${t.ink}`}}>LV 7</div>
			<div>
				<div style={{fontFamily: PX.small, fontSize: 16, color: t.fieldText, marginBottom: 6}}>NEXT LEVEL 81%</div>
				<Bar t={t} value={0.81} w={330} />
			</div>
		</div>
	</KWin>
);

const StatusWindow: React.FC<{t: Theme}> = ({t}) => (
	<KWin t={t} x={624} y={92} w={420} h={262} title="Status" at={5}>
		<div style={{padding: 14, display: 'flex', flexDirection: 'column', gap: 10}}>
			<Field t={t} icon="coin" text="1,280" w={370} />
			<div style={{display: 'flex', gap: 10}}>
				<Field t={t} icon="star" text="4.2" w={170} />
				<Field t={t} icon="clock" text="14:26" w={190} />
			</div>
		</div>
	</KWin>
);

const StaffRow: React.FC<{t: Theme; y: number; file: string; clip: string; name: string; role: string; energy: number; bat: boolean; run: boolean; offset: number}> = ({t, y, file, clip, name, role, energy, bat, run, offset}) => (
	<div style={{position: 'absolute', left: 18, top: y, right: 46, height: 268, background: t.frame, border: `${B}px solid ${t.ink}`, boxShadow: bevel(t), display: 'flex', gap: 18, padding: 14}}>
		<div style={{width: 200, height: 232, background: t.field, border: `${B}px solid ${t.ink}`, boxShadow: bevel(t, true), position: 'relative', overflow: 'hidden', flexShrink: 0}}>
			<div style={{position: 'absolute', inset: 0, backgroundImage: `linear-gradient(${t.lo}55 2px, transparent 2px), linear-gradient(90deg, ${t.lo}55 2px, transparent 2px)`, backgroundSize: '20px 20px'}} />
			<div style={{position: 'absolute', left: -12, top: 0}}><Live file={file} clip={clip} w={224} h={232} bust offset={offset} /></div>
		</div>
		<div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 9}}>
			<div style={{display: 'flex', alignItems: 'baseline', gap: 12}}>
				<div style={{fontFamily: PX.title, fontSize: 40, color: t.titleText, lineHeight: 1}}>{name}</div>
				<div style={{fontFamily: PX.small, fontSize: 16, color: t.titleText, opacity: 0.8}}>{role}</div>
			</div>
			<div style={{display: 'flex', alignItems: 'center', gap: 10}}>
				<div style={{fontFamily: PX.small, fontSize: 15, color: t.titleText, width: 86}}>ENERGY</div>
				<Bar t={t} value={energy} w={300} />
			</div>
			{[['HOME RUN', bat], ['CHASE DOWN', run]].map(([label, on]) => (
				<div key={label as string} style={{display: 'flex', alignItems: 'center', gap: 12}}>
					<div style={{fontFamily: PX.small, fontSize: 15, color: t.titleText, width: 140}}>{label as string}</div>
					<OnOff t={t} on={on as boolean} />
				</div>
			))}
		</div>
	</div>
);

const StaffWindow: React.FC<{t: Theme}> = ({t}) => (
	<KWin t={t} x={34} y={700} w={930} h={760} title="Staff" at={10} z={2}>
		<div style={{display: 'flex', gap: 6, padding: '14px 16px 0'}}>
			{['Team', 'Hire', 'Training'].map((l, i) => (
				<div key={l} style={{padding: '8px 26px', fontFamily: PX.title, fontSize: 26, color: i === 0 ? t.accentText : t.titleText, background: i === 0 ? t.accent : t.frame, border: `${B}px solid ${t.ink}`, borderBottom: 'none', borderRadius: '12px 12px 0 0', boxShadow: bevel(t)}}>{l}</div>
			))}
		</div>
		<div style={{position: 'absolute', left: 0, right: 0, top: 60, bottom: 0, borderTop: `${B}px solid ${t.ink}`}}>
			<StaffRow t={t} y={16} file="characters/Bbaekko.gltf" clip="Talk" name="Bbaekko" role="BARISTA · LV3" energy={0.45} bat run={false} offset={0} />
			<StaffRow t={t} y={300} file="characters/MochaLatte.gltf" clip="Idle" name="Mocha Latte" role="SERVER · LV2" energy={0.8} bat={false} run offset={9} />
			{/* scrollbar */}
			<div style={{position: 'absolute', right: 8, top: 16, width: 30, bottom: 30, border: `${B}px solid ${t.ink}`, background: t.hazard ? stripes(t) : `repeating-linear-gradient(45deg, ${t.field} 0 4px, ${t.lo}66 4px 6px)`}}>
				<div style={{height: 30, background: t.frame, borderBottom: `${B}px solid ${t.ink}`, boxShadow: bevel(t), fontSize: 14, textAlign: 'center', color: t.titleText}}>▲</div>
				<div style={{marginTop: 60, height: 150, background: t.frame, borderTop: `${B}px solid ${t.ink}`, borderBottom: `${B}px solid ${t.ink}`, boxShadow: bevel(t)}} />
			</div>
		</div>
	</KWin>
);

/** A little info window over the staff window, Scherzo-style overlap, with OK under the pointing hand. */
const InfoWindow: React.FC<{t: Theme}> = ({t}) => {
	const frame = useCurrentFrame();
	const pressed = frame % 60 > 40 && frame % 60 < 46;
	return (
		<KWin t={t} x={600} y={560} w={420} h={300} title="Bbaekko.info" rot={3} at={18} z={3}>
			<div style={{padding: '14px 18px', fontFamily: PX.small, fontSize: 16, color: t.fieldText, lineHeight: 1.7}}>
				<div style={{background: t.field, border: `${B}px solid ${t.ink}`, boxShadow: bevel(t, true), padding: '8px 12px', color: t.fieldText}}>
					HOME RUN IS ON.<br />BBAEKKO WILL BAT RUDE GUESTS OUT.
				</div>
				<div style={{display: 'flex', justifyContent: 'flex-end', marginTop: 14}}>
					<KButton t={t} label="OK" def pressed={pressed} w={130} />
				</div>
			</div>
			<Hand x={330} y={200} t={t} />
		</KWin>
	);
};

/** The bottom menu as a Mac OS Control Strip: beveled modules with pop-up arrows, a grip tab at the end, and the
 *  chosen module's menu popping up out of the strip. */
const ControlStrip: React.FC<{t: Theme; active: string; menu?: boolean}> = ({t, active, menu = true}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const m = pop(frame, 24, fps, 14);
	const tabs = ['build', 'staff', 'menu', 'rank', 'shop', 'gear'];
	const items = ['Team', 'Hire…', 'Training', '-', 'Skills On/Off…'];
	return (
		<>
			<div style={{position: 'absolute', left: 0, top: 1720, height: 150, width: 1030, background: t.frame, border: `${B}px solid ${t.ink}`, borderLeft: 'none', borderRadius: '0 40px 40px 0', boxShadow: `${bevel(t)}, 8px 10px 0 rgba(20,14,30,0.3)`, display: 'flex', alignItems: 'center', padding: '0 0 0 22px', gap: 10, zIndex: 4}}>
				{tabs.map((k) => {
					const on = k === active;
					return (
						<div key={k} style={{width: 132, height: 112, border: `${B}px solid ${t.ink}`, background: on ? t.accent : t.body, boxShadow: bevel(t, on), display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative'}}>
							<Pix name={k} px={6} ink={t.ink} fill={on ? '#FFFFFF' : t.accent} />
							<div style={{position: 'absolute', right: 6, bottom: 2, fontSize: 16, color: t.ink}}>▾</div>
						</div>
					);
				})}
				{/* grip tab */}
				<div style={{marginLeft: 'auto', width: 60, height: '100%', borderLeft: `${B}px solid ${t.ink}`, background: t.hazard ? stripes(t) : `repeating-linear-gradient(90deg, ${t.lo} 0 3px, ${t.hi} 3px 6px)`, borderRadius: '0 36px 36px 0'}} />
			</div>
			{/* the chosen module's pop-up menu, out of the strip */}
			{menu ? <div style={{position: 'absolute', left: 150, top: 1700 - 330 * m, width: 380, zIndex: 5, transform: `scaleY(${m})`, transformOrigin: '50% 100%', background: t.field, border: `${B}px solid ${t.ink}`, boxShadow: `8px 8px 0 ${t.ink}`}}>
				{items.map((it, i) =>
					it === '-' ? (
						<div key={i} style={{height: 3, background: t.lo, margin: '6px 0'}} />
					) : (
						<div key={i} style={{padding: '12px 22px', fontFamily: PX.title, fontSize: 30, background: i === 0 ? t.menuHi : 'transparent', color: i === 0 ? t.accentText : t.fieldText, display: 'flex', justifyContent: 'space-between'}}>
							<span>{i === 0 ? '✓ ' : '  '}{it}</span>
							{i === 0 ? <span style={{fontFamily: PX.small, fontSize: 16}}>⌘1</span> : null}
						</div>
					),
				)}
			</div> : null}
		</>
	);
};

/** A classic alert from the café: a pixel cup, a line, OK. */
const Alert: React.FC<{t: Theme}> = ({t}) => (
	<KWin t={t} x={120} y={420} w={500} h={230} title="Alert" rot={-3} at={30} z={1}>
		<div style={{display: 'flex', gap: 18, padding: 18, alignItems: 'flex-start'}}>
			<Pix name="cup" px={7} ink={t.ink} fill={t.accent} />
			<div style={{fontFamily: PX.title, fontSize: 28, color: t.fieldText, lineHeight: 1.2}}>A guest is waiting at table 2!</div>
		</div>
		<div style={{position: 'absolute', right: 18, bottom: 16}}><KButton t={t} label="Go" def w={110} /></div>
	</KWin>
);

// ---------------------------------------------------------------- the screen
export const KaleidoScreen: React.FC<{theme: string; idle?: boolean}> = ({theme, idle}) => {
	const t = THEMES[theme];
	return (
		<AbsoluteFill>
			<Board colors={[P.pink, P.lemon, P.sky, P.mint]} />
			<Sequence from={-140}>
				<ThreeCanvas width={W} height={H} shadows gl={{alpha: true, antialias: true, preserveDrawingBuffer: true}} camera={{fov: FOV, near: 1, far: 400}}>
					<PaperScene />
				</ThreeCanvas>
			</Sequence>
			<CafeWindow t={t} />
			<StatusWindow t={t} />
			{idle ? null : (
				<>
					<Alert t={t} />
					<StaffWindow t={t} />
					<InfoWindow t={t} />
				</>
			)}
			<ControlStrip t={t} active={idle ? 'build' : 'staff'} menu={!idle} />
		</AbsoluteFill>
	);
};
