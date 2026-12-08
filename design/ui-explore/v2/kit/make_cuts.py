"""Cut-outs for the UI v2 collage mockups: python -I make_cuts.py  (run from design/)."""
import sys, os
import numpy as np, cv2
from PIL import Image
from rembg import remove, new_session
OUT = 'ui-explore/v2/kit/cut'
JOBS = [  # name, source, crop box (orig px), model
    ('boy', 'art-direction/boy_textured_fringe_v1.png', (0, 0, 620, 1536), 'birefnet-general'),
    ('girl_a', 'art-direction/protagonist_candidates_v2.png', (170, 160, 520, 960), 'birefnet-general'),
    ('boy_b', 'art-direction/protagonist_candidates_v2.png', (560, 150, 985, 960), 'birefnet-general'),
    ('girl_c', 'art-direction/protagonist_candidates_v2.png', (990, 150, 1380, 960), 'birefnet-general'),
    ('barista', 'art-direction/char_card_matcha_v1.png', (430, 480, 880, 1536), 'birefnet-general'),
    ('street', 'worldview/street_functional_matcha.png', (0, 0, 1254, 1254), 'birefnet-general'),
]
props = Image.open('ui-explore/v2/kit/props/props_sheet.png').convert('RGB')
pw, ph = props.size
names = ['cup_matcha', 'cup_straw', 'cup_einspanner', 'whisk', 'milk', 'crt']
for i, n in enumerate(names):
    c, r = i % 3, i // 3
    JOBS.append((n, props.crop((c * pw // 3, r * ph // 2, (c + 1) * pw // 3, (r + 1) * ph // 2)), None, 'isnet-general-use'))
sess = {}
for name, src, box, model in JOBS:
    im = src if isinstance(src, Image.Image) else Image.open(src).convert('RGB')
    if box: im = im.crop(box)
    s = sess.setdefault(model, new_session(model))
    out = remove(im, session=s)
    a = np.array(out.split()[3])
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 40).astype(np.uint8))
    if n > 1:
        big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        keep = np.zeros_like(a)
        for k in range(1, n):
            if st[k, cv2.CC_STAT_AREA] > 0.02 * st[big, cv2.CC_STAT_AREA]: keep[lab == k] = 1
        a = a * keep
    out.putalpha(Image.fromarray(a))
    out = out.crop(out.getbbox())
    out.save(f'{OUT}/{name}.png'); print(name, out.size)
