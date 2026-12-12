"""First-person typing arms for the workshop minigame (public/js/mg/notes.js).

Atlas: public/assets/mg/arms.png  (360 x 144)
  frame = 60 x 48 px; the game draws it at 3 screen px per sprite px, no smoothing
  columns (x = col * 60):  0 left rest   1 left press   2 left lift (mash)
                           3 right rest  4 right press  5 right lift (mash)
  rows    (y = row * 48):  0 light skin  1 medium skin  2 dark skin
  The sleeve runs off the bottom edge of each frame (left arm toward the bottom-left, right arm toward the
  bottom-right), so the frame's bottom goes below the bottom of the screen. Rest-frame fingertips sit at
  about y 7, the hand (fingers + thumb) spans about x 11..47 of the left frame.

Style: the cast's look (public/assets/chars16): dark silhouette outline, 3-shade skin ramp lit from
the top-left, darker skin line between fingers, curled fingers (dark tip, lit middle knuckle), knuckle
bumps, neutral dark-jacket sleeve with a pale shirt cuff. Built from part masks (sleeve, cuff, back of
hand, 4 fingers, thumb) shaded per part, then outlined. The right arm is the left arm's part map mirrored
and shaded again, so the light still comes from the top-left.
Run: python3 tools/art/arms.py   (needs pillow + numpy)
"""
import os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
OUT = os.path.join(ROOT, 'public', 'assets', 'mg', 'arms.png')
FW, FH = 60, 48

# skin ramps: shadow, mid, highlight, line (between fingers / skin-side outline). The mids match cast
# faces (rager / sniper / jackie), and notes.js picks the variant whose MID is nearest to the player's
# sampled face colour: light (255,212,186), medium (232,172,124), dark (146,94,62).
SKINS = {
    'light':  [(228, 164, 140), (255, 212, 186), (255, 234, 216), (172, 100, 86)],
    'medium': [(198, 130, 86), (232, 172, 124), (250, 202, 156), (138, 76, 48)],
    'dark':   [(104, 62, 40), (146, 94, 62), (174, 120, 82), (60, 32, 22)],
}
SLEEVE = [(30, 30, 42), (50, 52, 72), (76, 80, 108)]
CUFF = [(168, 164, 184), (212, 208, 222), (244, 240, 248)]
INK = (16, 14, 24)

# part ids
EMPTY, SLV, CF, PALM, F1, F2, F3, F4, TH = range(9)
SKIN_PARTS = (PALM, F1, F2, F3, F4, TH)
FINGERS = (F1, F2, F3, F4)


def poly(mask_draw, pts):
    mask_draw.polygon([(float(x), float(y)) for x, y in pts], fill=1)


def part_mask(fn):
    im = Image.new('L', (FW, FH), 0)
    fn(ImageDraw.Draw(im))
    return np.array(im) > 0


def capsule(d, x0, y0, x1, y1):
    """Rounded finger: box x0..x1, y0..y1 (inclusive) with a rounded tip."""
    d.rounded_rectangle([x0, y0, x1, y1], radius=2.5, fill=1)


