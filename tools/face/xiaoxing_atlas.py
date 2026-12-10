"""Cut the gpt-image expression sheet (3 x 2 cells, drawn to the framing of face_ref_front.png) into the face atlas the
counter's face shell uses (proto/matcha/guestface.js): each cell squared to 512, its skin matched to the model's own
(sampled from the unlit front capture), and a feathered oval kept over brows, eyes, nose and mouth so the hair and the
jaw stay the model's.

    python tools/face/xiaoxing_atlas.py
"""
import numpy as np
from PIL import Image

D = 'design/characters/xiaoxing_v2/face/'
raw = Image.open(D + 'xiaoxing_face_sheet_raw.png').convert('RGB')
a = np.asarray(raw).astype(float)
white = a.min(axis=2) > 235


def spans(mask, n):   # runs of non-gap longer than 100 px
    out, i = [], 0
    while i < n:
        if mask[i]: i += 1; continue
        j = i
        while j < n and not mask[j]: j += 1
        if j - i > 100: out.append((i, j))
        i = j
    return out


cx = spans(white.mean(axis=0) > 0.9, raw.width); cy = spans(white.mean(axis=1) > 0.9, raw.height)
assert len(cx) == 3 and len(cy) == 2, (cx, cy)
ref = np.asarray(Image.open(D + 'face_ref_front.png').convert('RGB').resize((512, 512))).astype(float)
PTS = [(0.22, 0.62), (0.78, 0.62), (0.5, 0.3), (0.35, 0.75), (0.65, 0.75)]   # cheeks, brow middle, beside the mouth


def samp(img, p):
    x, y = int(p[0] * 511), int(p[1] * 511)
    return img[y - 6:y + 6, x - 6:x + 6].reshape(-1, 3).mean(0)


target = np.mean([samp(ref, p) for p in PTS], 0)
S = 512
yy, xx = np.mgrid[0:S, 0:S] / (S - 1)
# full from just above the brows (0.19) to under the mouth (0.75), eye corner to eye corner; gone by the hairline
ex, ey, rx, ry = 0.49, 0.47, 0.51, 0.318
d = (np.abs((xx - ex) / rx) ** 3 + np.abs((yy - ey) / ry) ** 3) ** (1 / 3)
mask = np.clip((1 - d) / 0.12, 0, 1)
atlas = Image.new('RGBA', (S * 3, S * 2))
for r, (y0, y1) in enumerate(cy):
    for c, (x0, x1) in enumerate(cx):
        ca = np.asarray(raw.crop((x0, y0, x1, y1)).resize((S, S), Image.LANCZOS)).astype(float)
        ca = np.clip(ca * target / np.mean([samp(ca, p) for p in PTS], 0), 0, 255)
        atlas.paste(Image.fromarray(np.dstack([ca, mask * 255]).astype(np.uint8), 'RGBA'), (c * S, r * S))
# 384 px cells as WebP (alpha kept): the face is a few dozen pixels tall on a phone
atlas.resize((384 * 3, 384 * 2), Image.LANCZOS).save('assets/faces/xiaoxing_face.webp', quality=88, method=6)
pv = Image.new('RGBA', atlas.size, (128, 128, 128, 255)); pv.alpha_composite(atlas)
pv.convert('RGB').resize((768, 512)).save(D + 'atlas_preview.jpg')
print('assets/faces/xiaoxing_face.webp')
