"""First-person typing arms for the workshop minigame (public/js/mg/notes.js).

Atlas: public/assets/mg/arms.png
  frame = 44 x 44 px, drawn at an integer scale, no smoothing
  columns (x = col * 44):  0 left rest   1 left press   2 left lift (mash)
                           3 right rest  4 right press  5 right lift (mash)
  rows    (y = row * 44):  0 light skin  1 medium skin  2 dark skin
  -> atlas 264 x 132. The sleeve runs off the bottom edge of each frame (left arm toward the
  bottom-left corner, right arm toward the bottom-right), so draw the frame with its bottom at the
  bottom of the screen. Fingertips of the rest frame sit at about y 3, the hand is ~31 px wide.

Style: the cast's look (public/assets/chars16): dark silhouette outline, 3-shade skin ramp lit from
the top-left, darker skin line between fingers, neutral dark-jacket sleeve with a pale shirt cuff.
Built from part masks (sleeve, cuff, back of hand, 4 fingers, thumb) that are shaded per part, then
outlined. The right arm is the left arm mirrored and re-shaded, so the light still comes from the left.
Run: python3 tools/art/arms.py   (needs pillow + numpy)
"""
import os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
OUT = os.path.join(ROOT, 'public', 'assets', 'mg', 'arms.png')
FW = FH = 44

# skin ramps: shadow, mid, highlight, line (between fingers / skin-side outline). Mids match the cast
# (sniper / staffA / jackie faces), so the game can pick the nearest one from a face sample.
SKINS = {
    'light':  [(214, 146, 102), (240, 186, 138), (255, 218, 180), (164, 96, 64)],
    'medium': [(164, 100, 64), (204, 140, 94), (228, 168, 120), (112, 62, 38)],
    'dark':   [(96, 56, 36), (138, 86, 56), (170, 114, 78), (58, 30, 20)],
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
    d.rounded_rectangle([x0, y0, x1, y1], radius=2, fill=1)


def left_arm(frame):
    """Part map for the LEFT arm. frame: 0 rest, 1 press, 2 lift."""
    P = np.zeros((FH, FW), np.int8)
    hy = 3 + {0: 0, 1: 2, 2: -3}[frame]           # whole hand vertical offset (press sinks, lift rises)
    hx = {0: 0, 1: 0, 2: -1}[frame]
    # fingers: (x0, x1, tip y) pinky -> index
    if frame == 0:
        fing = [(11, 15, 8), (16, 20, 4), (21, 25, 3), (26, 30, 5)]
    elif frame == 1:   # index + middle pushed down onto the key
        fing = [(11, 15, 8), (16, 20, 5), (21, 25, 7), (26, 30, 9)]
    else:              # lifted + spread, fingers straighter (longer)
        fing = [(9, 13, 7), (15, 19, 2), (21, 25, 1), (27, 31, 4)]
    # forearm axis: from the wrist toward the bottom-left corner
    wx, wy = 20.5 + hx * 0.5, 23.5 + 3 + (hy - 3) * 0.6
    d = np.array([-9.0, 20.0]); d /= np.linalg.norm(d); n = np.array([d[1], -d[0]])   # n points right/down
    W0 = np.array([wx, wy])
    A, B = W0 - n * 6.2, W0 + n * 6.2                     # wrist edges
    pt = lambda v: (v[0], v[1])
    cf = part_mask(lambda dr: poly(dr, [pt(A - n * .5), pt(B + n * .5), pt(B + n * .8 + d * 3.2), pt(A - n * .8 + d * 3.2)]))
    sl = part_mask(lambda dr: poly(dr, [pt(A - n * 1 + d * 3), pt(B + n * 1 + d * 3), pt(B + n * 3 + d * 40), pt(A - n * 3 + d * 40)]))
    palm = part_mask(lambda dr: poly(dr, [(10 + hx, 14 + hy), (13 + hx, 10 + hy), (29 + hx, 10 + hy), (32 + hx, 13 + hy),
                                          (31 + hx, 19 + hy), (pt(B)[0] - 1, pt(B)[1] - 1), (pt(A)[0] + 1, pt(A)[1]), (11 + hx, 19 + hy)]))
    th = part_mask(lambda dr: poly(dr, [(27 + hx, 15 + hy), (31 + hx, 15 + hy), (35 + hx, 18 + hy), (38 + hx, 22 + hy),
                                        (37 + hx, 25 + hy), (34 + hx, 25 + hy), (28 + hx, 21 + hy)]))
    P[sl] = SLV
    P[palm] = PALM
    for k, (x0, x1, ty) in enumerate(fing):
        m = part_mask(lambda dr: capsule(dr, x0 + hx, ty + hy, x1 + hx, 14 + hy))
        P[m & ((P != PALM) | (np.arange(FH)[:, None] < 12 + hy))] = F1 + k
    P[th] = TH
    P[cf] = CF
    return P, (A, B, d, n)


def shade(P, ramp, mirror_light=False):
    """Colour a part map. Light from the top-left (top-right edges count as lit when mirrored)."""
    H, W = P.shape
    out = np.zeros((H, W, 4), np.uint8)
    get = lambda y, x: P[y, x] if 0 <= y < H and 0 <= x < W else EMPTY
    lit_dx = 1 if mirror_light else -1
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
                if ls != p: col = r[2]
                elif ds != p: col = r[0]
                if up != p and up not in FINGERS and ls == p and ds == p: col = r[2]
            elif p == PALM:
                if up != p and up not in FINGERS: col = r[2]
                elif ls not in SKIN_PARTS: col = r[2]
                elif dn not in SKIN_PARTS or ds not in SKIN_PARTS: col = r[0]
                elif get(y - 1, x) in FINGERS or get(y - 2, x) in FINGERS: col = r[2]   # knuckle ridge catches light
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
                for q in (get(y - 1, x), get(y, x - 1 if not mirror_light else x + 1)):
                    if q in (PALM,) and get(y + 1, x) == TH: pass
                if get(y, x - lit_dx) == PALM and get(y - 1, x) != EMPTY: out[y, x] = (*line, 255)
            if p in SKIN_PARTS and get(y + 1, x) == CF: out[y, x] = (*ramp[0], 255)
    # silhouette outline (not along the bottom edge: the sleeve continues off-screen)
    sil = P != EMPTY
    ol = np.zeros_like(sil)
    ol[1:, :] |= sil[:-1, :]; ol[:-1, :] |= sil[1:, :]; ol[:, 1:] |= sil[:, :-1]; ol[:, :-1] |= sil[:, 1:]
    ol &= ~sil
    out[ol] = (*INK, 255)
    # skin side of the silhouette: soften the outline next to skin into the dark skin line on the inside
    for y in range(H):
        for x in range(W):
            if P[y, x] in FINGERS and get(y - 1, x) == EMPTY and get(y - 2, x) == EMPTY:
                pass
    return out


def folds(img, P, ax, mirror=False):
    """Two sleeve creases running along the forearm (shadow) with a lit edge beside each."""
    A, B, d, n = ax
    for t0, t1, off in ((7, 15, 0.42), (12, 22, 0.7)):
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