def left_arm(frame):
    """Part map for the LEFT arm. frame: 0 rest, 1 press, 2 lift."""
    P = np.zeros((FH, FW), np.int8)
    hy = {0: 0, 1: 2, 2: -3}[frame]           # whole hand vertical offset (press sinks, lift rises)
    hx = {0: 0, 1: 0, 2: -1}[frame]
    # fingers: (x0, x1, tip y) pinky -> index; they bend down onto the keys, so tips are further away (higher)
    if frame == 0:
        fing = [(12, 17, 12), (18, 24, 8), (25, 31, 7), (32, 38, 9)]
    elif frame == 1:   # index + middle pushed down onto the key (shorter: more of the finger points down)
        fing = [(12, 17, 12), (18, 24, 9), (25, 31, 10), (32, 38, 13)]
    else:              # lifted + spread, fingers straighter (longer)
        fing = [(9, 14, 10), (16, 22, 5), (24, 30, 4), (32, 38, 7)]
    yy = np.arange(FH)[:, None]
    # forearm axis: from the wrist toward the bottom-left corner (foreshortened: wide and short)
    W0 = np.array([25.0 + hx * 0.5, 31.0 + hy * 0.6])
    d = np.array([-11.0, 20.0]); d /= np.linalg.norm(d); n = np.array([d[1], -d[0]])   # n points right/down
    A, B = W0 - n * 8.5, W0 + n * 8.5                     # wrist edges
    pt = lambda v: (v[0], v[1])
    cf = part_mask(lambda dr: poly(dr, [pt(A - n * .5), pt(B + n * .5), pt(B + n * 1 + d * 3.6), pt(A - n * 1 + d * 3.6)]))
    sl = part_mask(lambda dr: poly(dr, [pt(A - n * 1.5 + d * 3), pt(B + n * 1.5 + d * 3), pt(B + n * 5 + d * 40), pt(A - n * 5 + d * 40)]))
    palm = part_mask(lambda dr: poly(dr, [(11 + hx, 19 + hy), (14 + hx, 15 + hy), (38 + hx, 14 + hy), (42 + hx, 18 + hy),
                                          (41 + hx, 25 + hy), (pt(B)[0] - 1, pt(B)[1] - 1), (pt(A)[0] + 1, pt(A)[1]), (12 + hx, 25 + hy)]))
    th = part_mask(lambda dr: poly(dr, [(36 + hx, 21 + hy), (40 + hx, 21 + hy), (44 + hx, 24 + hy), (46 + hx, 28 + hy),
                                        (45 + hx, 31 + hy), (41 + hx, 31 + hy), (36 + hx, 27 + hy)]))
    P[sl] = SLV
    P[palm] = PALM
    for k, (x0, x1, ty) in enumerate(fing):
        m = part_mask(lambda dr: capsule(dr, x0 + hx, ty + hy, x1 + hx, 20 + hy))
        P[m & ((P != PALM) | (yy < 17 + hy))] = F1 + k
    P[th] = TH
    P[cf] = CF
    return P, (A, B, d, n)


