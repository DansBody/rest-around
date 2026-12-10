"""Xiaoxing's counter face, drawn flat in code (2026-12-10). Replaces the gpt-image expression sheet (xiaoxing_atlas.py),
whose soft, rendered big-eyed faces sat on the toon model like a pasted photo. Same layout the face shell reads
(proto/matcha/guestface.js): 3 x 2 cells, left to right, top row first: calm, blink, doubt, wow, happy, ugh, each cell
the framing of design/characters/xiaoxing_v2/face/face_ref_front.png.

Style: the c01 designer-toy face. Solid dark eyes with one highlight, short rounded brows, a small mouth, two blush
ovals, no lashes, no nose line, no shading. A feathered skin patch (the model's own skin, sampled from the unlit front
capture) covers the baked Meshy eyes, brows and mouth; the left bang is painted back over the patch's top.

    python tools/face/xiaoxing_flat.py      -> assets/faces/xiaoxing_face_flat.webp (+ a preview on the reference)
"""
import numpy as np
from PIL import Image, ImageDraw

D = 'design/characters/xiaoxing_v2/face/'
OUT = 'assets/faces/xiaoxing_face_flat.webp'
S = 1024                      # drawn at this size per cell, saved at 384
ref = Image.open(D + 'face_ref_front.png').convert('RGB')
R = np.asarray(ref.resize((512, 512))).astype(float)


def samp(p):
    x, y = int(p[0] * 511), int(p[1] * 511)
    return R[y - 6:y + 6, x - 6:x + 6].reshape(-1, 3).mean(0)


SKIN = tuple(int(c) for c in np.mean([samp(p) for p in [(0.22, 0.62), (0.78, 0.62), (0.5, 0.3), (0.35, 0.75), (0.65, 0.75)]], 0))
HAIR = tuple(int(c) for c in samp((0.78, 0.08)))
INK = (43, 26, 20)            # eyes
LINE = (107, 51, 40)          # mouth line
MOUTH = (150, 56, 52)         # inside the mouth
TONGUE = (226, 120, 120)
BLUSH = (236, 128, 122)
WHITE = (255, 252, 246)

# the patch: the face's own skin, found on the reference (skin-coloured pixels, the eyes, brows and mouth inside them
# filled in), kept between the brows' top and the chin, then feathered a little: it follows the jaw and the hairline,
# so no skin is smeared over the hair at the sides
from scipy import ndimage  # noqa: E402
yy, xx = np.mgrid[0:S, 0:S] / (S - 1)
_r = np.asarray(ref.resize((S, S))).astype(float)
_skin = np.linalg.norm(_r - np.array(SKIN), axis=2) < 46
_skin = ndimage.binary_opening(_skin, iterations=3)
_lab, _n = ndimage.label(_skin)
_skin = _lab == _lab[int(0.6 * S), int(0.5 * S)]   # the face's own blob (the cheek under the nose)
def _span(m):   # each row filled from its first to its last face pixel
    out = np.zeros_like(m)
    for i, row in enumerate(m):
        w = np.flatnonzero(row)
        if len(w): out[i, w[0]:w[-1] + 1] = True
    return out


# the eye wings reach the hair, so the eyes aren't holes: fill across rows and down columns (the skin runs above and
# below each eye), then close what is left
_face = ndimage.binary_closing(_span(_skin) | _span(_skin.T).T, iterations=10)
_face = ndimage.binary_fill_holes(_face)
_face &= (yy > 0.12) & (yy < 0.79)
_face = ndimage.binary_dilation(_face, iterations=6)   # a little over the eye wings that touch the edge
MASK = np.clip(ndimage.gaussian_filter(_face.astype(float), 6), 0, 1)
MASK = np.clip((MASK - 0.15) / 0.7, 0, 1)
MASK *= np.clip((yy - 0.13) / 0.08, 0, 1)   # fades in over the forehead instead of stopping on a line

