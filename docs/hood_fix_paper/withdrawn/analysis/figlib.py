# Small drawing toolkit for the hood-fix paper figures (PIL, supersampled).
import math
from PIL import Image, ImageDraw, ImageFont

SS = 2
FONTS = {
    'r': 'C:/Windows/Fonts/arial.ttf',
    'b': 'C:/Windows/Fonts/arialbd.ttf',
    'i': 'C:/Windows/Fonts/ariali.ttf',
    'bi': 'C:/Windows/Fonts/arialbi.ttf',
}
_fc = {}


def F(size, style='r'):
    key = (size, style)
    if key not in _fc:
        _fc[key] = ImageFont.truetype(FONTS[style], int(round(size * SS)))
    return _fc[key]


# palette (RGB)
INK = (17, 24, 39)
MUTED = (71, 85, 105)
GRID = (224, 228, 235)
FAINT = (241, 243, 246)
GREEN = (21, 128, 61)
GREEN_D = (20, 83, 45)
GREEN_L = (187, 247, 208)
RED = (185, 28, 28)
RED_L = (254, 202, 202)
AMBER = (180, 83, 9)
AMBER_L = (253, 230, 138)
BLUE = (29, 78, 216)
BLUE_D = (30, 58, 138)
BLUE_L = (191, 219, 254)
WHITE = (255, 255, 255)
PAPER = (252, 252, 250)


