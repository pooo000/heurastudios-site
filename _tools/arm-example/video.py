"""The video: one run of the line with the eyes in charge, repainted black for clarity (the eyes saw the normal
render; this is drawn from the renderer's object mask). Left, 960 x 720: the eye camera, with the boxes the eyes drew at
their latest look and a bar of numbers. Right, 720 x 720: the whole cell, each bin's count over it, and a ring around
the part the arm is going for, where the eyes put it."""
import json
import math
import os
import subprocess
import sys

import numpy as np
import pybullet as p
from PIL import Image, ImageDraw, ImageFont

import cell as C
import control as K
import eyes as E

FONTS = os.path.join(os.path.dirname(__file__), "fonts", "package", "files")
INK = (224, 222, 244)            # Rosé Pine text
MUTED = (144, 140, 170)          # Rosé Pine subtle
DARK = (25, 23, 36)              # Rosé Pine base
BELT = (31, 29, 46)              # surface
STRIPE = (44, 41, 64)
RAIL = (64, 61, 82)              # highlight med
BIN = (38, 35, 58)               # overlay
RGB = {k: tuple(int(round(v * 255)) for v in C.COLORS[k]) for k in C.LABELS}
LW, LH, RW = 960, 720, 720
SHOW_EYE, SHOW_LOOK, SHOW_FOV = (1.55, -1.30, 1.70), (-0.12, 0.42, 0.22), 47
FPS = 30


def font(size, weight=400):
    return ImageFont.truetype(os.path.join(FONTS, f"roboto-mono-latin-{weight}-normal.woff"), size)


def paint(cell, rgb, mask, stripes):
    """the normal render -> black, the belt and bins dark, the arm white, the parts in their colors"""
    rgb = rgb.astype(np.float32)
    lum = rgb.mean(axis=2) / 255.0
    out = np.zeros_like(rgb)

    def put(sel, color, lo=0.75, hi=1.25):
        if sel.any():
            k = lo + (hi - lo) * np.clip(lum[sel] / 0.55, 0, 1.4)
            out[sel] = np.clip(np.array(color, np.float32)[None, :] * k[:, None], 0, 255)

    put(mask == cell.belt_body, BELT, 0.9, 1.1)
    if stripes is not None:
        on = (mask == cell.belt_body) & stripes
        out[on] = STRIPE
    for b in cell.frame:
        put(mask == b, RAIL)
    for label, bodies in cell.bins.items():
        for b in bodies[:-1]:
            put(mask == b, BIN, 0.7, 1.4)
        sel = mask == bodies[-1]
        out[sel] = RGB[label]
    arm = mask == cell.arm
    if arm.any():
        k = np.clip(0.35 + 0.95 * lum[arm], 0.3, 1.0)
        out[arm] = np.array([236, 234, 246], np.float32)[None, :] * k[:, None]
    for part in cell.parts.values():
        if part.body is None:
            continue
        sel = mask == part.body
        if sel.any():
            out[sel] = np.clip(rgb[sel] * 1.12, 0, 255)
    return out.astype(np.uint8)


def stripe_mask(cell, view, proj, w, h):
    """lines across the belt every 15 cm, riding with it (the belt is one flat body: this is how it shows it moves)"""
    img = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(img)
    gap = 0.15
    off = (cell.belt * cell.t) % gap
    x = C.BELT_X0 + off
    while x < C.BELT_X1:
        a = E.to_picture((x, -C.BELT_HALF_W, C.BELT_TOP + 0.001), view, proj)
        b = E.to_picture((x, C.BELT_HALF_W, C.BELT_TOP + 0.001), view, proj)
        d.line([(a[0] * w, a[1] * h), (b[0] * w, b[1] * h)], fill=255, width=2)
        x += gap
    return np.asarray(img) > 0


class Chips:
    """label chips that don't sit on each other"""

    def __init__(self):
        self.placed = []

    def place(self, x, y, w, h, below_y, limit_w, limit_h):
        tries = [(x, y - h), (x, below_y), (x, y - 2 * h - 2), (x, below_y + h + 2)]
        for tx, ty in tries:
            tx = min(max(0, tx), limit_w - w)
            ty = min(max(0, ty), limit_h - h)
            r = (tx, ty, tx + w, ty + h)
            if all(r[2] <= q[0] or r[0] >= q[2] or r[3] <= q[1] or r[1] >= q[3] for q in self.placed):
                self.placed.append(r)
                return tx, ty
        tx, ty = tries[0]
        self.placed.append((tx, ty, tx + w, ty + h))
        return tx, ty


def draw_boxes(img, found, w, h):
    d = ImageDraw.Draw(img)
    f = font(17, 500)
    chips = Chips()
    for g in sorted(found, key=lambda g: g["box"][1]):
        x, y, bw, bh = g["box"]
        pad = 5
        x0, y0, x1, y1 = x * w - pad, y * h - pad, (x + bw) * w + pad, (y + bh) * h + pad
        col = RGB[g["label"]]
        d.rectangle([x0, y0, x1, y1], outline=col, width=3)
        text = f"{g['label']} {g['score']:.2f}"
        tb = d.textbbox((0, 0), text, font=f)
        cw, ch = tb[2] - tb[0] + 12, tb[3] - tb[1] + 10
        cx, cy = chips.place(x0, y0, cw, ch, y1, w, h)
        d.rectangle([cx, cy, cx + cw, cy + ch], fill=col)
        d.text((cx + 6 - tb[0], cy + 5 - tb[1]), text, fill=DARK, font=f)


