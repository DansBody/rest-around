// Refillit OS on the 2D overlay (the canvas over the café): the same plates, ink and type as the windows in os.css, for
// what is drawn over the scene — tags over heads, name plates, bars, bubbles, floating numbers.
// The pixel font is drawn on a 12-px grid (Cubic 11: 100 units a pixel, 1200 to the em), so sizes snap to whole
// multiples of half of it and stay crisp on 1× and 2× screens; it has one weight, so no bold is ever asked of it.
export const PIXEL_FONT = "'Refillit Pixel','PingFang TC','Noto Sans TC','Microsoft JhengHei',monospace";
export const LCD_FONT = "'Refillit LCD','Refillit Pixel',monospace";

export const OS = {
  ink: '#1F2A4A', denim: '#3F5DAA', denim2: '#6A84C8', coral: '#E5664A', coral2: '#F2B7A8',
  field: '#FFFFFF', frame: '#E6ECF5', paper: '#F4EFE6', ice: '#B8CBF0', lo: '#9AABC9',
  drop: 'rgba(31,42,74,0.26)',
};

/** The pixel font at about `px` CSS pixels, snapped to a crisp size (a multiple of 6, never under 12). */
export function pixFont(px) { return `${Math.max(12, Math.round(px / 6) * 6)}px ${PIXEL_FONT}`; }
/** The LCD digits at about `px` (VT323 draws its own pixels at any whole size). */
export function lcdFont(px) { return `${Math.max(10, Math.round(px))}px ${LCD_FONT}`; }

/**
 * A plate: a square window body with a 2-px ink outline and a hard drop shadow (os.css --os-drop), on whole pixels.
 * `o.fill` the body, `o.line` the outline (null: none), `o.drop` the shadow's offset (0: none), `o.dropColor`.
 */
export function plate(ctx, x, y, w, h, o = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const lw = o.lw ?? 2, drop = o.drop ?? 3;
  if (drop) { ctx.fillStyle = o.dropColor || OS.drop; ctx.fillRect(x + drop, y + drop, w, h); }
  if (o.line !== null) { ctx.fillStyle = o.line || OS.ink; ctx.fillRect(x - lw, y - lw, w + lw * 2, h + lw * 2); }
  ctx.fillStyle = o.fill || OS.field;
  ctx.fillRect(x, y, w, h);
}

/**
 * A stepped pixel tail hanging from a plate whose body ends at `by`, centred on `x`: `n` rows, each a step narrower,
 * outlined in ink. The first row covers the plate's own outline, so the two read as one shape.
 */
export function tail(ctx, x, by, n, fill, line = OS.ink, step = 2) {
  x = Math.round(x); by = Math.round(by);
  for (let i = 0; i < n; i++) {
    const half = (n - i) * step, yy = by + i * step;
    ctx.fillStyle = line; ctx.fillRect(x - half - 2, yy, half * 2 + 4, step + 2);
    ctx.fillStyle = fill; ctx.fillRect(x - half, yy - (i ? 0 : 2), half * 2, step + (i ? 0 : 2));
  }
}
