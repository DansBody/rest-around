// Canvas textures for the room: the gridded floor and the Y2K wall posters, drawn in code.
import * as THREE from 'three';
import {C} from './style';

function tex(c: HTMLCanvasElement, repeat?: [number, number]) {
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	if (repeat) {
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.repeat.set(...repeat);
	}
	return t;
}

/** One floor tile (2 world units): cream with a navy hairline grid, a heavier line on the tile edge. */
export function floorTile(base = C.cream, line = C.navy, lime = false) {
	const c = document.createElement('canvas');
	c.width = c.height = 256;
	const g = c.getContext('2d')!;
	g.fillStyle = lime ? C.lime : base;
	g.fillRect(0, 0, 256, 256);
	g.strokeStyle = line;
	g.globalAlpha = 0.18;
	g.lineWidth = 2;
	for (let i = 1; i < 4; i++) {
		g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke();
		g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke();
	}
	g.globalAlpha = 0.55;
	g.lineWidth = 5;
	g.strokeRect(0, 0, 256, 256);
	return c;
}

export function floorTexture(tiles: number, lime = false) {
	return tex(floorTile(C.cream, C.navy, lime), [tiles, tiles]);
}

export function pavingTexture(repeat: [number, number]) {
	return tex(floorTile('#E4DDCB', C.navy), repeat);
}

/** The road: Klein blue with cream dashes down the middle (u along the road). */
export function roadTexture(len: number) {
	const c = document.createElement('canvas');
	c.width = 256; c.height = 256;
	const g = c.getContext('2d')!;
	g.fillStyle = C.klein; g.fillRect(0, 0, 256, 256);
	g.fillStyle = C.cream; g.fillRect(118, 20, 20, 120);
	g.globalAlpha = 0.12; g.fillStyle = '#000';
	for (let i = 0; i < 400; i++) g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
	return tex(c, [1, len]);
}

const title = (g: CanvasRenderingContext2D, w: number, label: string) => {
	g.fillStyle = C.navy; g.fillRect(0, 0, w, 64);
	g.fillStyle = C.cream; g.font = 'bold 30px monospace'; g.fillText(label, 24, 43);
	[C.lime, C.pink, C.cream].forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(w - 40 - i * 34, 32, 11, 0, Math.PI * 2); g.fill(); });
};

const sparkle = (g: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) => {
	g.fillStyle = col; g.beginPath();
	g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r);
	g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
};

/** Wall poster: the menu as an old OS window. */
export function menuPoster() {
	const c = document.createElement('canvas');
	c.width = 512; c.height = 384;
	const g = c.getContext('2d')!;
	g.fillStyle = C.cream; g.fillRect(0, 0, 512, 384);
	title(g, 512, 'MENU.TXT');
	g.strokeStyle = C.navy; g.lineWidth = 8; g.strokeRect(4, 4, 504, 376);
	const rows = [['LATTE', '4.50'], ['MOCHA', '5.00'], ['MATCHA', '5.20'], ['CROISSANT', '3.80']];
	g.font = 'bold 34px monospace';
	rows.forEach(([n, p], i) => {
		g.fillStyle = C.navy; g.fillText(n, 34, 124 + i * 62);
		g.fillText(p, 380, 124 + i * 62);
		g.fillStyle = C.klein; g.fillRect(34, 136 + i * 62, 440, 3);
	});
	sparkle(g, 470, 330, 26, C.klein);
	return tex(c);
}

/** Wall poster: a big sparkle and the café name, millennium style. */
export function starPoster() {
	const c = document.createElement('canvas');
	c.width = 320; c.height = 448;
	const g = c.getContext('2d')!;
	g.fillStyle = C.klein; g.fillRect(0, 0, 320, 448);
	sparkle(g, 160, 170, 110, C.cream);
	sparkle(g, 250, 70, 26, C.lime);
	g.fillStyle = C.cream; g.font = 'italic bold 46px sans-serif'; g.fillText('REFILL', 40, 340);
	g.fillStyle = C.lime; g.font = 'italic bold 46px sans-serif'; g.fillText('2000', 40, 392);
	g.fillStyle = C.cream;
	for (let i = 0; i < 28; i++) g.fillRect(40 + i * 8, 412, i % 3 ? 3 : 5, 20);
	return tex(c);
}

/** Door: Klein blue panel with a porthole and a sparkle. */
export function doorTexture() {
	const c = document.createElement('canvas');
	c.width = 256; c.height = 512;
	const g = c.getContext('2d')!;
	g.fillStyle = C.klein; g.fillRect(0, 0, 256, 512);
	g.strokeStyle = C.navy; g.lineWidth = 12; g.strokeRect(6, 6, 244, 500);
	g.fillStyle = C.cream; g.beginPath(); g.arc(128, 150, 58, 0, Math.PI * 2); g.fill();
	g.strokeStyle = '#B9C0CC'; g.lineWidth = 12; g.stroke();
	sparkle(g, 128, 360, 40, C.lime);
	return tex(c);
}