def bar(img, text_items, y, w):
    d = ImageDraw.Draw(img)
    d.rectangle([0, y, w, img.height], fill=(0, 0, 0))
    d.line([(0, y), (w, y)], fill=(38, 35, 58), width=1)
    f = font(19, 400)
    x = 24
    for t in text_items:
        d.text((x, y + 13), t, fill=INK, font=f)
        x += d.textlength(t, font=f) + 44


def frame(cell, arm, src, tally):
    # left: the eye camera, big
    view, proj = E.matrices(cell.cid)
    nolight = dict(cell.light)
    nolight["shadow"] = 0
    rgb, mask, _, _ = cell.look(E.EYE, E.LOOK, E.FOV, LW, LH, light=nolight)
    left = Image.fromarray(paint(cell, rgb, mask, stripe_mask(cell, view, proj, LW, LH)))
    draw_boxes(left, getattr(src, "found", []), LW, LH)
    say = arm.say or "waiting for a part"
    bar(left, [f"belt {cell.belt:.2f} m/s", f"sorted {tally['sorted']} · right {tally['right']}", f"arm: {say}"], LH - 48, LW)
    # right: the cell
    sview = p.computeViewMatrix(SHOW_EYE, SHOW_LOOK, (0, 0, 1), physicsClientId=cell.cid)
    sproj = p.computeProjectionMatrixFOV(SHOW_FOV, 1.0, 0.05, 8.0, physicsClientId=cell.cid)
    srgb, smask, _, _ = cell.look(SHOW_EYE, SHOW_LOOK, SHOW_FOV, RW, LH, light=nolight)
    right = Image.fromarray(paint(cell, srgb, smask, stripe_mask(cell, sview, sproj, RW, LH)))
    d = ImageDraw.Draw(right)
    f = font(17, 500)
    for label, x in C.BIN_XS.items():   # each bin's count, in a chip of its color (legible over the arm too)
        u, v = E.to_picture((x, C.BIN_Y + C.BIN_IN / 2, C.BIN_WALL + 0.06), sview, sproj)
        text = f"{label} {tally['bins'][label]}"
        tb = d.textbbox((0, 0), text, font=f)
        cw, ch = tb[2] - tb[0] + 12, tb[3] - tb[1] + 10
        cx, cy = u * RW - cw / 2, v * LH - ch - 14
        d.rectangle([cx, cy, cx + cw, cy + ch], fill=RGB[label])
        d.text((cx + 6 - tb[0], cy + 5 - tb[1]), text, fill=DARK, font=f)
    if arm.state in ("meeting", "descending") and arm.target is not None:
        pos = arm._where(arm.target, cell.t)
        u, v = E.to_picture((pos[0], pos[1], C.BELT_TOP + 0.02), sview, sproj)
        r = 17
        d.ellipse([u * RW - r, v * LH - r, u * RW + r, v * LH + r], outline=RGB[arm.target["label"]], width=2)
    out = Image.new("RGB", (LW + RW, LH), (0, 0, 0))
    out.paste(left, (0, 0))
    out.paste(right, (LW, 0))
    ImageDraw.Draw(out).line([(LW, 0), (LW, LH)], fill=(38, 35, 58), width=1)
    return out


def tally_of(cell):
    bins = {k: 0 for k in C.LABELS}
    right = sorted_ = 0
    for part in cell.parts.values():
        if part.state == "bin":
            bins[part.where] += 1
            sorted_ += 1
            right += part.where == part.label
    return {"bins": bins, "sorted": sorted_, "right": right}


def run(seed, model_dir, seconds, out_dir, start=0.0, belt=0.20, preview=None):
    os.makedirs(out_dir, exist_ok=True)
    cell = C.Cell(seed=seed, belt=belt, gap=(2.4, 4.0))
    src = E.Eyes(cell, model_dir) if model_dir else K.Truth(cell)
    arm = K.Arm(cell, src)
    k = 0
    every = C.HZ // FPS
    while cell.t < seconds:
        src.update(cell.t)
        arm.tick()
        cell.step()
        if cell.t >= start and cell.steps % every == 0:
            img = frame(cell, arm, src, tally_of(cell))
            img.save(f"{out_dir}/{k:05d}.png")
            k += 1
            if preview and k >= preview:
                break
    stats = tally_of(cell)
    stats.update(seed=seed, frames=k, picks=arm.picks, misses=arm.misses, log=[list(map(str, l)) for l in arm.log],
                 eyes_ms=(float(np.median(src.ms)) if getattr(src, "ms", None) else None))
    json.dump(stats, open(f"{out_dir}/stats.json", "w"), indent=1)
    cell.close()
    return stats


if __name__ == "__main__":
    seed, model, seconds, out = int(sys.argv[1]), sys.argv[2], float(sys.argv[3]), sys.argv[4]
    start = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
    print(json.dumps(run(seed, None if model == "truth" else model, seconds, out, start=start)))
