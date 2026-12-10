"""Trial building for the 機能風 (utilitarian near-future) street: tower "5/6" from design/worldview/ref_functional_building.png.

    blender -b --factory-startup -t 2 --python tools/blender/city_tower.py -- <abs out dir>

Built only from boxes, one chamfered prism and extruded type, all flat colours (no textures):
white panel tower + matcha mass with balconies, supergraphic numbers, panel seams, crosshair marks,
roof steel frame, warm emissive windows, on a diorama plate with road, zebra crossing and bollards.
Game units: 1 tile = 2, one storey FH = 3.2 (a character is ~2.2 tall). Front = -Y, left = -X.
Writes city_tower_5.gltf/.bin/.blend and Eevee renders from the game camera (fov 30, pitch 0.66 rad, 45° yaw).
"""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh
from mathutils import Vector, Matrix
from kit import Kit, T, RX, RZ, srgb_to_linear

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(ARGS[0])
LINES = ARGS[1] if len(ARGS) > 1 else 'none'     # ink lines: all | outline | none
GAME = 'game' in ARGS[2:]                        # game export: no diorama, glTF with UVs + AO map, no renders
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FH = 3.2          # storey height
G = 0.15          # pavement top
random.seed(5)
AO_RES = 2048

C = {
    'white': '#E6E6E1', 'concrete': '#B4B6B3', 'seam': '#C9CAC6', 'dark': '#2C2F33', 'steel': '#3C4044',
    'matcha': '#A8BC72', 'matcha_dk': '#8FA25E', 'glass': '#2A3136', 'warm': '#FFC27A',
    'asphalt': '#3A3C3F', 'walk': '#C8C9C5', 'paint': '#EDEDE8', 'curb': '#9A9C99',
    # panel tones: each facade panel picks one, so big faces aren't one flat sheet
    'white_b': '#DCDDD8', 'white_c': '#EEEEEA', 'matcha_b': '#9FB369', 'matcha_c': '#B0C37C',
    'leaf': '#6F8E4A', 'leaf_dk': '#53703A', 'pot': '#8E908C',
}
k = Kit(C)
PT = 0.05         # facade panel thickness; the body sits PT behind the face so the joints are real grooves
WHITES = ('white', 'white', 'white_b', 'white_c')
MATCHAS = ('matcha', 'matcha', 'matcha_b', 'matcha_c')


def panels(face, a0, a1, z0, z1, cols, rows, tones, gap=0.035):
    """Tile a facade with panels. face = ('x'|'y', plane coordinate, outward sign); a = the other horizontal axis."""
    ax, at, sgn = face
    w, h = (a1 - a0) / cols, (z1 - z0) / rows
    for c in range(cols):
        for r in range(rows):
            p0, p1 = a0 + c * w + gap / 2, a0 + (c + 1) * w - gap / 2
            q0, q1 = z0 + r * h + gap / 2, z0 + (r + 1) * h - gap / 2
            n0, n1 = sorted((at, at - sgn * PT))
            m = random.choice(tones)
            if ax == 'y':
                bx(p0, p1, n0, n1, q0, q1, m)
            else:
                bx(n0, n1, p0, p1, q0, q1, m)


def planter(x, y, z, w=0.9, d=0.45):
    bx(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + 0.4, 'pot', bevel=0.03)
    for i in range(3):
        k.ball((x - w / 3 + i * w / 3, y, z + 0.6), 0.3, random.choice(('leaf', 'leaf_dk')), sz=0.85, seg=8, rings=5)


def condenser_x(x, y, z):            # AC unit hung on a -X facing wall
    bx(x - 0.55, x, y - 0.45, y + 0.45, z, z + 0.6, 'concrete', bevel=0.03)
    k.lathe([(0, 0), (0.22, 0), (0.22, 0.02), (0, 0.02)], 'dark', M=T(x - 0.56, y - 0.1, z + 0.3) @ RZ(90) @ RX(90), seg=12)
    bx(x - 0.5, x, y - 0.4, y - 0.36, z - 0.12, z, 'steel')
    bx(x - 0.5, x, y + 0.36, y + 0.4, z - 0.12, z, 'steel')


def condenser_y(x, y, z):            # AC unit hung on a -Y facing wall
    bx(x - 0.45, x + 0.45, y - 0.55, y, z, z + 0.6, 'concrete', bevel=0.03)
    k.lathe([(0, 0), (0.22, 0), (0.22, 0.02), (0, 0.02)], 'dark', M=T(x - 0.1, y - 0.56, z + 0.3) @ RX(90), seg=12)