class Fig:
    def __init__(self, w, h, bg=PAPER):
        self.w, self.h = w, h
        self.im = Image.new('RGBA', (w * SS, h * SS), bg + (255,))
        self.d = ImageDraw.Draw(self.im, 'RGBA')

    def save(self, path):
        self.im.convert('RGB').resize((self.w, self.h), Image.LANCZOS).save(path)

    # --- basic shapes in final-pixel coordinates ---
    def line(self, x0, y0, x1, y1, col=INK, w=1.5, dash=None, alpha=255):
        x0, y0, x1, y1 = x0 * SS, y0 * SS, x1 * SS, y1 * SS
        if dash is None:
            self.d.line([(x0, y0), (x1, y1)], fill=col + (alpha,), width=max(1, int(round(w * SS))))
            return
        L = math.hypot(x1 - x0, y1 - y0)
        if L < 1e-6:
            return
        ux, uy = (x1 - x0) / L, (y1 - y0) / L
        on, off = dash[0] * SS, dash[1] * SS
        pos = 0.0
        while pos < L:
            a = pos
            b = min(L, pos + on)
            self.d.line([(x0 + ux * a, y0 + uy * a), (x0 + ux * b, y0 + uy * b)], fill=col + (alpha,), width=max(1, int(round(w * SS))))
            pos += on + off

    def poly(self, pts, fill=None, outline=None, w=1.5, alpha=255):
        p = [(x * SS, y * SS) for x, y in pts]
        if fill is not None:
            self.d.polygon(p, fill=fill + (alpha,))
        if outline is not None:
            self.d.line(p + [p[0]], fill=outline + (255,), width=max(1, int(round(w * SS))), joint='curve')

    def rect(self, x0, y0, x1, y1, fill=None, outline=None, w=1.5, r=0, alpha=255):
        box = [x0 * SS, y0 * SS, x1 * SS, y1 * SS]
        if r:
            self.d.rounded_rectangle(box, radius=r * SS, fill=(fill + (alpha,)) if fill else None, outline=(outline + (255,)) if outline else None, width=max(1, int(round(w * SS))))
        else:
            self.d.rectangle(box, fill=(fill + (alpha,)) if fill else None, outline=(outline + (255,)) if outline else None, width=max(1, int(round(w * SS))))

    def circle(self, cx, cy, r, fill=None, outline=None, w=1.5, alpha=255):
        box = [(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS]
        self.d.ellipse(box, fill=(fill + (alpha,)) if fill else None, outline=(outline + (255,)) if outline else None, width=max(1, int(round(w * SS))))

    def text(self, x, y, s, size=14, style='r', col=INK, anchor='la', align='left'):
        self.d.text((x * SS, y * SS), s, font=F(size, style), fill=col + (255,), anchor=anchor, align=align)

    def text_w(self, s, size=14, style='r'):
        b = self.d.textbbox((0, 0), s, font=F(size, style))
        return (b[2] - b[0]) / SS

    def para(self, x, y, s, size=13, style='r', col=INK, lh=1.32, width=None, align='left'):
        """Draw text with \n; returns y after the block."""
        lines = []
        for part in s.split('\n'):
            if width is None:
                lines.append(part)
                continue
            words = part.split(' ')
            cur = ''
            for wd in words:
                t = (cur + ' ' + wd).strip()
                if self.text_w(t, size, style) <= width or not cur:
                    cur = t
                else:
                    lines.append(cur)
                    cur = wd
            lines.append(cur)
        step = size * lh
        for ln in lines:
            a = {'left': 'la', 'center': 'ma', 'right': 'ra'}[align]
            xx = x if align == 'left' else (x + width / 2 if align == 'center' and width else x)
            self.text(xx, y, ln, size, style, col, anchor=a)
            y += step
        return y

    def arrow(self, x0, y0, x1, y1, col=INK, w=2, head=9, dash=None):
        self.line(x0, y0, x1, y1, col, w, dash)
        ang = math.atan2(y1 - y0, x1 - x0)
        a1 = ang + math.radians(152)
        a2 = ang - math.radians(152)
        p = [(x1, y1), (x1 + head * math.cos(a1), y1 + head * math.sin(a1)), (x1 + head * math.cos(a2), y1 + head * math.sin(a2))]
        self.poly(p, fill=col)

    def dashed_poly(self, pts, col=INK, w=1.5, dash=(5, 4), alpha=255):
        import bisect
        cum = [0.0]
        for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
            cum.append(cum[-1] + math.hypot(x1 - x0, y1 - y0))
        L = cum[-1]
        if L <= 0:
            return
        on, off = dash

        def at(s):
            i = max(0, min(len(pts) - 2, bisect.bisect_right(cum, s) - 1))
            seg = cum[i + 1] - cum[i]
            f = (s - cum[i]) / seg if seg > 1e-9 else 0.0
            return (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f)
        s = 0.0
        while s < L:
            a, b = s, min(L, s + on)
            seg = [at(a)]
            for k in range(len(pts)):
                if a < cum[k] < b:
                    seg.append(pts[k])
            seg.append(at(b))
            if len(seg) > 1:
                self.poly(seg, outline=col, w=w, alpha=alpha)
            s += on + off

    def arc(self, cx, cy, r, a0, a1, col=INK, w=2, dash=None, n=80):
        pts = [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
        if dash is None:
            self.poly(pts, outline=col, w=w)
        else:
            # dashed polyline by arc length
            L = abs(math.radians(a1 - a0)) * r
            on, off = dash
            pos = 0.0
            while pos < L:
                b = min(L, pos + on)
                i0 = pos / L * n; i1 = b / L * n
                seg = []
                k = i0
                while k < i1:
                    t = k / n
                    seg.append((cx + r * math.cos(math.radians(a0 + (a1 - a0) * t)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * t))))
                    k += 0.5
                t = i1 / n
                seg.append((cx + r * math.cos(math.radians(a0 + (a1 - a0) * t)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * t))))
                if len(seg) > 1:
                    self.poly(seg, outline=col, w=w)
                pos += on + off

    def badge(self, x, y, s, fill, col=WHITE, size=13, padx=8, pady=4, r=5, style='b'):
        wd = self.text_w(s, size, style) + 2 * padx
        ht = size * 1.35 + 2 * pady
        self.rect(x, y, x + wd, y + ht, fill=fill, r=r)
        self.text(x + wd / 2, y + ht / 2, s, size, style, col, anchor='mm')
        return wd

    def panel(self, x0, y0, x1, y1, title=None, sub=None, num=None):
        self.rect(x0, y0, x1, y1, fill=WHITE, outline=GRID, w=1.2, r=10)
        if num:
            self.circle(x0 + 26, y0 + 27, 15, fill=INK)
            self.text(x0 + 26, y0 + 27, num, 15, 'b', WHITE, anchor='mm')
            tx = x0 + 50
        else:
            tx = x0 + 16
        if title:
            self.text(tx, y0 + 20, title, 17, 'b', INK)
        if sub:
            self.text(tx, y0 + 44, sub, 13, 'r', MUTED)


class Ax:
    """World rectangle [wx0,wx1] x [wy0,wy1] -> pixel box [px0,py0,px1,py1]. equal=True keeps 1:1 units."""
    def __init__(self, px0, py0, px1, py1, wx0, wx1, wy0, wy1, equal=True):
        self.wx0, self.wx1, self.wy0, self.wy1 = wx0, wx1, wy0, wy1
        sw = (px1 - px0) / (wx1 - wx0)
        sh = (py1 - py0) / (wy1 - wy0)
        if equal:
            self.s = min(sw, sh); self.sy = self.s
            wpx = (wx1 - wx0) * self.s; hpx = (wy1 - wy0) * self.s
            self.ox = px0 + (px1 - px0 - wpx) / 2
            self.oy = py0 + (py1 - py0 - hpx) / 2
        else:
            self.s = sw; self.sy = sh
            self.ox = px0; self.oy = py0

    def P(self, x, y):
        return (self.ox + (x - self.wx0) * self.s, self.oy + (self.wy1 - y) * self.sy)

    def X(self, x):
        return self.ox + (x - self.wx0) * self.s

    def Y(self, y):
        return self.oy + (self.wy1 - y) * self.sy
