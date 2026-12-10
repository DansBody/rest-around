// Palette and type for the Refillit Y2K preview: style #9 (cream, navy, Klein blue, chrome, four-point stars)
// pushed toward collage with a lime and a hot-pink accent.
import {loadFont as archivoBlack} from '@remotion/google-fonts/ArchivoBlack';
import {loadFont as michroma} from '@remotion/google-fonts/Michroma';
import {loadFont as spaceMono} from '@remotion/google-fonts/SpaceMono';
import {loadFont as rubikMono} from '@remotion/google-fonts/RubikMonoOne';
import {loadFont as dmSerif} from '@remotion/google-fonts/DMSerifDisplay';
import {loadFont as pressStart} from '@remotion/google-fonts/PressStart2P';
import {loadFont as pacifico} from '@remotion/google-fonts/Pacifico';

export const C = {
	paper: '#F3EEE2',
	cream: '#EDE6D6',
	navy: '#1E2A78',
	klein: '#0033CC',
	lime: '#DCF763',
	pink: '#FF5FA2',
	lilac: '#C9B8F5',
	ink: '#14183A',
	silver: '#C9CED6',
	white: '#FFFFFF',
};

export const F = {
	black: archivoBlack().fontFamily,
	wide: michroma().fontFamily,
	mono: spaceMono('normal', {weights: ['400', '700']}).fontFamily,
	rubik: rubikMono().fontFamily,
	serif: dmSerif('italic').fontFamily,
	pixel: pressStart().fontFamily,
	script: pacifico().fontFamily,
};

/** Seeded random, so every frame draws the same torn edges and scatter. */
export const rng = (seed: number) => () => {
	seed = (seed * 16807) % 2147483647;
	return (seed - 1) / 2147483646;
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Jagged clip-path for torn paper; `amp` is how deep the tears go (percent). */
export function torn(seed: number, amp = 2.2, steps = 14): string {
	const r = rng(seed);
	const pts: string[] = [];
	for (let i = 0; i <= steps; i++) pts.push(`${(i / steps) * 100}% ${r() * amp}%`);
	for (let i = 1; i <= steps; i++) pts.push(`${100 - r() * amp}% ${(i / steps) * 100}%`);
	for (let i = steps - 1; i >= 0; i--) pts.push(`${(i / steps) * 100}% ${100 - r() * amp}%`);
	for (let i = steps - 1; i >= 1; i--) pts.push(`${r() * amp}% ${(i / steps) * 100}%`);
	return `polygon(${pts.join(',')})`;
}

/** Four-point sparkle as a clip-path. */
export const STAR = 'polygon(50% 0, 58% 42%, 100% 50%, 58% 58%, 50% 100%, 42% 58%, 0 50%, 42% 42%)';

/** Brushed chrome fill. */
export const CHROME = 'linear-gradient(160deg, #FFFFFF 0%, #DADDE3 22%, #8C93A3 48%, #F4F6FA 62%, #6E7686 100%)';