P = lambda x, y: (x * S, y * S)   # noqa: E731
W = lambda w: max(1, int(w * S))  # noqa: E731
EL, ER, EY = 0.325, 0.655, 0.475  # eye centres


def ell(dr, cx, cy, rx, ry, fill):
    dr.ellipse([P(cx - rx, cy - ry), P(cx + rx, cy + ry)], fill=fill)


def arc(dr, cx, cy, w, sag, col, width):
    """a curve from (cx-w, cy) to (cx+w, cy) through (cx, cy+sag): sag > 0 sags down (a smile), < 0 bulges up (^)"""
    pts = [P(cx + w * t, cy + sag * (1 - t * t)) for t in np.linspace(-1, 1, 24)]
    dr.line(pts, fill=col, width=W(width), joint='curve')
    for e in (pts[0], pts[-1]):
        r = W(width) / 2
        dr.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=col)


def brow(dr, cx, cy, tilt, col=None):
    """a short rounded brow; tilt > 0 lifts its outer end"""
    side = -1 if cx < 0.49 else 1
    a, b = (cx - 0.055, cy + (tilt if side < 0 else -tilt) * 0.5), (cx + 0.055, cy + (-tilt if side < 0 else tilt) * 0.5)
    a, b = (a[0], a[1] - (tilt if side < 0 else 0)), (b[0], b[1] - (tilt if side > 0 else 0))
    dr.line([P(*a), P(cx, cy - 0.008), P(*b)], fill=col or HAIR, width=W(0.028), joint='curve')
    for e in (a, b):
        r = W(0.028) / 2
        dr.ellipse([P(*e)[0] - r, P(*e)[1] - r, P(*e)[0] + r, P(*e)[1] + r], fill=col or HAIR)


def eye(dr, cx, cy, rx=0.052, ry=0.07, look=0.0, lid=0.0):
    ell(dr, cx, cy, rx, ry, INK)
    if lid:   # a half-shut lid: skin over the top, a line on its edge
        top = cy - ry + 2 * ry * lid
        dr.rectangle([P(cx - rx - 0.01, cy - ry - 0.01), P(cx + rx + 0.01, top)], fill=SKIN)
        dr.line([P(cx - rx - 0.006, top), P(cx + rx + 0.006, top)], fill=INK, width=W(0.014))
    hy = max(cy - ry * 0.45, cy - ry + 2 * ry * lid + 0.018) if lid else cy - ry * 0.45
    ell(dr, cx + rx * 0.35 + look, hy, 0.018, 0.018, WHITE)


def chevron(dr, cx, cy, side):   # > or <
    w, h = 0.04, 0.035
    tip = (cx + side * w, cy)
    pts = [P(cx - side * w, cy - h), P(*tip), P(cx - side * w, cy + h)]
    dr.line(pts, fill=INK, width=W(0.02), joint='curve')
    for e in (pts[0], pts[2]):
        r = W(0.02) / 2
        dr.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=INK)