def shade(P, ramp, mirror_light=False):
    """Colour a part map, light from the top-left (mirror_light=True would light it from the top-right)."""
    H, W = P.shape
    out = np.zeros((H, W, 4), np.uint8)
    get = lambda y, x: P[y, x] if 0 <= y < H and 0 <= x < W else EMPTY
    lit_dx = 1 if mirror_light else -1
    ftop, fbase, fbase_y = {}, {}, {}
    for p in FINGERS:
        ys, xs = np.nonzero(P == p)
        if not len(xs): continue
        for x in set(xs.tolist()):
            col = ys[xs == x]; ftop[(p, x)] = col.min()
            fbase_y[x] = max(fbase_y.get(x, -99), col.max())
        x0, x1 = xs.min(), xs.max()
        for x in range(x0, x1 + 1): fbase[x] = (x0, x1)
    ys, xs = np.nonzero(P == PALM)
    px0, px1, py0 = xs.min(), xs.max(), ys.min()
    for y in range(H):
        for x in range(W):
            p = P[y, x]
            if p == EMPTY: continue
            if p in SKIN_PARTS: r = ramp
            elif p == CF: r = CUFF
            else: r = SLEEVE
            up, dn = get(y - 1, x), get(y + 1, x)
            ls, ds = get(y, x + lit_dx), get(y, x - lit_dx)   # light side / dark side neighbours
            col = r[1]
            if p in FINGERS:
                t = y - ftop[(p, x)]                 # rows below this finger's top in this column
                if t <= 1: col = r[0] if ds != p or t == 0 else r[1]   # fingertip curling down onto the key
                elif t <= 3: col = r[2] if ds == p or t == 2 else r[1]  # bent middle knuckle: the highest point, lit
                elif ls != p: col = r[2]
                elif ds != p: col = r[0]
            elif p == PALM:
                fb = fbase.get(x)                     # finger whose base sits above this column
                below = y - fbase_y.get(x, -99)
                if ls not in SKIN_PARTS: col = r[2]
                elif dn not in SKIN_PARTS or ds not in SKIN_PARTS: col = r[0]
                elif 0 < below <= 2 and fb is not None and fb[0] < x < fb[1]: col = r[2]   # knuckle bumps
                elif 0 < below <= 2: col = r[1]
                elif up not in SKIN_PARTS: col = r[2]
                elif ds != p or get(y, x - 2 * lit_dx) not in SKIN_PARTS: col = r[0]
                elif x - px0 > 0.74 * (px1 - px0) and y > py0 + 4: col = r[0]   # far side of the hand turns away from the light
                elif x - px0 < 0.3 * (px1 - px0) and y < py0 + 7 and below > 2: col = r[2]   # lit near corner
            elif p == TH:
                if up != p: col = r[2]
                elif dn != p or ds != p: col = r[0]
            elif p == SLV:
                if ls == EMPTY or up == EMPTY: col = r[2]
                elif ds == EMPTY: col = r[0]
                elif up == CF: col = r[0]          # shadow under the cuff
            elif p == CF:
                if up != p: col = r[2]
                elif dn != p: col = r[0]
            out[y, x] = (*col, 255)
    # lines between fingers, and where the thumb overlaps the hand
    line = ramp[3]
    for y in range(H):
        for x in range(W):
            p = P[y, x]
            if p in FINGERS:
                q = get(y, x - lit_dx)
                if q in FINGERS and q != p: out[y, x] = (*line, 255)
            if p == TH:
                if get(y, x - lit_dx) == PALM and get(y - 1, x) != EMPTY: out[y, x] = (*line, 255)
            if p in SKIN_PARTS and get(y + 1, x) == CF: out[y, x] = (*ramp[0], 255)
    # silhouette outline (not along the bottom edge: the sleeve continues off-screen)
    sil = P != EMPTY
    ol = np.zeros_like(sil)
    ol[1:, :] |= sil[:-1, :]; ol[:-1, :] |= sil[1:, :]; ol[:, 1:] |= sil[:, :-1]; ol[:, :-1] |= sil[:, 1:]
    ol &= ~sil
    out[ol] = (*INK, 255)
    return out


def folds(img, P, ax, mirror=False):
    """Two sleeve creases running along the forearm (shadow) with a lit edge beside each."""
    A, B, d, n = ax
    for t0, t1, off in ((7, 16, 0.38), (11, 24, 0.68)):
        for t in np.arange(t0, t1, 0.5):
            v = A + (B - A) * off + d * t + n * (t - t0) * 0.06
            x, y = int(round(v[0])), int(round(v[1]))
            if mirror: x = FW - 1 - x
            if 0 <= y < FH and 0 <= x < FW and P[y, x] == SLV:
                img[y, x, :3] = SLEEVE[0]
                xl = x - 1
                if 0 <= xl < FW and P[y, xl] == SLV and tuple(img[y, xl, :3]) == SLEEVE[1]: img[y, xl, :3] = SLEEVE[2]


def build():
    atlas = np.zeros((FH * 3, FW * 6, 4), np.uint8)
    for row, name in enumerate(['light', 'medium', 'dark']):
        ramp = SKINS[name]
        for f in range(3):
            P, ax = left_arm(f)
            L = shade(P, ramp); folds(L, P, ax)
            atlas[row * FH:(row + 1) * FH, f * FW:(f + 1) * FW] = L
            Pm = P[:, ::-1].copy(); R = shade(Pm, ramp); folds(R, Pm, ax, mirror=True)
            atlas[row * FH:(row + 1) * FH, (3 + f) * FW:(4 + f) * FW] = R
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    Image.fromarray(atlas, 'RGBA').save(OUT)
    print('wrote', os.path.normpath(OUT), atlas.shape[1], 'x', atlas.shape[0])


if __name__ == '__main__':
    build()
