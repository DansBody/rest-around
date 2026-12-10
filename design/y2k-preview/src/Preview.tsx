// Refillit in Y2K collage: 12 s of the real café (game models in three.js) with the proposed UI.
// 0 the block drops onto the paper · 40 a guest walks in · 112 a bill is paid · 150 STAFF.EXE, a staff
// member is fed · 236 LEVEL UP board · 340 back to the café.
import React from 'react';
import {AbsoluteFill, Sequence, interpolate, useCurrentFrame} from 'remotion';
import {SceneCanvas} from './SceneCanvas';
import {CafeScene} from './Scene';
import {P, PaperScene, PixelKind} from './PaperScene';
import {FOV, H, VIEW, W} from './camera';
import {Board, CoinPop, Dialog, Hud, RoundSticker, Tape} from './UI';
import {ROAST} from './ChromeDock';
import {Flash, LevelUp, StaffWindow} from './Panels';
import {Dock, DockKind} from './Docks';

export const DURATION = 360;
const STAFF = 150;
const LEVEL = 236;

export const Preview: React.FC<{paper?: boolean; dock?: DockKind; bare?: boolean; pixel?: PixelKind; close?: boolean; mid?: boolean; lowres?: number}> = ({paper, dock = 'chrome', bare, pixel, close, mid, lowres}) => {
	if (mid) {
		// a slightly closer default: the room's floor fills the width, the block's corners run off the edges
		VIEW.dist = 64;
		VIEW.target = [8.2, -1.4, 8.2];
	}
	if (close) {
		VIEW.dist = 34;
		VIEW.target = [8.4, 0.6, 9.4];
	}
	const frame = useCurrentFrame();
	const coins = Math.round(interpolate(frame, [112, 126], [1250, 1280], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}));
	const active = frame >= STAFF && frame < STAFF + 80 ? 'staff' : 'build';
	return (
		<AbsoluteFill>
			<Board colors={paper ? [P.pink, P.lemon, P.sky, P.mint] : undefined} />
			<SceneCanvas paper={paper} pixel={pixel} lowres={lowres} />
			<Tape />
			<RoundSticker x={910} y={600} at={40} text="OPEN" sub="24 / 7" bg={C_PINK} />
			<Dialog at={46} until={104} world={[2.6, 3.6, 6.4]} title="SYSTEM" text="NEW GUEST" />
			<CoinPop at={112} world={[7, 2.4, 9]} text="+30" />
			<Hud coins={coins} active={active} dock={dock === 'chrome'} theme={dock === 'liquid' ? {ink: ROAST.espresso, drop: ROAST.crema, bar: ROAST.espresso, bg: ROAST.foam, text: ROAST.espresso, chip: ROAST.espresso} : undefined} />
			{dock !== 'chrome' && !bare ? (
				<Sequence from={120}>
					<Dock kind={dock} active="staff" />
				</Sequence>
			) : null}
			{bare ? null : (
			<>
			<Sequence from={STAFF} durationInFrames={92}>
				<StaffWindow close={74} />
			</Sequence>
			<Sequence from={LEVEL} durationInFrames={DURATION - LEVEL}>
				<LevelUp leave={96} />
			</Sequence>
			<Flash at={LEVEL + 2} />
			</>
			)}
		</AbsoluteFill>
	);
};

const C_PINK = '#FF5FA2';

/** The liquid-chrome dock switching tabs over a settled café: STAFF, then MENU, then SHOP. */
export const DockClip: React.FC = () => (
	<AbsoluteFill>
		<Sequence from={-140}>
			<Preview paper dock="liquid" bare />
		</Sequence>
		{(['staff', 'menu', 'shop'] as const).map((t, i) => (
			<Sequence key={t} from={i * 60} durationInFrames={60}>
				<Dock kind="liquid" active={t} />
			</Sequence>
		))}
	</AbsoluteFill>
);