def vent_x(x, y, z, w=1.0, h=0.6):   # louvred grille on a -X facing wall
    bx(x - 0.03, x, y - w / 2, y + w / 2, z, z + h, 'dark')
    for i in range(4):
        zz = z + 0.08 + i * (h - 0.1) / 4
        bx(x - 0.07, x, y - w / 2 + 0.05, y + w / 2 - 0.05, zz, zz + 0.05, 'steel')


def bx(x0, x1, y0, y1, z0, z1, m, bevel=0.0):
    k.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), m, bevel=bevel, segs=1)


def prism(poly, z0, z1, m):
    """Extrude a CCW footprint [(x, y)...] from z0 to z1."""
    bm = k.bm
    lo = [bm.verts.new((x, y, z0)) for x, y in poly]
    hi = [bm.verts.new((x, y, z1)) for x, y in poly]
    n = len(poly)
    faces = [bm.faces.new(hi), bm.faces.new(lo[::-1])]
    faces += [bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i])) for i in range(n)]
    k._tag(faces, m)


def rbox(centre, size, yaw_deg, m):
    """A box turned about Z round its own centre."""
    k.box((0, 0, 0), size, m, M=T(*centre) @ RZ(yaw_deg))


FONT = bpy.data.fonts.load('C:/Windows/Fonts/bahnschrift.ttf')


def text(s, size, M, m, depth=0.03):
    cu = bpy.data.curves.new('t', 'FONT')
    cu.body, cu.font, cu.size, cu.extrude, cu.offset = s, FONT, size, depth, size * 0.035
    cu.resolution_u = 3
    ob = bpy.data.objects.new('t', cu)
    bpy.context.collection.objects.link(ob)
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.transform(M)
    n0 = len(k.bm.faces)
    k.bm.from_mesh(me)
    k.bm.faces.ensure_lookup_table()
    k._tag([k.bm.faces[i] for i in range(n0, len(k.bm.faces))], m)
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)


def cross_y(x, y, z, m='dark', s=0.2):      # "+" mark on a face looking down -Y
    bx(x - s, x + s, y - 0.03, y + 0.005, z - 0.025, z + 0.025, m)
    bx(x - 0.025, x + 0.025, y - 0.03, y + 0.005, z - s, z + s, m)


def cross_x(x, y, z, m='dark', s=0.2):      # "+" mark on a face looking down -X
    bx(x - 0.03, x + 0.005, y - s, y + s, z - 0.025, z + 0.025, m)
    bx(x - 0.03, x + 0.005, y - 0.025, y + 0.025, z - s, z + s, m)


def lit():
    return 'warm' if random.random() < 0.45 else 'glass'


# ---------------------------------------------------------------- diorama plate, road, pavement
if GAME:                                              # in the game: just the forecourt slab, the lot has its own ground
    bx(-5.6, 4.6, -4.6, 4.0, 0, G, 'walk')
    for i in range(1, 6):
        v = -5.6 + i * 1.6
        bx(v - 0.015, v + 0.015, -4.6, 4.0, G, G + 0.004, 'concrete')
    for v in (-3.0, -1.4, 0.2, 1.8, 3.4):
        bx(-5.6, 4.6, v - 0.015, v + 0.015, G, G + 0.004, 'concrete')
else:
    bx(-8, 8, -8, 8, -0.8, -0.05, 'dark')
    bx(-8, 8, -8, 8, -0.05, 0, 'asphalt')
    bx(-4.8, 8, -4.8, 8, 0, G, 'walk')
    bx(-4.8, -4.6, -4.8, 8, 0, G + 0.02, 'curb')
    bx(-4.8, 8, -4.8, -4.6, 0, G + 0.02, 'curb')
    for i in range(7):                                    # zebra crossings on both roads
        x = -2.6 + i * 1.1
        bx(x, x + 0.55, -7.6, -5.2, 0, 0.012, 'paint')
        y = -2.6 + i * 1.1
        bx(-7.6, -5.2, y, y + 0.55, 0, 0.012, 'paint')
    for i in range(1, 8):                                 # paving joints
        v = -4.6 + i * 1.6
        bx(v - 0.015, v + 0.015, -4.6, 8, G, G + 0.004, 'concrete')
        bx(-4.6, 8, v - 0.015, v + 0.015, G, G + 0.004, 'concrete')
    for y in (-3.4, -1.0, 1.4, 3.8, 6.2):                 # bollards with matcha caps
        bx(-4.42, -4.18, y - 0.12, y + 0.12, G, G + 0.75, 'steel')
        bx(-4.42, -4.18, y - 0.12, y + 0.12, G + 0.75, G + 0.9, 'matcha')
    for x in (-2.2, 0.2, 2.6, 5.0, 7.2):
        bx(x - 0.12, x + 0.12, -4.42, -4.18, G, G + 0.75, 'steel')
        bx(x - 0.12, x + 0.12, -4.42, -4.18, G + 0.75, G + 0.9, 'matcha')

