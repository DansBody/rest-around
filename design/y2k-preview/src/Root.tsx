import React from 'react';
import {Composition, Still} from 'remotion';
import {Preview, DURATION, DockClip} from './Preview';
import {KaleidoScreen} from './Kaleido';
import {Cutout} from './Cutout';
import {StreetTest} from './StreetTest';
import {CollageScreen} from './KCollage';
import {Bake, CELLS} from './Bake';
import {DollSvg, DOLL_FRAMES} from './DollSvg';

export const RemotionRoot: React.FC = () => (
	<>
		<Composition id="Preview" component={Preview} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
		<Composition id="Paper" component={Preview} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{paper: true}} />
		{(['sticker', 'slash', 'wheel', 'liquid'] as const).map((k) => (
			<Composition key={k} id={`Dock-${k}`} component={Preview} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{paper: true, dock: k}} />
		))}
		<Composition id="DockClip" component={DockClip} durationInFrames={180} fps={30} width={1080} height={1920} />
		{(['latte', 'onyx', 'ice'] as const).map((k) => (
			<Composition key={k} id={`OS-${k}`} component={KaleidoScreen} durationInFrames={120} fps={30} width={1080} height={1920} defaultProps={{theme: k}} />
		))}
		<Composition id="OS-latte-idle" component={KaleidoScreen} durationInFrames={120} fps={30} width={1080} height={1920} defaultProps={{theme: 'latte', idle: true}} />
		<Composition id="CutoutMocha" component={Cutout} durationInFrames={60} fps={30} width={600} height={800} defaultProps={{file: 'characters/MochaLatte.gltf', clip: 'Cheer'}} />
		<Composition id="CutoutBbaekko" component={Cutout} durationInFrames={60} fps={30} width={600} height={800} defaultProps={{file: 'characters/Bbaekko.gltf', clip: 'Hit'}} />
		<Composition id="Collage-idle" component={CollageScreen} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{idle: true}} />
		<Composition id="Collage-staff" component={CollageScreen} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{idle: false}} />
		{(['denim', 'coral', 'crema'] as const).map((k) => (
			<Composition key={k} id={`Collage-${k}`} component={CollageScreen} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{idle: false, ink: k}} />
		))}
		<Composition id="Bake" component={Bake} durationInFrames={CELLS.length} fps={30} width={960} height={960} defaultProps={{file: 'characters/MochaLatte.gltf'}} />
		{(['plain', 'sticker', 'chunky'] as const).map((k) => (
			<Composition key={k} id={`Pixel-${k}`} component={Preview} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{paper: true, pixel: k, dock: 'liquid', bare: true}} />
		))}
		<Composition id="Bake48" component={Bake} durationInFrames={CELLS.length} fps={30} width={480} height={480} defaultProps={{file: 'characters/MochaLatte.gltf', grid: {canvas: 48, ppu: 18, ground: 44}}} />
		{(['plain', 'sticker', 'chunky'] as const).map((k) => (
			<Composition key={k} id={`PixelClose-${k}`} component={Preview} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{paper: true, pixel: k, dock: 'liquid', bare: true, close: true}} />
		))}
		<Composition id="PaperClose" component={Preview} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{paper: true, dock: 'liquid', bare: true, close: true}} />
		<Composition id="Bake64" component={Bake} durationInFrames={CELLS.length} fps={30} width={640} height={640} defaultProps={{file: 'characters/MochaLatte.gltf', grid: {canvas: 64, ppu: 24, ground: 58}}} />
		{(['sticker', 'mid'] as const).map((k) => (
			<Composition key={k} id={`Mid-${k}`} component={Preview} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{paper: true, pixel: k, dock: 'liquid', bare: true, mid: true}} />
		))}
		<Composition id="Scene-smooth" component={Preview} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{paper: true, pixel: 'mid', dock: 'liquid', bare: true, mid: true}} />
		<Composition id="Scene-pixel" component={Preview} durationInFrames={DURATION} fps={30} width={1080} height={1920} defaultProps={{paper: true, pixel: 'mid', dock: 'liquid', bare: true, mid: true, lowres: 2.4}} />
		<Composition id="Final-idle" component={CollageScreen} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{idle: true, pixel: 'mid', lowres: 2.4, mid: true}} />
		<Composition id="Final-staff" component={CollageScreen} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{idle: false, pixel: 'mid', lowres: 2.4, mid: true}} />
		<Composition id="Final-idle-noedge" component={CollageScreen} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{idle: true, pixel: 'mid', lowres: 2.4, mid: true, edge: false}} />
		<Composition id="Street" component={StreetTest} durationInFrames={90} fps={30} width={1080} height={1920} />
		<Composition id="StreetUnlock" component={StreetTest} durationInFrames={150} fps={30} width={1080} height={1920} defaultProps={{unlockAt: 40}} />
		<Composition id="DollSvgWalk" component={DollSvg} durationInFrames={DOLL_FRAMES} fps={10} width={512} height={896} />
		<Still id="Frame" component={Preview} width={1080} height={1920} />
	</>
);
