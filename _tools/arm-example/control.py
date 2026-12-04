"""The arm's plain code: pick the part that leaves reach first, meet it on the moving belt, come down on it until the
cup's vacuum holds, and drop it in the bin of the color it was seen as. No learning here: what it knows about the
parts comes from a source (Truth, for the reference runs, or the eyes in eyes.py), and the arm does as told."""
import math

import numpy as np
import pybullet as p

import cell as C

REACH = (-0.42, 0.42)     # where on the belt the cup can come down
READY = np.array([-0.22, 0.02, C.BELT_TOP + 0.20])
HOVER = 0.09              # over a part's top while meeting it
CARRY = 0.24              # over the belt while lifting away
DROP_Z = C.BIN_WALL + 0.16
JOINT_SPEED = 2.4         # rad/s, each joint at most
JOINT_ACCEL = 9.0         # rad/s^2
CHASE_SPEED = 1.3         # m/s, the cup's tip while meeting a part
CHASE_ACCEL = 7.0
DESCEND = 0.55            # m/s
DOWN = np.array([0.0, math.pi, 0.0])
SPOTS = ((-0.06, -0.06), (0.06, 0.06), (0.06, -0.06), (-0.06, 0.06), (0.0, 0.0))


class Truth:
    """the reference: knows where every part on the belt is and what color it is"""

    name = "reference"

    def __init__(self, cell):
        self.cell = cell

    def update(self, t):
        pass

    def parts(self, t):
        out = []
        for part in self.cell.parts.values():
            if part.state != "belt" or part.body is None:
                continue
            (x, y, z), _ = self.cell.pose(part)
            out.append({"id": part.n, "label": part.label, "pos": np.array([x, y, z + part.height / 2]),
                        "vel": np.array([self.cell.belt, 0.0, 0.0]), "t": t})
        return out

    def picked(self, track_id):
        pass


class Ghost:
    """a copy of the arm in a world of its own, for working out joint angles far from where the arm is now (one IK
    step from the arm's own pose doesn't get there): IK again and again from its own last answer, checked by putting
    the ghost there"""

    def __init__(self):
        self.cid = p.connect(p.DIRECT)
        self.arm = p.loadURDF(C._urdf_with_cup(), C.ARM_BASE, useFixedBase=True, physicsClientId=self.cid)
        info = [p.getJointInfo(self.arm, j, physicsClientId=self.cid) for j in range(7)]
        self.lower, self.upper = [i[8] for i in info], [i[9] for i in info]
        self.ranges = [u - l for l, u in zip(self.lower, self.upper)]

    def solve(self, point, seed, rest):
        orn = p.getQuaternionFromEuler(list(DOWN))
        q = list(seed)
        for _ in range(40):
            for j in range(7):
                p.resetJointState(self.arm, j, q[j], physicsClientId=self.cid)
            q = list(p.calculateInverseKinematics(self.arm, C.CUP, list(point), orn, lowerLimits=self.lower,
                                                  upperLimits=self.upper, jointRanges=self.ranges, restPoses=list(rest),
                                                  maxNumIterations=100, residualThreshold=1e-5,
                                                  physicsClientId=self.cid)[:7])
        for j in range(7):
            p.resetJointState(self.arm, j, q[j], physicsClientId=self.cid)
        at = p.getLinkState(self.arm, C.CUP, computeForwardKinematics=True, physicsClientId=self.cid)[4]
        return np.array(q), float(np.linalg.norm(np.array(at) - np.array(point)))


_PLANS = {}


def plans(cell):
    """the joint angles for READY and over each bin, worked out once"""
    if "ready" not in _PLANS:
        g = Ghost()
        q, err = g.solve(READY, cell.home, cell.home)
        assert err < 0.003, ("ready", err)
        _PLANS["ready"] = q
        for label, x in C.BIN_XS.items():
            seed = list(cell.home)
            seed[0] = math.atan2(C.BIN_Y - C.ARM_BASE[1], x - C.ARM_BASE[0]) - math.pi / 2
            _PLANS[label] = []
            for dx, dy in SPOTS:   # a few places over each bin, so the parts don't stack into a tower
                q, err = g.solve(np.array([x + dx, C.BIN_Y + dy, DROP_Z]), seed, seed)
                assert err < 0.006, (label, dx, dy, err)
                _PLANS[label].append(q)
        p.disconnect(g.cid)
    return _PLANS