# ---------------------------------------------------------------- white tower W: x -1..4, y -2.5..3.5, 7 storeys
WX0, WX1, WY0, WY1, WTOP = -1, 4, -2.5, 3.5, 7 * FH
bx(-0.6, WX1 - 0.3, -1.9, WY1, G, FH, 'concrete')                  # set-back ground floor
bx(WX1 - 0.3, WX1, WY0, WY0 + 0.3, G, FH, 'concrete')              # corner column
bx(WX0 + PT, WX1 - PT, WY0 + PT, WY1 - PT, FH, WTOP, 'seam')          # body behind the panels
panels(('y', WY0, -1), WX0, WX1, FH, WTOP, 4, 6, WHITES)
panels(('y', WY1, 1), WX0, WX1, FH, WTOP, 4, 6, WHITES)
panels(('x', WX1, 1), WY0, WY1, FH, WTOP, 5, 6, WHITES)
panels(('x', WX0, -1), WY0, WY1, 5 * FH, WTOP, 5, 2, WHITES)
bx(WX0 - 0.05, WX1 + 0.05, WY0 - 0.05, WY1 + 0.05, WTOP, WTOP + 0.3, 'concrete', bevel=0.03)
bx(WX0, WX1, WY0, WY1, FH - 0.25, FH, 'concrete')                  # soffit band
# shopfront
bx(-0.6, WX1 - 0.4, -1.94, -1.9, G + 0.1, FH - 0.35, 'warm')
for x in (-0.6, 0.45, 1.5, 2.55, WX1 - 0.4):
    bx(x - 0.05, x + 0.05, -1.97, -1.9, G, FH - 0.3, 'dark')
bx(-0.6, WX1 - 0.4, -1.97, -1.9, FH - 0.45, FH - 0.3, 'dark')
bx(-0.6, WX1 - 0.4, -1.97, -1.9, G, G + 0.12, 'dark')
# front panel seams + horizontal joints
# stacked cantilever boxes ("drawers") on the front
for f in range(1, 6):
    z0 = f * FH + 0.9
    bx(-0.7, 1.3, -3.5, WY0, z0, z0 + 1.2, 'white', bevel=0.04)
    bx(-0.68, 1.28, -3.52, -2.6, z0, z0 + 0.22, 'matcha')
    bx(-0.5, 1.1, -3.53, -3.47, z0 + 0.45, z0 + 1.0, lit())
# slit windows on the right of the front
for f in range(1, 5):
    for x in (2.2, 3.2):
        bx(x - 0.18, x + 0.18, WY0 - 0.03, WY0 + 0.02, f * FH + 0.6, f * FH + 2.6, lit())
# supergraphics
text('6', 4.2, T(1.85, WY0 - 0.035, 16.4) @ RX(90), 'dark', depth=0.02)
bx(2.3, 3.6, WY0 - 0.03, WY0 + 0.01, WTOP - 1.2, WTOP - 0.95, 'dark')
bx(-0.8, -0.2, WY0 - 0.03, WY0 + 0.01, 12.0, 12.2, 'dark')
cross_y(1.9, WY0, 14.9)
cross_y(3.6, WY0, 7.9)
cross_y(-0.4, WY0, 21.2)
cross_y(3.7, WY0, 15.3, s=0.12)
# left face above the matcha mass (z > 16)
for f in (5, 6):
    for y in (0.6, 1.9):
        bx(WX0 - 0.03, WX0 + 0.02, y - 0.18, y + 0.18, f * FH + 0.6, f * FH + 2.6, lit())
cross_x(WX0, -1.8, 20.6)
# roof steel frame
RT, RB = WTOP + 0.3, WTOP + 3.0
for x in (WX0 + 0.2, 1.5, WX1 - 0.2):
    for y in (WY0 + 0.2, 0.5, WY1 - 0.2):
        if x == 1.5 and y == 0.5:
            continue
        bx(x - 0.08, x + 0.08, y - 0.08, y + 0.08, RT, RB, 'steel')
