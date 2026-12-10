// Test for the "street being recovered" idea: the café in the middle, the neighbours in three states
// (Neighbors.tsx), and a clip of the flower shop being recovered with a Refillit OS progress strip.
import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {SceneCanvas} from './SceneCanvas';
import {VIEW} from './camera';
import {B, KWin, PX, THEMES, Theme} from './Kaleido';

const T: Theme = {...THEMES.ice, accent: '#E5664A', bar: '#E5664A', barStripe: '#F2937D', flag: '#E5664A', menuHi: '#3F5DAA', ink: '#1F2A4A'};

/** "RECOVERING FLOWER_SHOP.DAT" with a block progress bar, then RESTORED (an event: coral). */
const Recover: React.FC<{at: number}> = ({at}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	if (frame < at - 4) return null;
	const pop = spring({frame: frame - at + 4, fps, config: {damping: 12, stiffness: 200, mass: 0.6}});
	const p = interpolate(frame, [at, at + 40], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const done = p >= 1;
	const blocks = 16;
	return (
		<KWin t={T} x={150} y={1450} w={780} h={190} title={done ? 'RESTORED ✦' : 'Refillit OS'} flag={done} rot={-2} at={at - 4}>
			<div style={{padding: '16px 22px', transform: `scale(${0.9 + 0.1 * pop})`}}>
				<div style={{fontFamily: "'Courier New', monospace", fontSize: 28, color: T.ink, marginBottom: 12}}>
					{done ? 'flower_shop.dat — open for business' : 'recovering flower_shop.dat …'}
				</div>
				<div style={{display: 'flex', gap: 5, padding: 5, border: `${B}px solid ${T.ink}`, background: '#fff', width: 'fit-content'}}>
					{Array.from({length: blocks}, (_, i) => (
						<div key={i} style={{width: 34, height: 24, background: i < Math.round(p * blocks) ? (done ? '#E5664A' : '#3F5DAA') : 'rgba(31,42,74,0.08)'}} />
					))}
					<div style={{fontFamily: PX.lcd, fontSize: 30, color: T.ink, marginLeft: 10, lineHeight: '24px'}}>{Math.round(p * 100)}%</div>
				</div>
			</div>
		</KWin>
	);
};

export const StreetTest: React.FC<{unlockAt?: number}> = ({unlockAt}) => {
	VIEW.dist = 150;
	VIEW.target = [5, -2, -4];
	return (
		<AbsoluteFill style={{background: '#F4EFE6'}}>
			<AbsoluteFill style={{backgroundImage: 'linear-gradient(rgba(63,93,170,0.07) 2px, transparent 2px), linear-gradient(90deg, rgba(63,93,170,0.07) 2px, transparent 2px)', backgroundSize: '60px 60px'}} />
			<SceneCanvas paper pixel="mid" lowres={2.4} street unlockAt={unlockAt} />
			{unlockAt !== undefined ? <Recover at={unlockAt} /> : null}
		</AbsoluteFill>
	);
};
