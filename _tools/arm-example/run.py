"""one run of the line: a source of knowledge (Truth or the eyes), the arm, the cell; -> what happened to each part"""
import json, sys, time
import numpy as np
import cell as C
import control as K

def score(cell, until):
    parts = [pt for pt in cell.parts.values() if pt.born <= until - 6.0]   # parts that had time to reach the arm
    out = {"parts": len(parts), "right": 0, "wrong": 0, "missed": 0, "dropped": 0, "other": 0}
    for pt in parts:
        if pt.state == "bin":
            out["right" if pt.where == pt.label else "wrong"] += 1
        elif pt.state in ("missed", "dropped"):
            out[pt.state] += 1
        else:
            out["other"] += 1
    return out

def episode(seed, source="truth", seconds=60.0, belt=0.20, gap=(2.4, 4.0), eyes=None, hook=None):
    cell = C.Cell(seed=seed, belt=belt, gap=gap)
    src = K.Truth(cell) if source == "truth" else eyes(cell)
    arm = K.Arm(cell, src)
    tick = 0
    while cell.t < seconds:
        src.update(cell.t)
        arm.tick()
        cell.step()
        if hook: hook(cell, arm, src)
    # let the last parts land (no new ones)
    cell.next_spawn = 1e9
    end = cell.t
    while cell.t < seconds + 6.5:
        src.update(cell.t); arm.tick(); cell.step()
        if hook: hook(cell, arm, src)
    res = score(cell, end)
    res.update(seed=seed, source=getattr(src, "name", source), belt=belt, picks=arm.picks, misses=arm.misses)
    return res, cell, arm

if __name__ == "__main__":
    t0 = time.time()
    for seed in (101, 102, 103):
        res, cell, arm = episode(seed)
        print(json.dumps(res), "wall %.1f s" % (time.time() - t0))
        bad = [l for l in arm.log if l[1] in ("missed", "lost", "too late")]
        print("   issues:", bad[:6])
        cell.close()
