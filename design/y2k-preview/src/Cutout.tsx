// A character alone on a transparent background, rendered once to a PNG for the collage (public/cutouts/).
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Live} from './Panels';

export const Cutout: React.FC<{file: string; clip: string; offset?: number}> = ({file, clip, offset = 0}) => (
	<AbsoluteFill style={{background: 'transparent'}}>
		<Live file={file} clip={clip} w={600} h={800} offset={offset} rot={-0.25} />
	</AbsoluteFill>
);
