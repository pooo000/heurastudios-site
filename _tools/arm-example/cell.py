"""The sorting cell: a KUKA iiwa with a suction cup beside a conveyor belt. Parts of three colors ride the belt; the
arm drops each in the bin of its color. PyBullet, Z up, meters, 240 steps a second.

The cell knows where every part really is (that's physics). The arm is never told: what it knows comes from its eyes
(eyes.py) or, for the reference runs, from the cell itself (Truth in control.py)."""
import math
import os
import random
import tempfile

import numpy as np
import pybullet as p
import pybullet_data

HZ = 240
DT = 1.0 / HZ

LABELS = ("red", "green", "blue")
COLORS = {"red": (0.922, 0.435, 0.573), "green": (0.561, 0.808, 0.627), "blue": (0.533, 0.690, 0.941)}

FLOOR_Z = 0.0
BELT_TOP = 0.30
BELT_HALF_W = 0.20
BELT_X0, BELT_X1 = -1.55, 1.05      # where the belt starts and ends
SPAWN_X = BELT_X0 + 0.10
LANE = 0.11                         # parts ride within this of the belt's middle
ARM_BASE = (0.0, 0.53, 0.0)
BIN_Y = 1.07
BIN_XS = {"red": -0.36, "green": 0.0, "blue": 0.36}
BIN_IN = 0.30                       # inside width and depth
BIN_WALL = 0.20                     # wall height
CUP = 7                             # the cup's link: its origin is the cup's tip

SHAPES = {
    "cube": {"box": (0.025, 0.025, 0.025)},
    "puck": {"cyl": (0.032, 0.032)},            # radius, height
    "block": {"box": (0.036, 0.024, 0.018)},
}


def _urdf_with_cup() -> str:
    """the iiwa's URDF with a suction cup on its flange: a fixed link whose origin is the cup's tip"""
    src = open(os.path.join(pybullet_data.getDataPath(), "kuka_iiwa", "model.urdf")).read()
    cup = """
  <link name="cup">
    <inertial><origin xyz="0 0 -0.04"/><mass value="0.1"/>
      <inertia ixx="1e-4" ixy="0" ixz="0" iyy="1e-4" iyz="0" izz="1e-4"/></inertial>
    <visual><origin xyz="0 0 -0.045"/><geometry><cylinder radius="0.018" length="0.07"/></geometry>
      <material name="CupGrey"><color rgba="0.8 0.8 0.84 1"/></material></visual>
    <visual><origin xyz="0 0 -0.006"/><geometry><cylinder radius="0.026" length="0.012"/></geometry>
      <material name="CupLip"><color rgba="0.3 0.3 0.33 1"/></material></visual>
    <collision><origin xyz="0 0 -0.04"/><geometry><cylinder radius="0.024" length="0.08"/></geometry></collision>
  </link>
  <joint name="cup_joint" type="fixed">
    <parent link="lbr_iiwa_link_7"/><child link="cup"/><origin xyz="0 0 0.125" rpy="0 0 0"/>
  </joint>
</robot>"""
    meshes = os.path.join(pybullet_data.getDataPath(), "kuka_iiwa", "meshes") + "/"
    out = src.replace('filename="meshes/', 'filename="' + meshes).replace("</robot>", cup)
    path = os.path.join(tempfile.gettempdir(), "iiwa_cup.urdf")
    with open(path, "w") as f:
        f.write(out)
    return path


class Part:
    def __init__(self, n, label, shape, body, color, height, born):
        self.n, self.label, self.shape, self.body, self.color = n, label, shape, body, color
        self.height, self.born = height, born
        self.state = "belt"        # belt, held, bin, missed, dropped
        self.where = None          # the bin it ended in
        self.ended = None


