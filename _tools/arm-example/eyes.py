"""The arm's eyes: one camera over the belt, a Boxes model from Heura Studios (the download's own runtime/detect.py and
its packed model.onnx), and plain code that turns boxes into parts on the belt: where each is in meters, how fast it
rides, and its color by a vote over the frames it was seen in."""
import io
import os
import sys
import time

import numpy as np
import pybullet as p
from PIL import Image

import cell as C

APP = os.environ.get("HEURA_APP", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "heurastudios-app"))
EYE = (-1.10, -0.80, 1.20)        # the camera, above the belt's near side and upstream of the arm
LOOK = (-0.20, 0.05, 0.30)
FOV = 40
W, H = 640, 480
EVERY = 16                        # physics steps between looks: 15 a second
PLANE = C.BELT_TOP + 0.02         # a part's middle, about
JOIN = 0.07                       # m: a box this near where a part was heading is that part
FORGET = 1.2                      # s: a part not seen this long, out of the camera's sight, is let go
CONFIRM = 3                       # looks before a part is told to the arm


def matrices(cid):
    view = p.computeViewMatrix(EYE, LOOK, (0, 0, 1), physicsClientId=cid)
    proj = p.computeProjectionMatrixFOV(FOV, W / H, 0.05, 8.0, physicsClientId=cid)
    return view, proj


def _mats(view, proj):
    V = np.array(view, dtype=float).reshape(4, 4).T
    P = np.array(proj, dtype=float).reshape(4, 4).T
    return P @ V


def to_world(u, v, view, proj, z=PLANE):
    """a point of the picture (fractions of its width and height) -> where that ray meets the plane at height z"""
    M = np.linalg.inv(_mats(view, proj))
    x, y = 2 * u - 1, 1 - 2 * v
    a = M @ np.array([x, y, -1.0, 1.0])
    b = M @ np.array([x, y, 1.0, 1.0])
    a, b = a[:3] / a[3], b[:3] / b[3]
    s = (z - a[2]) / (b[2] - a[2])
    return a + s * (b - a)


def to_picture(point, view, proj):
    """a point in the world -> (u, v) as fractions of the picture"""
    q = _mats(view, proj) @ np.array([point[0], point[1], point[2], 1.0])
    q = q[:3] / q[3]
    return (q[0] + 1) / 2, (1 - q[1]) / 2


def boxes_from_mask(cell, mask, min_px=40):
    """the parts in a picture, exactly, from the renderer's object mask: [{"label", "box": [x, y, w, h]}] as fractions"""
    out = []
    h, w = mask.shape
    for part in cell.parts.values():
        if part.body is None:
            continue
        ys, xs = np.nonzero(mask == part.body)
        if len(xs) < min_px:
            continue
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        out.append({"label": part.label, "box": [x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h], "n": part.n,
                    "px": int(len(xs)), "state": part.state})
    return out


def picture(cell, seg=False):
    view, proj = matrices(cell.cid)
    rgb, mask, _, _ = cell.look(EYE, LOOK, FOV, W, H, seg=seg)
    return rgb, mask, view, proj


def as_camera_frame(rgb):
    """what a camera would hand the runtime: a JPEG, as the Studio keeps a clip's frames"""
    buf = io.BytesIO()
    Image.fromarray(rgb).save(buf, "JPEG", quality=92)
    buf.seek(0)
    return Image.open(buf).convert("RGB")


