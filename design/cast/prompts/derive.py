"""Suggest a build_character CHARACTERS entry for each cast Meshy GLB from its width profile."""
import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / 'tools'))
import build_character as bc
D = Path(__file__).resolve().parent.parent
# per model: head top without ears, ear spec (bone x, bone y, z, ear_x lo) or None, tail (z lo) or None
SPEC = {
    'fox':     dict(top=1.60, ear=(0.40, 1.52, 0.12, 0.16), tail=-0.58),
    'sheep':   dict(top=1.88, ear=None, tail=-0.55),
    'rabbit':  dict(top=1.30, ear=(0.25, 1.30, -0.04, 0.08), tail=-0.38),
    'calico':  dict(top=1.65, ear=(0.44, 1.60, 0.05, 0.24), tail=-0.56),
    'dog':     dict(top=1.86, ear=(0.60, 1.52, 0.0, 0.58), ear_y=(0.9, 1.0), tail=None),
    'penguin': dict(top=1.88, ear=None, tail=None),
    'raccoon': dict(top=1.75, ear=(0.48, 1.70, -0.04, 0.30), tail=-0.6),
    'bear':    dict(top=1.84, ear=(0.55, 1.62, 0.0, 0.38), tail=None),
    'owl':     dict(top=1.72, ear=(0.48, 1.68, -0.08, 0.30), tail=None),
}
for n in sys.argv[1:] or SPEC:
    s = SPEC[n]
    P, *_ = bc.read_glb(D / 'meshy' / f'{n}_remesh.glb')
    P = P - np.array([(P[:, 0].min() + P[:, 0].max()) / 2, P[:, 1].min(), (P[:, 2].min() + P[:, 2].max()) / 2])
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    k = s['top'] / 1.86                                    # vertical size relative to the hamster
    band = lambda a, b, v=None: (v if v is not None else x)[(y >= a) & (y < b)]
    torso = band(0.24 * k, 0.32 * k).max()
    ys = np.arange(0.2 * k, 1.0 * k, 0.02)
    xm = np.array([band(a, a + 0.02).max() if len(band(a, a + 0.02)) else 0 for a in ys])
    wide = xm > torso + 0.08
    i0 = int(np.argmax(wide)); i1 = i0
    while i1 + 1 < len(wide) and wide[i1 + 1]: i1 += 1      # the first contiguous run is the arms
    lo, hi = ys[i0], ys[i1]
    neck_ys = np.arange(hi - 0.1, hi + 0.35, 0.02)
    neck = neck_ys[np.argmin([band(a, a + 0.02).max() for a in neck_ys])]
    reach = xm.max()
    face_y = y[np.argmax(z)]
    scale = round(min(1.1 * 1.86 / s['top'], 2.7 / (1.1 * P[:, 1].max()) * 1.1), 3)
    r = lambda v: round(float(v), 2)
    e = s['ear']
    bones = [
        ('root', None, (0, 0, 0)), ('hips', 'root', (0, r(0.28 * k), 0)),
        ('leg_l', 'hips', (r(torso * 0.38), r(0.26 * k), 0)), ('leg_r', 'hips', (r(-torso * 0.38), r(0.26 * k), 0)),
        ('chest', 'hips', (0, r(0.55 * k), 0)),
        ('arm_l', 'chest', (r(torso), r(hi), 0)), ('hand_l', 'arm_l', (r(reach - 0.06), r(lo + 0.08), 0.05)),
        ('arm_r', 'chest', (r(-torso), r(hi), 0)), ('hand_r', 'arm_r', (r(-(reach - 0.06)), r(lo + 0.08), 0.05)),
        ('head', 'chest', (0, r(neck), 0)),
    ]
    if s['tail'] is not None: bones.append(('tail', 'hips', (0, r(0.34 * k), r(s['tail'] + 0.02))))
    if e: bones += [('ear_l', 'head', (e[0], e[1], e[2])), ('ear_r', 'head', (-e[0], e[1], e[2]))]
    else: bones += [('ear_l', 'head', (0.4, r(s['top'] - 0.15), 0)), ('ear_r', 'head', (-0.4, r(s['top'] - 0.15), 0))]
    bones += [('face', 'head', (0, r(face_y), r(z.max()))), ('crown', 'head', (0, r(s['top']), 0))]
    skin = {'leg': (r(0.14 * k), r(0.26 * k)), 'arm_x': (r(torso - 0.01), r(torso + 0.07)), 'arm_y': (r(lo - 0.04), r(lo + 0.04)),
            'arm_top': (r(hi - 0.02), r(hi + 0.06)), 'head': (r(neck - 0.05), r(neck + 0.05)), 'chest': (r(0.4 * k), r(0.55 * k)),
            'ear_y': s.get('ear_y', (r(e[1] - 0.04), r(e[1] + 0.04))) if e else (2.0, 2.1), 'ear_x': (e[3], r(e[3] + 0.08)) if e else (0.3, 0.4)}
    if s['tail'] is not None:
        skin |= {'tail_z': (s['tail'] + 0.02, s['tail'] - 0.05), 'tail_x': (0.24, 0.17), 'tail_y': (r(0.06 * k), r(0.12 * k), r(0.7 * k), r(0.78 * k))}
    print(f"    'cast_{n}': {{  # scale {scale}  torso {torso:.2f} arms {lo:.2f}-{hi:.2f} reach {reach:.2f} neck {neck:.2f}")
    print(f"        'bones': {bones},")
    print(f"        'skin': {skin},")
    print(f"        'face': ({r(face_y - 0.15)}, {r(face_y + 0.2)}),")
