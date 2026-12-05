"""the cell from above, in the drone post's map look: black, the belt dark, the arm and its reach, the bins in their
colors, the camera and what it sees of the belt"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import pybullet as p
import cell as C, eyes as E

W = H = 720
S = 240.0                       # px a metre
X0, Y0 = -1.64, 1.30            # the world at the picture's top-left
def px(x, y): return ((x - X0) * S, (Y0 - y) * S)
def font(size, w=400): return ImageFont.truetype(f"fonts/RobotoMono-{w}.ttf", size)
INK, MUTED, SUB = (224, 222, 244), (110, 106, 134), (144, 140, 170)
RGB = {k: tuple(int(round(v * 255)) for v in C.COLORS[k]) for k in C.LABELS}

img = Image.new("RGB", (W, H), (0, 0, 0))
d = ImageDraw.Draw(img)
# what the camera sees of the belt: its picture's edges, on the belt's plane
cid = p.connect(p.DIRECT)
view, proj = E.matrices(cid)
p.disconnect(cid)
edge = [(u, 0.0) for u in np.linspace(0, 1, 30)] + [(1.0, v) for v in np.linspace(0, 1, 30)] + \
       [(u, 1.0) for u in np.linspace(1, 0, 30)] + [(0.0, v) for v in np.linspace(1, 0, 30)]
foot = [E.to_world(u, v, view, proj, z=C.BELT_TOP)[:2] for u, v in edge]
foot = [px(min(max(x, -3), 3), min(max(y, -3), 3)) for x, y in foot]
view_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(view_layer).polygon(foot, fill=(38, 35, 58, 110))
img.paste(view_layer, (0, 0), view_layer)
# the belt, its rails, and lines across it every 15 cm
d.rectangle([*px(C.BELT_X0, C.BELT_HALF_W), *px(C.BELT_X1, -C.BELT_HALF_W)], fill=(31, 29, 46))
for side in (-1, 1):
    a, b = px(C.BELT_X0, side * (C.BELT_HALF_W + 0.012)), px(C.BELT_X1, side * (C.BELT_HALF_W + 0.012))
    d.line([a, b], fill=(64, 61, 82), width=3)
x = C.BELT_X0 + 0.05
while x < C.BELT_X1:
    d.line([px(x, C.BELT_HALF_W), px(x, -C.BELT_HALF_W)], fill=(44, 41, 64), width=2)
    x += 0.15
# where the cup can come down on it
r0, r1 = px(-0.42, C.BELT_HALF_W + 0.05), px(0.42, -C.BELT_HALF_W - 0.05)
d.rectangle([r0, r1], outline=(144, 140, 170), width=2)
# parts riding it
for (x, y, lab) in ((-1.30, 0.06, "blue"), (-0.82, -0.08, "red"), (-0.30, 0.03, "green"), (0.62, -0.05, "red")):
    cx, cy = px(x, y)
    d.rounded_rectangle([cx - 7, cy - 7, cx + 7, cy + 7], radius=3, fill=RGB[lab])
# the bins
for lab, bx in C.BIN_XS.items():
    a, b = px(bx - C.BIN_IN / 2, C.BIN_Y + C.BIN_IN / 2), px(bx + C.BIN_IN / 2, C.BIN_Y - C.BIN_IN / 2)
    d.rectangle([a, b], fill=(38, 35, 58), outline=RGB[lab], width=3)
    t = lab
    tl = d.textlength(t, font=font(22))
    d.text(((a[0] + b[0]) / 2 - tl / 2, (a[1] + b[1]) / 2 - 14), t, fill=RGB[lab], font=font(22))
# the arm: its base, and the line its cup takes from the belt to a bin (joint moves swing it round its base)
ax, ay = px(*C.ARM_BASE[:2])
d.ellipse([ax - 18, ay - 18, ax + 18, ay + 18], fill=(236, 234, 246))
d.ellipse([ax - 6, ay - 6, ax + 6, ay + 6], fill=(0, 0, 0))
# the camera, and its direction
cx, cy = px(*E.EYE[:2])
lx, ly = px(*E.LOOK[:2])
v = np.array([lx - cx, ly - cy]); v = v / np.linalg.norm(v); n = np.array([-v[1], v[0]])
tip = np.array([cx, cy]) + v * 16
d.polygon([tuple(tip), tuple(np.array([cx, cy]) - v * 8 + n * 9), tuple(np.array([cx, cy]) - v * 8 - n * 9)], fill=INK)
# words
f = font(24)
d.text((ax + 28, ay - 15), "arm", fill=INK, font=f)
d.text((cx + 20, cy + 2), "camera", fill=INK, font=f)
d.text((r0[0] - 6, r1[1] + 10), "where the cup reaches", fill=SUB, font=font(22))
bx0, by0 = px(C.BELT_X0, -C.BELT_HALF_W)
d.text((bx0 + 4, by0 + 10), "belt  ->", fill=SUB, font=f)
d.text((px(0.48, 0.72)[0], px(0.48, 0.72)[1]), "what the\ncamera sees", fill=SUB, font=font(22))
# a scale
s0 = px(0.50, -0.62); s1 = px(1.00, -0.62)
d.line([s0, s1], fill=SUB, width=2)
for e in (s0, s1):
    d.line([(e[0], e[1] - 5), (e[0], e[1] + 5)], fill=SUB, width=2)
d.text((s0[0] + 4, s0[1] + 10), "50 cm", fill=SUB, font=font(22))
img.save("blog/arm-cell-map.jpg", quality=90)
print("ok", img.size)