for z in (RT + 1.5, RB - 0.12):
    for y in (WY0 + 0.2, WY1 - 0.2):
        bx(WX0 + 0.12, WX1 - 0.12, y - 0.07, y + 0.07, z, z + 0.14, 'steel')
    for x in (WX0 + 0.2, WX1 - 0.2):
        bx(x - 0.07, x + 0.07, WY0 + 0.12, WY1 - 0.12, z, z + 0.14, 'steel')
bx(0.0, 1.6, 1.2, 2.8, RT, RT + 1.0, 'concrete', bevel=0.04)       # plant / AC units
bx(2.2, 3.4, -1.6, -0.4, RT, RT + 0.8, 'concrete', bevel=0.04)
bx(2.3, 3.3, -1.65, -1.6, RT + 0.2, RT + 0.6, 'steel')
bx(0.1, 1.5, 1.15, 1.2, RT + 0.2, RT + 0.8, 'steel')

# ---------------------------------------------------------------- matcha mass M: x -4..-1, y -3.5..3, 5 storeys, chamfered corner
MTOP = 5 * FH
prism([(-4 + PT, -2.1 + 0.02), (-2.6 + 0.02, -3.5 + PT), (-1, -3.5 + PT), (-1, 3), (-4 + PT, 3)], FH, MTOP, 'matcha_dk')
panels(('x', -4, -1), -2.1, 3, FH, MTOP, 4, 4, MATCHAS)
panels(('y', -3.5, -1), -2.6, -1, FH, MTOP, 1, 4, MATCHAS)
panels(('y', 3, 1), -4, -1, FH, MTOP, 2, 4, MATCHAS)
k.box((0, 0, 0), (1.92, PT, MTOP - FH - 0.06), 'matcha_b', M=T(-3.3 + 0.01, -2.8 + 0.01, (FH + MTOP) / 2) @ RZ(-45))
prism([(-3.4, -1.9), (-2.4, -2.9), (-1, -2.9), (-1, 3), (-3.4, 3)], G, FH, 'concrete')
prism([(-4.05, -2.12), (-2.62, -3.55), (-1, -3.55), (-1, 3.05), (-4.05, 3.05)], MTOP, MTOP + 0.25, 'concrete')
prism([(-4, -2.1), (-2.6, -3.5), (-1, -3.5), (-1, 3), (-4, 3)], FH - 0.25, FH, 'concrete')
# ground floor glass on the left side and front
bx(-3.44, -3.4, -1.5, 2.7, G + 0.1, FH - 0.35, 'warm')
for y in (-1.5, -0.1, 1.3, 2.7):
    bx(-3.47, -3.4, y - 0.05, y + 0.05, G, FH - 0.3, 'dark')
bx(-3.47, -3.4, -1.5, 2.7, FH - 0.45, FH - 0.3, 'dark')
bx(-2.2, -1.1, -2.94, -2.9, G + 0.1, FH - 0.35, 'glass')
# seams on the left face
# window bands + balconies, storeys 1..3
for f in (1, 2, 3):
    z = f * FH
    bx(-4.02, -3.98, -1.8, 2.7, z + 0.8, z + 2.4, 'glass')
    for y in (-0.7, 0.9):
        bx(-4.035, -3.98, y - 0.55, y + 0.55, z + 0.85, z + 2.35, lit())
    for y in (-1.8, -0.7 - 0.6, 0.15, 0.9 + 0.6, 2.7):
        bx(-4.05, -3.98, y - 0.04, y + 0.04, z + 0.8, z + 2.4, 'dark')
    for yc in (-0.7, 1.6):
        bx(-4.9, -4.0, yc - 0.8, yc + 0.8, z + 0.55, z + 0.75, 'concrete', bevel=0.03)
        bx(-4.9, -4.0, yc - 0.8, yc + 0.8, z + 0.48, z + 0.55, 'matcha_dk')
        bx(-4.88, -4.8, yc - 0.8, yc + 0.8, z + 1.68, z + 1.76, 'steel')
        for y in (yc - 0.76, yc, yc + 0.76):
            bx(-4.88, -4.8, y - 0.035, y + 0.035, z + 0.75, z + 1.68, 'steel')
        for y in (yc - 0.76, yc + 0.76):
            bx(-4.88, -4.0, y - 0.035, y + 0.035, z + 1.68, z + 1.76, 'steel')
