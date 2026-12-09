"""Key a 2x2 face-expression sheet (drawn on chroma green by gpt-image) into a transparent face decal atlas.

    python tools/cast/face_sheet.py <sheet.png> <out.png> [--mouth-up PX] [--size 1024]

Each cell keeps its layout; the mouth band (an area under the nose, the full mouth width) can be lifted, for heads
whose lower face is shorter than the drawing's. Colour is un-mixed from the green so soft blush keeps its own hue.
"""
import argparse
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('sheet'); ap.add_argument('out')
ap.add_argument('--mouth-up', type=float, default=0, help='lift the mouth band, in fractions of a cell')
ap.add_argument('--band', type=float, nargs=4, default=[0.37, 0.67, 0.68, 0.86], help='mouth band x0 x1 y0 y1 (cell fractions)')
ap.add_argument('--size', type=int, default=1024)
a = ap.parse_args()

im = np.asarray(Image.open(a.sheet).convert('RGB')).astype(np.float32) / 255
H, W, _ = im.shape
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# green dominance -> background; a soft ramp keeps anti-aliased ink edges
dom = g - np.maximum(r, b)
alpha = 1 - np.clip((dom - 0.12) / (0.55 - 0.12), 0, 1)
key = np.array([0.0, 1.0, 0.0], np.float32)
fg = (im - (1 - alpha[..., None]) * key) / np.maximum(alpha[..., None], 1e-3)
fg[..., 1] = np.minimum(fg[..., 1], np.maximum(fg[..., 0], fg[..., 2]) * 1.05 + 0.02)   # despill what is left
fg = np.clip(fg, 0, 1)
# blush: the drawing paints it as skin-over-green (yellow-green, not pink with alpha), so un-mixing gives green.
# Anything yellow-green that is neither ink nor the green itself becomes the blush pink, its strength from red.
# a faint edge pixel un-mixes to noise (the green divided by a small alpha): edges are ink, so give them ink
edge = alpha < 0.75
fg[edge] = (0.2, 0.1, 0.08)
blush = (r > 0.24) & (g > b + 0.16) & (g > r * 0.8) & (np.maximum(r, g) > 0.43)
fg[blush] = (0.95, 0.6, 0.55)
alpha = np.where(blush, np.clip((r - 0.1) / 0.8, 0, 1) * 0.5, alpha)
rgba = np.dstack([fg, alpha])
rgba[alpha < 0.04] = 0

out = np.zeros((a.size, a.size, 4), np.float32)
cs = a.size // 2
for cy in range(2):
    for cx in range(2):
        cell = rgba[cy * H // 2:(cy + 1) * H // 2, cx * W // 2:(cx + 1) * W // 2].copy()
        ch, cw = cell.shape[:2]
        if a.mouth_up:
            x0, x1, y0, y1 = int(a.band[0] * cw), int(a.band[1] * cw), int(a.band[2] * ch), int(a.band[3] * ch)
            up = int(round(a.mouth_up * ch))
            band = cell[y0:y1, x0:x1].copy()
            cell[y0:y1, x0:x1] = 0
            dst = cell[y0 - up:y1 - up, x0:x1]
            m = band[..., 3:4]
            dst[:] = band * m + dst * (1 - m)
        # straight colour, bled out into the transparent texels first, then colour and alpha resized apart:
        # nothing is divided by a small alpha, so no edge noise
        col = cell[..., :3].copy(); m = cell[..., 3] > 0.02   # every keyed texel already has a clean colour (ink at the edges)
        for _ in range(16):
            acc = np.zeros_like(col); n = np.zeros(m.shape, np.float32)
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                acc += np.roll(np.roll(col * m[..., None], dy, 0), dx, 1); n += np.roll(np.roll(m, dy, 0), dx, 1)
            fill = (~m) & (n > 0)
            col[fill] = acc[fill] / n[fill][:, None]; m = m | fill
        rs = lambda ch: np.asarray(Image.fromarray(ch.astype(np.float32), 'F').resize((cs, cs), Image.LANCZOS))
        p = np.dstack([rs(col[..., i]) for i in range(3)] + [rs(cell[..., 3])])
        out[cy * cs:(cy + 1) * cs, cx * cs:(cx + 1) * cs] = np.clip(p, 0, 1)
Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA').save(a.out)
print('FACE SHEET', a.out, out.shape)