def cell(kind):
    img = Image.new('RGB', (S, S), SKIN)
    dr = ImageDraw.Draw(img)
    blush = 0.55 if kind in ('happy', 'ugh') else 0.38
    bl = Image.new('RGBA', (S, S), (0, 0, 0, 0)); bd = ImageDraw.Draw(bl)
    for x in (0.215, 0.765):
        bd.ellipse([P(x - 0.065, 0.585), P(x + 0.065, 0.625)], fill=BLUSH + (int(255 * blush),))
    img.paste(bl, (0, 0), bl)
    ell(dr, 0.49, 0.6, 0.007, 0.005, (200, 136, 118))   # the nose: just a dot of shade
    if kind == 'calm':
        brow(dr, EL, 0.355, 0.0); brow(dr, ER, 0.355, 0.0)
        eye(dr, EL, EY); eye(dr, ER, EY)
        arc(dr, 0.49, 0.675, 0.035, 0.012, LINE, 0.011)
    elif kind == 'blink':
        brow(dr, EL, 0.355, 0.0); brow(dr, ER, 0.355, 0.0)
        arc(dr, EL, EY + 0.01, 0.045, 0.016, INK, 0.016); arc(dr, ER, EY + 0.01, 0.045, 0.016, INK, 0.016)
        arc(dr, 0.49, 0.675, 0.035, 0.012, LINE, 0.011)
    elif kind == 'doubt':
        brow(dr, EL, 0.37, -0.012); brow(dr, ER, 0.33, 0.022)
        eye(dr, EL, EY, look=0.012, lid=0.38); eye(dr, ER, EY, look=0.012, lid=0.22)
        dr.line([P(0.47, 0.68), P(0.495, 0.675), P(0.52, 0.682)], fill=LINE, width=W(0.011), joint='curve')
    elif kind == 'wow':
        brow(dr, EL, 0.33, 0.008); brow(dr, ER, 0.33, 0.008)
        for x in (EL, ER):
            eye(dr, x, EY, rx=0.06, ry=0.08)
            ell(dr, x - 0.016, EY + 0.03, 0.007, 0.007, WHITE)
        ell(dr, 0.49, 0.685, 0.018, 0.024, MOUTH)
    elif kind == 'happy':
        brow(dr, EL, 0.345, 0.006); brow(dr, ER, 0.345, 0.006)
        arc(dr, EL, EY + 0.018, 0.045, -0.03, INK, 0.018); arc(dr, ER, EY + 0.018, 0.045, -0.03, INK, 0.018)
        # an open smile: a half moon, the tongue at its bottom
        dr.chord([P(0.445, 0.635), P(0.535, 0.715)], 0, 180, fill=MOUTH)
        dr.chord([P(0.465, 0.675), P(0.515, 0.713)], 0, 180, fill=TONGUE)
    elif kind == 'ugh':
        brow(dr, EL, 0.345, -0.018); brow(dr, ER, 0.345, -0.018)
        chevron(dr, EL, EY, 1); chevron(dr, ER, EY, -1)
        pts = [P(0.455 + 0.07 * t, 0.682 + 0.009 * np.sin(t * np.pi * 3)) for t in np.linspace(0, 1, 20)]
        dr.line(pts, fill=LINE, width=W(0.011), joint='curve')
    # where the left bang crosses the patch's top, the patch steps aside and the model's own hair shows
    bang = Image.new('L', (S, S), 0)
    ImageDraw.Draw(bang).polygon([P(0, 0), P(0.64, 0), P(0.58, 0.06), P(0.48, 0.125), P(0.35, 0.175), P(0.22, 0.235), P(0.12, 0.3), P(0.05, 0.38), P(0, 0.44)], fill=255)
    alpha = MASK * (1 - np.asarray(bang) / 255.0)
    return Image.fromarray(np.dstack([np.asarray(img), alpha * 255]).astype(np.uint8), 'RGBA')


KINDS = ['calm', 'blink', 'doubt', 'wow', 'happy', 'ugh']
atlas = Image.new('RGBA', (S * 3, S * 2))
for i, k in enumerate(KINDS):
    atlas.paste(cell(k), ((i % 3) * S, (i // 3) * S))
atlas.resize((384 * 3, 384 * 2), Image.LANCZOS).save(OUT, quality=90, method=6)
# preview: each cell over the reference capture
base = ref.resize((S, S)).convert('RGBA')
pv = Image.new('RGB', (S * 3, S * 2))
for i, k in enumerate(KINDS):
    b = base.copy(); b.alpha_composite(cell(k)); pv.paste(b.convert('RGB'), ((i % 3) * S, (i // 3) * S))
pv.resize((900, 600), Image.LANCZOS).save(D + 'flat_preview.jpg', quality=88)
print(OUT, 'skin', SKIN, 'hair', HAIR)