# storey 4 = the big "5 >"
text('5', 4.4, T(-4.04, 2.6, 12.95) @ RZ(-90) @ RX(90), 'dark', depth=0.02)
for zc, a in ((14.5 + 0.5, -38.7), (14.5 - 0.5, 38.7)):       # ">" chevron pointing to -Y
    k.box((0, 0, 0), (0.05, 0.34, 1.28), 'dark', M=T(-4.03, -0.35 + 0.4, zc) @ RX(a))
bx(-4.03, -3.98, -2.0, -1.7, 13.0, 15.6, 'warm')
cross_x(-4.0, 2.4, 11.9)
cross_x(-4.0, -1.6, 16.6 - 1.2, s=0.12)
# front face (y -3.5) slits + chamfer slits
for f in range(1, 5):
    bx(-1.9, -1.5, -3.53, -3.47, f * FH + 0.6, f * FH + 2.6, lit())
    rbox((-3.3 - 0.02, -2.8 - 0.02, f * FH + 1.6), (0.5, 0.06, 2.0), -45, lit())
# roof railing + units
RZ0 = MTOP + 0.25
for y in (-2.1, -0.5, 1.2, 2.95):
    bx(-3.97, -3.89, y - 0.04, y + 0.04, RZ0, RZ0 + 1.1, 'steel')
bx(-3.97, -3.89, -2.1, 3.0, RZ0 + 1.05, RZ0 + 1.13, 'steel')
bx(-3.97, -1.0, 2.89, 2.97, RZ0 + 1.05, RZ0 + 1.13, 'steel')
bx(-2.55, -1.0, -3.47, -3.39, RZ0 + 1.05, RZ0 + 1.13, 'steel')
for x in (-2.5, -1.1):
    bx(x - 0.04, x + 0.04, -3.47, -3.39, RZ0, RZ0 + 1.1, 'steel')
rbox((-3.22, -2.75, RZ0 + 1.09), (1.9, 0.08, 0.08), -45, 'steel')
bx(-3.2, -2.0, 0.6, 1.8, RZ0, RZ0 + 0.9, 'concrete', bevel=0.04)
bx(-3.1, -2.1, 0.55, 0.6, RZ0 + 0.2, RZ0 + 0.7, 'steel')

# ---------------------------------------------------------------- small parts: pipes, AC units, vents, planters, tank
k.tube([(3.72, WY0 - 0.12, G), (3.72, WY0 - 0.12, WTOP + 0.15)], 0.07, 'steel', sides=8)
for z in range(1, 7):
    bx(3.66, 3.78, WY0 - 0.12, WY0, z * FH, z * FH + 0.08, 'steel')
for z in (2 * FH - 0.05, 4 * FH - 0.05):
    condenser_y(2.7, WY0, z)
vent_x(WX0, -1.2, 5 * FH + 0.5)
condenser_x(WX0, 2.6, 6 * FH + 0.2)
k.lathe([(0, 0), (0.6, 0), (0.6, 1.3), (0.5, 1.45), (0, 1.45)], 'white_b', M=T(3.0, 2.4, RT), seg=16)
planter(-2.6, -1.5, RZ0)
planter(-3.3, 2.3, RZ0, w=0.6)
planter(-4.5, 2.0, 2 * FH + 0.75, w=0.5, d=0.3)
planter(-4.5, -1.1, 1 * FH + 0.75, w=0.5, d=0.3)
planter(-4.5, 1.25, 3 * FH + 0.75, w=0.5, d=0.3)
planter(2.9, -2.4 - 0.5, G, w=0.8)
planter(-4.0 + 0.1, 0.6, G, w=0.4, d=0.8)

# ---------------------------------------------------------------- materials, export
warm = bpy.data.materials['warm'].node_tree.nodes['Principled BSDF']
warm.inputs['Emission Color'].default_value = srgb_to_linear(C['warm'])
warm.inputs['Emission Strength'].default_value = 1.2
for name, rough in (('glass', 0.15), ('steel', 0.4), ('white', 0.6), ('matcha', 0.6)):
    bpy.data.materials[name].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = rough

ob = k.finish('city_tower_5', OUT, max_tris=40000, max_bytes=2_000_000, smooth_angle=30)

# ---------------------------------------------------------------- render (Eevee, game camera)
scene = bpy.context.scene
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.55, 0.58, 0.63, 1)
bg.inputs[1].default_value = 0.5
world.light_settings.distance = 2.5          # AO reach for the bake

# bake ambient occlusion into a lightmap (Cycles) and multiply it into every material:
# the game path would ship this as the glTF occlusion texture
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
while len(ob.data.uv_layers):                 # the extruded type brings its own UVs: keep only the lightmap
    ob.data.uv_layers.remove(ob.data.uv_layers[0])
