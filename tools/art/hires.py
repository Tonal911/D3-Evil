"""Paint-then-pixelate helpers.
Everything is painted big and smooth on a supersampled canvas (S hi-res px per final pixel),
then shrunk to the final pixel grid, palette-reduced and outlined so it reads as pixel art."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 4  # supersample factor


class Canvas:
    def __init__(self, w, h, bg=(0, 0, 0, 0)):
        """w, h in FINAL pixels."""
        self.w, self.h = w, h
        self.im = Image.new('RGBA', (w * S, h * S), bg)
        self.d = ImageDraw.Draw(self.im)

    @staticmethod
    def _c(c):
        if c is None: return None
        return tuple(c) if len(c) == 4 else tuple(c) + (255,)

    def rect(self, x, y, w, h, c):
        if w <= 0 or h <= 0: return
        self.d.rectangle([x * S, y * S, (x + w) * S - 1, (y + h) * S - 1], fill=self._c(c))

    def rrect(self, x, y, w, h, r, c, outline=None, ow=1):
        if w <= 0 or h <= 0: return
        self.d.rounded_rectangle([x * S, y * S, (x + w) * S - 1, (y + h) * S - 1], radius=max(1, r * S), fill=self._c(c),
                                 outline=self._c(outline) if outline else None, width=int(ow * S))

    def ellipse(self, x, y, w, h, c, outline=None, ow=1):
        self.d.ellipse([x * S, y * S, (x + w) * S - 1, (y + h) * S - 1], fill=self._c(c) if c else None,
                       outline=self._c(outline) if outline else None, width=int(ow * S))

    def line(self, pts, c, w=1):
        self.d.line([(px * S, py * S) for px, py in pts], fill=self._c(c), width=max(1, int(w * S)), joint='curve')

    def poly(self, pts, c):
        self.d.polygon([(px * S, py * S) for px, py in pts], fill=self._c(c))

    def arc(self, x, y, w, h, a0, a1, c, wd=1):
        self.d.arc([x * S, y * S, (x + w) * S - 1, (y + h) * S - 1], a0, a1, fill=self._c(c), width=int(wd * S))

    def paste(self, img, x, y):
        """Paste a hi-res RGBA image at final coords."""
        self.im.alpha_composite(img, (int(x * S), int(y * S)))

    def shrink(self):
        return shrink(self.im)


def shrink(im):
    """Hi-res RGBA -> final-res RGBA with crisp alpha (premultiplied box filter)."""
    w, h = im.size[0] // S, im.size[1] // S
    a = np.asarray(im).astype(np.float32) / 255.0
    rgb = a[..., :3] * a[..., 3:4]
    rgb = rgb.reshape(h, S, w, S, 3).mean((1, 3)); al = a[..., 3].reshape(h, S, w, S).mean((1, 3))
    out = np.zeros((h, w, 4), np.float32)
    nz = al > 1e-4
    out[..., :3][nz] = rgb[nz] / al[nz][:, None]
    out[..., 3] = al
    out = (out * 255).clip(0, 255).astype(np.uint8)
    out[..., 3] = np.where(out[..., 3] >= 110, 255, 0)
    return Image.fromarray(out, 'RGBA')


def quantize(im, colors=96):
    """Reduce colours (keeps alpha)."""
    a = im.getchannel('A')
    rgb = im.convert('RGB').quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    rgb.putalpha(a)
    return rgb


def outline(im, color=None, darken=0.35, inner=False):
    """1px outline around opaque regions. color=None -> darkened neighbour colour."""
    arr = np.pad(np.array(im), ((1, 1), (1, 1), (0, 0)))
    A = arr[..., 3] > 0
    nb = np.zeros_like(A)
    src = np.zeros(arr.shape[:2] + (3,), np.float32); cnt = np.zeros(arr.shape[:2], np.float32)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        sh = np.roll(np.roll(A, dy, 0), dx, 1)
        nb |= sh
        col = np.roll(np.roll(arr[..., :3].astype(np.float32), dy, 0), dx, 1)
        src += col * sh[..., None]; cnt += sh
    edge = nb & ~A
    out = arr.copy()
    if color is None:
        c = (src[edge] / np.maximum(cnt[edge], 1)[:, None]) * darken
        out[edge, :3] = c.astype(np.uint8)
    else:
        out[edge, :3] = color[:3]
    out[edge, 3] = 255
    return Image.fromarray(out[1:-1, 1:-1], 'RGBA')


def soft_shadow(im, blur=3, alpha=90, dy=2):
    """Blurred drop shadow from an RGBA hi-res layer."""
    a = im.getchannel('A').point(lambda v: alpha if v > 0 else 0)
    sh = Image.new('RGBA', im.size, (20, 16, 30, 0)); sh.putalpha(a)
    sh = sh.filter(ImageFilter.GaussianBlur(blur * S))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0)); out.alpha_composite(sh, (0, int(dy * S)))
    return out


def shade(c, k):
    """k<1 darker, k>1 lighter."""
    if k <= 1: return tuple(int(v * k) for v in c[:3])
    return tuple(int(v + (255 - v) * (k - 1)) for v in c[:3])
