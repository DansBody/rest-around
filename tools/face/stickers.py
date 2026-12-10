"""Cut a gpt-image sticker sheet (3 x 2 die-cut busts of one guest on a flat grey ground, design/characters/stickers/
<key>_sheet.png) into the atlas the counter shows (proto/matcha/guestface.js): six 512 px cells in the same order
(calm, blink, doubtful, interested, happy, too much), the grey ground and the white die-cut border made
transparent, every bust at one scale,
centred, standing on the cell's bottom edge.

    python tools/face/stickers.py xiaoxing citizen ...     (no keys: every sheet in the folder)
"""
import glob
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

SRC, OUT, C = 'design/characters/stickers/', 'assets/faces/stickers/', 512


def cut(key):
    im = Image.open(f'{SRC}{key}_sheet.png').convert('RGB')
    a = np.asarray(im).astype(float)
    h, w, _ = a.shape
    corners = np.concatenate([a[:8, :8].reshape(-1, 3), a[:8, -8:].reshape(-1, 3), a[-8:, :8].reshape(-1, 3), a[-8:, -8:].reshape(-1, 3)])
    bg = np.median(corners, 0)
    fg = np.linalg.norm(a - bg, axis=2) > 22
    fg = ndimage.binary_opening(fg, iterations=2)
    lab, n = ndimage.label(fg)
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    keep = np.argsort(sizes)[::-1][:6] + 1
    assert len(keep) == 6 and sizes[keep[-1] - 1] > 0.02 * h * w / 6, f'{key}: expected six stickers, found {n} blobs'
    boxes = []
    lum = a.min(axis=2)
    for i in keep:
        m = ndimage.binary_fill_holes(lab == i)
        # no die-cut: the white border (and the shadow under it) goes, the character alone is left, a paper standee
        # in the shop (2026-12-10: a sticker on top of the view clashed with it)
        d = ndimage.distance_transform_edt(m)
        m &= ~((lum > 200) & (d < 26))
        m = ndimage.binary_opening(m, iterations=2)
        lab2, n2 = ndimage.label(m)
        if n2 > 1:
            m = lab2 == (np.argmax(ndimage.sum(m, lab2, range(1, n2 + 1))) + 1)
        m = ndimage.binary_erosion(ndimage.binary_fill_holes(m), iterations=1)
        ys, xs = np.nonzero(m)
        boxes.append((ys.min(), ys.max() + 1, xs.min(), xs.max() + 1, m))
    # reading order: two rows by the boxes' middles, then left to right
    mid = np.median([(b[0] + b[1]) / 2 for b in boxes])
    boxes.sort(key=lambda b: ((b[0] + b[1]) / 2 > mid, b[2]))
    s = 0.94 * C / max(max(b[1] - b[0], b[3] - b[2]) for b in boxes)
    atlas = Image.new('RGBA', (C * 3, C * 2))
    for i, (y0, y1, x0, x1, m) in enumerate(boxes):
        alpha = ndimage.gaussian_filter(m[y0:y1, x0:x1].astype(float), 0.8)
        rgba = np.dstack([a[y0:y1, x0:x1], np.clip(alpha * 255, 0, 255)]).astype(np.uint8)
        t = Image.fromarray(rgba, 'RGBA')
        t = t.resize((max(1, round(t.width * s)), max(1, round(t.height * s))), Image.LANCZOS)
        atlas.alpha_composite(t, ((i % 3) * C + (C - t.width) // 2, (i // 3) * C + C - t.height - 4))
    os.makedirs(OUT, exist_ok=True)
    atlas.save(f'{OUT}{key}.webp', quality=88, method=6)
    heads(key, boxes, a)
    pv = Image.new('RGBA', atlas.size, (90, 110, 140, 255)); pv.alpha_composite(atlas)
    pv.convert('RGB').resize((768, 512)).save(f'{SRC}{key}_atlas_preview.jpg', quality=85)
    print(f'{OUT}{key}.webp')


def heads(key, boxes, a, HC=192):
    """The small head stickers for the docked say line (when the camera can't see the guest): each cell's head and a
    little of the shoulders, rounded off below, with a white die-cut border and a soft shadow, six HC px cells in the
    atlas order (<key>_head.webp)."""
    W = max(b[3] - b[2] for b in boxes)
    tiles = []
    for y0, y1, x0, x1, m in boxes:
        h, w = y1 - y0, x1 - x0
        yy, xx = np.mgrid[0:h, 0:w]
        cut = (yy < 0.42 * h) | (((xx - w / 2) / (0.47 * w)) ** 2 + ((yy - 0.42 * h) / (0.27 * h)) ** 2 < 1)
        mk = m[y0:y1, x0:x1] & cut
        ys, xs = np.nonzero(mk)
        mk = mk[:ys.max() + 1]
        rgb = a[y0:y0 + mk.shape[0], x0:x1]
        r = max(4, round(0.03 * W))
        pad = r * 3
        mk = np.pad(mk, pad); rgb = np.pad(rgb, ((pad, pad), (pad, pad), (0, 0)))
        border = ndimage.binary_dilation(mk, iterations=r)
        border = ndimage.gaussian_filter(border.astype(float), 0.8)
        shadow = ndimage.shift(ndimage.gaussian_filter(border, 3), (r * 0.6, 0)) * 0.35
        face = ndimage.gaussian_filter(mk.astype(float), 0.7)[..., None]
        out = np.zeros(mk.shape + (4,))
        out[..., :3] = 0.09 * 255; out[..., 3] = shadow * 255                     # espresso-ish shadow
        bw = border[..., None]                                                # white border over it
        out[..., :3] = out[..., :3] * (1 - bw) + 255 * bw; out[..., 3] = np.maximum(out[..., 3], border * 255)
        out[..., :3] = out[..., :3] * (1 - face) + rgb * face                 # the head on top
        tiles.append(Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA'))
    s = 0.96 * HC / max(max(t.size) for t in tiles)
    atlas = Image.new('RGBA', (HC * 3, HC * 2))
    for i, t in enumerate(tiles):
        t = t.resize((round(t.width * s), round(t.height * s)), Image.LANCZOS)
        atlas.alpha_composite(t, ((i % 3) * HC + (HC - t.width) // 2, (i // 3) * HC + (HC - t.height) // 2))
    atlas.save(f'{OUT}{key}_head.webp', quality=90, method=6)
    pv = Image.new('RGBA', atlas.size, (90, 110, 140, 255)); pv.alpha_composite(atlas)
    pv.convert('RGB').save(f'{SRC}{key}_head_preview.jpg', quality=88)


keys = sys.argv[1:] or [os.path.basename(p)[:-10] for p in glob.glob(f'{SRC}*_sheet.png')]
for k in keys:
    cut(k)
