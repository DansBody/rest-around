// Placing a worn accessory by hand, shared by the paper doll's fine-tuning (ui/paperdoll.js): a button that repeats
// while held and the nudge itself. Every item starts fitted automatically (src/wear.js); only the player's nudges
// are stored on top, in look.wear[slot]. (The old wardrobe card that lived here is gone: the paper doll dresses.)
import { h } from '../util.js';
import { WEAR_LIMITS } from '../data.js';

export const SLOT_NAME = { head: 'Head', face: 'Face', neck: 'Neck', back: 'On back', hand: 'In hand' };
const STEP = 0.02;          // world units per nudge

/** A button that repeats while held (a tap is one step). */
export function holdBtn(sel, label, title, step) {
  let timer = null;
  const stop = () => { clearTimeout(timer); clearInterval(timer); timer = null; };
  const b = h(sel, { title, 'aria-label': title, type: 'button' }, label);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); step(); timer = setTimeout(() => { timer = setInterval(step, 60); }, 350); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); step(); } });
  return b;
}

/**
 * Nudge a worn accessory's offset (an entry of look.wear) one step, in place. Left/right follow the screen: the
 * preview's nearest quarter turn `yaw`, so a tap never moves diagonally.
 */
export function nudgeWear(e, yaw, dx, dy, dz) {
  const L = WEAR_LIMITS, clampP = (v) => Math.max(-L.p, Math.min(L.p, v));
  const q = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);
  const p = e.p || [0, 0, 0];
  e.p = [clampP(p[0] + dx * Math.cos(q) * STEP), clampP(p[1] + dy * STEP), clampP(p[2] + (dx * Math.sin(q) + dz) * STEP)].map((v) => +v.toFixed(3));
}