class Track:
    def __init__(self, k, t, xy, label, score):
        self.id, self.hits, self.seen = k, 1, t
        self.obs = [(t, xy[0], xy[1])]
        self.votes = {label: score}
        self.vx, self.vy = 0.0, 0.0

    @property
    def label(self):
        return max(self.votes, key=self.votes.get)

    def where(self, t):
        tl, x, y = self.obs[-1]
        return np.array([x + self.vx * (t - tl), y + self.vy * (t - tl)])

    def add(self, t, xy, label, score):
        self.obs.append((t, xy[0], xy[1]))
        self.obs = [o for o in self.obs if t - o[0] <= 1.5]
        self.hits += 1
        self.seen = t
        self.votes[label] = self.votes.get(label, 0.0) + score
        if len(self.obs) >= 2:
            ts = np.array([o[0] for o in self.obs])
            xs = np.array([o[1] for o in self.obs])
            ys = np.array([o[2] for o in self.obs])
            ts = ts - ts.mean()
            if np.ptp(ts) > 0.05:
                self.vx = float((ts * (xs - xs.mean())).sum() / (ts * ts).sum())
                self.vy = float((ts * (ys - ys.mean())).sum() / (ts * ts).sum())


class Eyes:
    """a source for the arm (as control.Truth): the parts the camera has seen on the belt"""

    name = "eyes"

    def __init__(self, cell, model_dir, confidence=0.4, record=None):
        sys.path.insert(0, f"{APP}/runtime")
        from detect import Detector   # the download's own runtime
        self.det = Detector(model_dir, confidence=confidence)
        self.cell = cell
        self.tracks, self.next_id = {}, 1
        self.gone = set()
        self.last_look = -1.0
        self.found = []                # the last look's boxes (for the video)
        self.view, self.proj = matrices(cell.cid)
        self.ms = []
        self.arm = None
        self.record = record

    def update(self, t):
        if self.cell.steps % EVERY != 0:
            return
        rgb, mask, view, proj = picture(self.cell, seg=self.record is not None)
        frame = as_camera_frame(rgb)
        began = time.perf_counter()
        found = self.det.find(frame)
        self.ms.append((time.perf_counter() - began) * 1000)
        self.found = found
        if self.record is not None:
            self.record(t, rgb, mask, found)
        held_uv = None
        if self.cell.held is not None:
            held_uv = to_picture(self.cell.tip()[0] - np.array([0, 0, 0.02]), view, proj)
        for f in found:
            x, y, w, h = f["box"]
            u, v = x + w / 2, y + h / 2
            if held_uv is not None and x - 0.03 <= held_uv[0] <= x + w + 0.03 and y - 0.03 <= held_uv[1] <= y + h + 0.03:
                continue   # (the part on the cup)
            xy = to_world(u, v, view, proj)[:2]
            if abs(xy[1]) > C.BELT_HALF_W + 0.03 or not (C.BELT_X0 < xy[0] < C.BELT_X1):
                continue   # (in a bin, on the floor: not on the belt)
            best, near = None, JOIN
            for tr in self.tracks.values():
                d = np.linalg.norm(tr.where(t) - xy)
                if d < near:
                    best, near = tr, d
            if best is None:
                if any(np.linalg.norm(xy - g) < 0.08 for g in self._gone_near(t)):
                    continue   # (the part just picked, still in sight under the cup)
                best = self.tracks[self.next_id] = Track(self.next_id, t, xy, f["label"], f["score"])
                self.next_id += 1
            else:
                best.add(t, xy, f["label"], f["score"])
        for k in [k for k, tr in self.tracks.items() if t - tr.seen > FORGET or tr.where(t)[0] > C.BELT_X1]:
            del self.tracks[k]

    def _gone_near(self, t):
        return [g for (tg, g) in getattr(self, "_recent", []) if t - tg < 1.0]

    def parts(self, t):
        out = []
        for tr in self.tracks.values():
            if tr.hits < CONFIRM or tr.id in self.gone:
                continue
            xy = tr.where(t)
            out.append({"id": tr.id, "label": tr.label, "pos": np.array([xy[0], xy[1], C.BELT_TOP + 0.045]),
                        "vel": np.array([tr.vx, tr.vy, 0.0]), "t": t})
        return out

    def picked(self, track_id):
        tr = self.tracks.pop(track_id, None)
        self.gone.add(track_id)
        if tr is not None:
            self._recent = getattr(self, "_recent", []) + [(self.cell.t, tr.where(self.cell.t))]