class Arm:
    def __init__(self, cell, source):
        self.cell, self.src = cell, source
        self.plans = plans(cell)
        self.state = "ready"
        self.target = None          # the part being met: its id, label, where it was and how it moves
        self.q_cmd = np.array([p.getJointState(cell.arm, j, physicsClientId=cell.cid)[0] for j in cell.joints])
        self.qd_cmd = np.zeros(7)
        self.tip_cmd, self.tip_vel = cell.tip()[0].copy(), np.zeros(3)
        self.q_goal = None
        self.timer = 0.0
        self.log = []               # (t, what happened, details)
        self.picks = 0
        self.misses = 0
        self.dropped_in = {label: 0 for label in C.LABELS}
        self.say = ""               # a few words for the video

    # ------------------------------------------------------------ moving
    def _ik(self, point):
        c = self.cell
        orn = p.getQuaternionFromEuler(list(DOWN))
        q = p.calculateInverseKinematics(c.arm, C.CUP, list(point), orn, lowerLimits=c.lower, upperLimits=c.upper,
                                         jointRanges=c.ranges, restPoses=c.home, maxNumIterations=60,
                                         residualThreshold=1e-4, physicsClientId=c.cid)
        return np.array(q[:7])

    def _send(self, q):
        c = self.cell
        p.setJointMotorControlArray(c.arm, c.joints, p.POSITION_CONTROL, targetPositions=list(q), forces=[400] * 7,
                                    positionGains=[0.25] * 7, velocityGains=[1.0] * 7, physicsClientId=c.cid)

    def _joints_toward(self, q_goal):
        """a point-to-point move in joint space: every joint at most JOINT_SPEED, easing in and out"""
        dt = C.DT
        err = q_goal - self.q_cmd
        # the speed that still stops in time on each joint, then the acceleration limit
        stop = np.sqrt(2 * JOINT_ACCEL * np.abs(err)) * np.sign(err)
        want = np.clip(stop, -JOINT_SPEED, JOINT_SPEED)
        self.qd_cmd += np.clip(want - self.qd_cmd, -JOINT_ACCEL * dt, JOINT_ACCEL * dt)
        self.q_cmd = self.q_cmd + self.qd_cmd * dt
        self._send(self.q_cmd)
        tip = self.cell.tip()[0]
        self.tip_cmd, self.tip_vel = tip.copy(), np.zeros(3)
        return float(np.abs(err).max())

    def _chase(self, goal, goal_vel):
        """the cup's tip after a moving point, in straight lines: at most CHASE_SPEED, matching the point's speed"""
        dt = C.DT
        err = goal - self.tip_cmd
        dist = np.linalg.norm(err)
        stop_speed = math.sqrt(2 * CHASE_ACCEL * dist)
        want = goal_vel + (err / dist * min(CHASE_SPEED, stop_speed) if dist > 1e-6 else 0)
        dv = want - self.tip_vel
        n = np.linalg.norm(dv)
        if n > CHASE_ACCEL * dt:
            dv = dv / n * CHASE_ACCEL * dt
        self.tip_vel = self.tip_vel + dv
        self.tip_cmd = self.tip_cmd + self.tip_vel * dt
        q = self._ik(self.tip_cmd)
        self.q_cmd, self.qd_cmd = q, np.zeros(7)
        self._send(q)
        return dist

    # ------------------------------------------------------------ choosing
    def _where(self, part, t):
        return part["pos"] + part["vel"] * (t - part["t"])

    def _choose(self, t):
        """the part to meet next: of the ones the arm can still reach in time, the one nearest the end of reach"""
        tip = self.cell.tip()[0]
        best = None
        for part in self.src.parts(t):
            pos = self._where(part, t)
            if abs(pos[1]) > C.BELT_HALF_W + 0.02 or pos[0] > REACH[1]:
                continue
            # how soon the cup could be over it: a rough move time from here, then where the part will be by then
            lead = 0.35 + np.linalg.norm(pos[:2] - tip[:2]) / (0.7 * CHASE_SPEED)
            meet = pos + part["vel"] * lead
            if meet[0] > REACH[1] - 0.04:
                continue
            if meet[0] < REACH[0] - 0.55:      # (still far up the belt: not yet)
                continue
            if best is None or meet[0] > best[0]:
                best = (meet[0], part)
        return best[1] if best else None

    # ------------------------------------------------------------ the loop
    def tick(self):
        c, t = self.cell, self.cell.t
        s = self.state
        if s in ("ready", "returning"):
            part = self._choose(t) if c.tip()[0][1] < 0.30 else None   # (never cut across the arm's own base)
            if part is not None:
                self.target = dict(part)
                self.state = "meeting"
                self.say = f"{part['label']} #{part['id']}: meeting it"
                self.log.append((t, "target", part["id"], part["label"]))
                # the tip's own motion takes over from where the joints left it, at the speed it has
                self.tip_cmd, self.tip_vel = c.tip()[0].copy(), self._tip_speed()
            else:
                if self.q_goal is None or s == "ready":
                    self.q_goal = self.plans["ready"]
                self._joints_toward(self.q_goal)
                if s == "returning" and np.abs(self.q_goal - self.q_cmd).max() < 0.02:
                    self.state = "ready"
                    self.say = "waiting for a part"
                return
        if self.state == "meeting":
            fresh = self._fresh(t)
            if fresh is None:
                self.log.append((t, "lost", self.target["id"]))
                self._sync_joints()
                self.state, self.q_goal = "returning", self.plans["ready"]
                return
            pos = self._where(fresh, t)
            if pos[0] > REACH[1]:
                self.log.append((t, "too late", self.target["id"]))
                self._sync_joints()
                self.state, self.q_goal = "returning", self.plans["ready"]
                return
            goal = pos + np.array([0, 0, HOVER])
            dist = self._chase(goal, fresh["vel"])
            tip = c.tip()[0]
            if dist < 0.012 and np.linalg.norm(tip[:2] - goal[:2]) < 0.015 and abs(tip[2] - goal[2]) < 0.03:
                self.state = "descending"
                self.say = f"{fresh['label']} #{fresh['id']}: coming down"
            return
        if self.state == "descending":
            fresh = self._fresh(t) or self.target
            pos = self._where(fresh, t)
            goal = np.array([pos[0], pos[1], max(C.BELT_TOP + 0.004, self.tip_cmd[2] - DESCEND * C.DT)])
            vel = np.array([fresh["vel"][0], fresh["vel"][1], -DESCEND])
            # straight down, riding along with the part
            self.tip_vel = vel
            self.tip_cmd = goal
            self._send(self._ik(goal))
            got = c.touching()
            if got is not None:
                c.suck(got)
                self.picks += 1
                self.src.picked(self.target["id"])
                self.log.append((t, "picked", self.target["id"], self.target["label"], got.n, got.label))
                self.say = f"{self.target['label']} #{self.target['id']} to the {self.target['label']} bin"
                self.state, self.timer = "lifting", 0.0
                self.tip_vel = np.array([fresh["vel"][0], 0.0, 0.0])
            elif goal[2] <= C.BELT_TOP + 0.0045:
                self.misses += 1
                self.log.append((t, "missed", self.target["id"]))
                self.say = f"#{self.target['id']}: missed it"
                self.state, self.timer = "backing", 0.0
            return
        if self.state in ("lifting", "backing"):
            self.timer += C.DT
            goal = self.tip_cmd.copy()
            goal[2] = C.BELT_TOP + CARRY
            self._chase(goal, np.zeros(3))
            if self.timer > 0.18 or abs(c.tip()[0][2] - goal[2]) < 0.03:
                self._sync_joints()
                if self.state == "lifting":
                    label = self.target["label"]
                    k = self.dropped_in[label] % len(SPOTS)
                    self.spot = np.array([C.BIN_XS[label] + SPOTS[k][0], C.BIN_Y + SPOTS[k][1]])
                    self.q_goal = self.plans[label][k]
                    self.state = "carrying"
                else:
                    self.state, self.q_goal = "returning", self.plans["ready"]
            return
        if self.state == "carrying":
            left = self._joints_toward(self.q_goal)
            tip = c.tip()[0]
            over = np.linalg.norm(tip[:2] - self.spot)
            if left < 0.03 and over < 0.04 and np.linalg.norm(self._tip_speed()) < 0.25:
                c.let_go()
                self.dropped_in[self.target["label"]] += 1
                self.log.append((t, "dropped in", self.target["id"], self.target["label"]))
                self.state, self.timer = "letting go", 0.0
            return
        if self.state == "letting go":
            self.timer += C.DT
            self._joints_toward(self.q_goal)
            if self.timer > 0.10:
                self.state, self.q_goal = "returning", self.plans["ready"]
                self.say = "next part"
            return

    def _tip_speed(self):
        s = p.getLinkState(self.cell.arm, C.CUP, computeLinkVelocity=1, physicsClientId=self.cell.cid)
        return np.array(s[6])

    def _sync_joints(self):
        """joint moves take over from where the arm really is, at the speed it really has"""
        c = self.cell
        states = p.getJointStates(c.arm, c.joints, physicsClientId=c.cid)
        self.q_cmd = np.array([st[0] for st in states])
        self.qd_cmd = np.array([st[1] for st in states])

    def _fresh(self, t):
        """the newest word on the part being met (None once the source has lost it)"""
        for part in self.src.parts(t):
            if part["id"] == self.target["id"]:
                self.target = dict(part)
                return part
        return None