ob.data.uv_layers.new(name='ao')
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('tower_ao', AO_RES, AO_RES)
img.pixels.foreach_set([1.0] * (AO_RES * AO_RES * 4))   # unused texels white, so mipmaps don't darken small islands
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 384
for m in ob.data.materials:
    nt = m.node_tree
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    nt.nodes.active = tex
bpy.ops.object.bake(type='AO', margin=4, use_clear=False)   # keep the white fill
import numpy as np                            # two box-blur passes take the bake's grain out
px = np.array(img.pixels[:], dtype=np.float32).reshape(AO_RES, AO_RES, 4)
for _ in range(2):
    px[:, :, :3] = sum(np.roll(np.roll(px[:, :, :3], dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9
img.pixels[:] = px.ravel()
img.filepath_raw = os.path.join(OUT, 'tower_ao.png')
img.file_format = 'PNG'
img.save()
if GAME:
    # the AO goes out as its own small JPEG (three.js aoMap on the one UV set); materials stay flat colours
    for m in ob.data.materials:
        m.node_tree.nodes.remove(m.node_tree.nodes.active)
    small = img.copy()
    small.scale(AO_RES // 2, AO_RES // 2)
    small.filepath_raw = os.path.join(OUT, 'city_tower_5_ao.jpg')
    small.file_format = 'JPEG'
    scene.render.image_settings.quality = 85
    small.save()
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'city_tower_5.gltf'), export_format='GLTF_SEPARATE', use_selection=True,
                              export_apply=True, export_texcoords=True, export_animations=False, export_skins=False)
    print('game export done', OUT)
    sys.exit(0)
for m in ob.data.materials:
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tex = nt.nodes.active
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
    mix.inputs[0].default_value = 0.9
    mix.inputs[6].default_value = bsdf.inputs['Base Color'].default_value
    nt.links.new(tex.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])

for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
    try:
        scene.render.engine = eng
        break
    except TypeError:
        pass
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.render.film_transparent = True
scene.eevee.taa_render_samples = 64
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle = 3.6, math.radians(3)
so = bpy.data.objects.new('sun', sun)
scene.collection.objects.link(so)
so.rotation_euler = (math.radians(46), 0, math.radians(-80))

# ink edges, standing in for the game's outline pass
scene.render.use_freestyle = LINES != 'none'
scene.render.line_thickness_mode = 'ABSOLUTE'
scene.render.line_thickness = 1.0
vl = bpy.context.view_layer
vl.use_freestyle = True
fs = vl.freestyle_settings
fs.crease_angle = math.radians(140)
ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new('ink')
ls.select_by_visibility = True
ls.select_silhouette = ls.select_border = True
ls.select_crease = LINES == 'all'
ls.select_external_contour = True
ls.linestyle = ls.linestyle or bpy.data.linestyles.new('ink')
ls.linestyle.color = (0.07, 0.075, 0.085)
ls.linestyle.thickness = 1.3

# a cast member for scale (the Meshy test boy, game scale 1.8)
boy = os.path.join(ROOT, 'assets', 'models', 'characters', 'RefillBoy.glb')
if os.path.exists(boy):
    for spot, yaw in (((0.6, -3.95, G), 0), ((-4.4, 1.6, 2 * FH + 0.75), -90)):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=boy)
        for o in set(bpy.data.objects) - before:
            if o.parent is None:
                o.scale = o.scale * 1.8
                o.location = spot
                o.rotation_euler = (o.rotation_euler[0], o.rotation_euler[1], math.radians(yaw))

cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
cam.data.sensor_fit = 'VERTICAL'
cam.data.lens_unit = 'FOV'
cam.data.angle = math.radians(30)
cam.data.clip_end = 500
scene.collection.objects.link(cam)
scene.camera = cam
PITCH = 0.66
for fname, target, yaw, d, res in (
        ('game_wide', (0, 0, 10.5), -45, 70, (1000, 1250)),
        ('game_street', (-1.2, -2.6, 2.6), -45, 24, (1280, 800))):
    t = Vector(target)
    y = math.radians(yaw)
    cam.location = t + Vector((d * math.cos(PITCH) * math.sin(y), -d * math.cos(PITCH) * math.cos(y), d * math.sin(PITCH)))
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.filepath = os.path.join(OUT, f'tower_{fname}.png')
    bpy.ops.render.render(write_still=True)
print('done', OUT)