class Cell:
    """one run of the line. seed decides the parts, their timing and the light."""

    def __init__(self, seed=0, belt=0.20, gap=(2.4, 4.0), first=0.6, light_seed=None):
        self.rng = random.Random(seed)
        self.belt = belt
        self.gap = gap
        self.cid = p.connect(p.DIRECT)
        p.setGravity(0, 0, -9.81, physicsClientId=self.cid)
        p.setTimeStep(DT, physicsClientId=self.cid)
        p.setPhysicsEngineParameter(numSolverIterations=60, physicsClientId=self.cid)
        p.setAdditionalSearchPath(pybullet_data.getDataPath(), physicsClientId=self.cid)
        self.t = 0.0
        self.steps = 0
        self.parts = {}
        self.next_n = 1
        self.next_spawn = first
        self.held = None
        self.grip = None
        self._build()
        lr = random.Random(seed * 7 + 3 if light_seed is None else light_seed)
        self.light = {
            "lightDirection": [lr.uniform(-1, 1), lr.uniform(-1, 1), lr.uniform(1.2, 2.5)],
            "lightColor": [lr.uniform(0.92, 1.0)] * 3,
            "lightAmbientCoeff": lr.uniform(0.45, 0.65),
            "lightDiffuseCoeff": lr.uniform(0.40, 0.60),
            "lightSpecularCoeff": lr.uniform(0.05, 0.25),
            "shadow": 1,
        }

    # ---------------------------------------------------------------- the world
    def _box(self, half, pos, color, mass=0.0, orn=(0, 0, 0, 1)):
        c = self.cid
        col = p.createCollisionShape(p.GEOM_BOX, halfExtents=half, physicsClientId=c)
        vis = p.createVisualShape(p.GEOM_BOX, halfExtents=half, rgbaColor=list(color) + [1], physicsClientId=c)
        return p.createMultiBody(mass, col, vis, pos, orn, physicsClientId=c)

    def _build(self):
        c = self.cid
        self.floor = self._box((12, 12, 0.01), (0, 0, FLOOR_Z - 0.01), (0.33, 0.33, 0.35))
        self.belt_body = self._box((( BELT_X1 - BELT_X0) / 2, BELT_HALF_W, 0.02),
                                   ((BELT_X0 + BELT_X1) / 2, 0, BELT_TOP - 0.02), (0.17, 0.17, 0.19))
        self.frame = []
        for side in (-1, 1):   # the rails and the legs
            self.frame.append(self._box(((BELT_X1 - BELT_X0) / 2 + 0.02, 0.012, 0.03),
                                        ((BELT_X0 + BELT_X1) / 2, side * (BELT_HALF_W + 0.012), BELT_TOP - 0.015),
                                        (0.42, 0.42, 0.45)))
            for x in np.linspace(BELT_X0 + 0.1, BELT_X1 - 0.1, 4):
                self.frame.append(self._box((0.02, 0.02, (BELT_TOP - 0.06) / 2),
                                            (x, side * (BELT_HALF_W - 0.03), (BELT_TOP - 0.06) / 2), (0.3, 0.3, 0.33)))
        self.bins = {}
        for label, x in BIN_XS.items():
            parts, h, t = [], BIN_WALL, 0.012
            half_in = BIN_IN / 2
            parts.append(self._box((half_in + t, half_in + t, t / 2), (x, BIN_Y, t / 2), (0.24, 0.24, 0.27)))
            for dx, dy, hx, hy in ((-(half_in + t / 2), 0, t / 2, half_in + t), (half_in + t / 2, 0, t / 2, half_in + t),
                                   (0, -(half_in + t / 2), half_in, t / 2), (0, half_in + t / 2, half_in, t / 2)):
                parts.append(self._box((hx, hy, h / 2), (x + dx, BIN_Y + dy, h / 2), (0.36, 0.36, 0.39)))
            # a strip of the bin's color along its front rim, so a person can tell the bins apart
            r, g, b = COLORS[label]
            parts.append(self._box((half_in, t / 2 + 0.001, 0.018), (x, BIN_Y - (half_in + t / 2), h - 0.018), (r, g, b)))
            self.bins[label] = parts
        self.arm = p.loadURDF(_urdf_with_cup(), ARM_BASE, useFixedBase=True, physicsClientId=c)
        self.joints = list(range(7))
        for link in range(-1, 8):
            shade = 0.86 if link % 2 == 0 else 0.74
            if link != CUP:
                p.changeVisualShape(self.arm, link, rgbaColor=[shade, shade, shade + 0.03, 1], physicsClientId=c)
        self.home = [0.0, 0.55, 0.0, -1.35, 0.0, 1.25, 0.0]
        for j, q in zip(self.joints, self.home):
            p.resetJointState(self.arm, j, q, physicsClientId=c)
        self.lower = [p.getJointInfo(self.arm, j, physicsClientId=c)[8] for j in self.joints]
        self.upper = [p.getJointInfo(self.arm, j, physicsClientId=c)[9] for j in self.joints]
        self.ranges = [u - l for l, u in zip(self.lower, self.upper)]

    # ---------------------------------------------------------------- parts
    def _spawn(self):
        c, rng = self.cid, self.rng
        label = rng.choice(LABELS)
        shape = rng.choice(list(SHAPES))
        r, g, b = COLORS[label]
        k = rng.uniform(0.92, 1.06)   # parts of one color are never quite the same
        color = tuple(min(1.0, v * k + rng.uniform(-0.025, 0.025)) for v in (r, g, b))
        spec = SHAPES[shape]
        if "box" in spec:
            half = spec["box"]
            col = p.createCollisionShape(p.GEOM_BOX, halfExtents=half, physicsClientId=c)
            vis = p.createVisualShape(p.GEOM_BOX, halfExtents=half, rgbaColor=list(color) + [1], physicsClientId=c)
            height = 2 * half[2]
        else:
            rad, hgt = spec["cyl"]
            col = p.createCollisionShape(p.GEOM_CYLINDER, radius=rad, height=hgt, physicsClientId=c)
            vis = p.createVisualShape(p.GEOM_CYLINDER, radius=rad, length=hgt, rgbaColor=list(color) + [1],
                                      physicsClientId=c)
            height = hgt
        y = rng.uniform(-LANE, LANE)
        orn = p.getQuaternionFromEuler([0, 0, rng.uniform(-math.pi, math.pi)])
        body = p.createMultiBody(0.08, col, vis, (SPAWN_X, y, BELT_TOP + height / 2 + 0.002), orn, physicsClientId=c)
        p.changeDynamics(body, -1, lateralFriction=0.9, rollingFriction=0.001, spinningFriction=0.001,
                         physicsClientId=c)
        part = Part(self.next_n, label, shape, body, color, height, self.t)
        self.parts[part.n] = part
        self.next_n += 1
        lo, hi = self.gap
        self.next_spawn = self.t + rng.uniform(lo, hi)

    def pose(self, part):
        return p.getBasePositionAndOrientation(part.body, physicsClientId=self.cid)

    def _account(self, part):
        (x, y, z), _ = self.pose(part)
        for label, bx in BIN_XS.items():
            if abs(x - bx) < BIN_IN / 2 + 0.01 and abs(y - BIN_Y) < BIN_IN / 2 + 0.01 and z < BIN_WALL:
                part.state, part.where, part.ended = "bin", label, self.t
                return
        if part.state == "belt":
            if x > BELT_X1 + 0.04 and z < BELT_TOP - 0.05:
                part.state, part.ended = "missed", self.t
            elif z < BELT_TOP - 0.06:
                part.state, part.ended = "dropped", self.t
        elif part.state == "released" and z < 0.08:
            part.state, part.ended = "dropped", self.t

    # ---------------------------------------------------------------- time
    def step(self):
        c = self.cid
        if self.t >= self.next_spawn:
            self._spawn()
        for part in self.parts.values():
            if part.state != "belt":
                continue
            (x, y, z), _ = self.pose(part)
            if BELT_X0 < x < BELT_X1 and abs(y) < BELT_HALF_W and z < BELT_TOP + part.height:
                v, _w = p.getBaseVelocity(part.body, physicsClientId=c)
                p.resetBaseVelocity(part.body, [self.belt, 0.0, min(v[2], 0.0)], [0, 0, 0], physicsClientId=c)
        p.stepSimulation(physicsClientId=c)
        self.t += DT
        self.steps += 1
        if self.steps % 24 == 0:
            for part in list(self.parts.values()):
                if part.state in ("belt", "released"):
                    self._account(part)
                if part.state == "missed" and part.body is not None and self.t - part.ended > 1.5:
                    p.removeBody(part.body, physicsClientId=c)   # (off the end of the line, out of the way)
                    part.body = None

    # ---------------------------------------------------------------- the arm
    def tip(self):
        s = p.getLinkState(self.arm, CUP, computeForwardKinematics=True, physicsClientId=self.cid)
        return np.array(s[4]), s[5]

    def drive(self, target, down=True):
        """aim the cup's tip at target (pointing down): the joints' set points from inverse kinematics"""
        c = self.cid
        orn = p.getQuaternionFromEuler([0, math.pi, 0])
        q = p.calculateInverseKinematics(self.arm, CUP, list(target), orn, lowerLimits=self.lower,
                                         upperLimits=self.upper, jointRanges=self.ranges, restPoses=self.home,
                                         maxNumIterations=60, residualThreshold=1e-4, physicsClientId=c)
        p.setJointMotorControlArray(self.arm, self.joints, p.POSITION_CONTROL, targetPositions=q[:7],
                                    forces=[320] * 7, positionGains=[0.08] * 7, velocityGains=[1.0] * 7,
                                    physicsClientId=c)

    def touching(self, reach=0.012):
        """the part the cup's tip is on, if any (the vacuum's sensor: something under the cup within reach)"""
        best = None
        for part in self.parts.values():
            if part.state != "belt":
                continue
            pts = p.getClosestPoints(self.arm, part.body, reach, linkIndexA=CUP, physicsClientId=self.cid)
            if pts:
                d = min(pt[8] for pt in pts)
                if best is None or d < best[0]:
                    best = (d, part)
        return best[1] if best else None

    def suck(self, part):
        c = self.cid
        tip_pos, tip_orn = self.tip()
        pos, orn = self.pose(part)
        inv_pos, inv_orn = p.invertTransform(tip_pos, tip_orn)
        rel_pos, rel_orn = p.multiplyTransforms(inv_pos, inv_orn, pos, orn)
        self.grip = p.createConstraint(self.arm, CUP, part.body, -1, p.JOINT_FIXED, [0, 0, 0], rel_pos, [0, 0, 0],
                                       rel_orn, physicsClientId=c)
        p.changeConstraint(self.grip, maxForce=400, physicsClientId=c)
        part.state = "held"
        self.held = part

    def let_go(self):
        if self.grip is not None:
            p.removeConstraint(self.grip, physicsClientId=self.cid)
        if self.held is not None:
            self.held.state = "released"
        self.grip, self.held = None, None

    # ---------------------------------------------------------------- cameras
    def look(self, eye, target, fov, width, height, up=(0, 0, 1), light=None, seg=True):
        """a picture from a camera: (rgb uint8 HxWx3, the body under each pixel or None, view, projection)"""
        c = self.cid
        view = p.computeViewMatrix(eye, target, up, physicsClientId=c)
        proj = p.computeProjectionMatrixFOV(fov, width / height, 0.05, 8.0, physicsClientId=c)
        flags = 0 if seg else p.ER_NO_SEGMENTATION_MASK
        kw = dict(self.light if light is None else light)
        img = p.getCameraImage(width, height, view, proj, renderer=p.ER_TINY_RENDERER, flags=flags,
                               physicsClientId=c, **kw)
        rgb = np.reshape(np.asarray(img[2], dtype=np.uint8), (height, width, 4))[:, :, :3]
        mask = np.reshape(np.asarray(img[4]), (height, width)) if seg else None
        return rgb, mask, view, proj

    def close(self):
        p.disconnect(self.cid)
