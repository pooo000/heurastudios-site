"""frames for the eyes: reference runs of the line (the arm knows every part), the eye camera's picture every 0.8 s
with each part's exact box from the renderer's object mask"""
import json, os, random, sys, time
import numpy as np
from PIL import Image
import cell as C, control as K, eyes as E

def record(seed, split, out="frames", every=0.8, seconds=60.0):
    rng = random.Random(seed)
    belt = rng.uniform(0.15, 0.25)
    cell = C.Cell(seed=seed, belt=belt, gap=(2.2, 4.0), first=rng.uniform(0.0, 1.0))
    arm = K.Arm(cell, K.Truth(cell))
    os.makedirs(f"{out}/{split}", exist_ok=True)
    rows, nxt, k = [], 3.5 + rng.uniform(0, 0.8), 0
    while cell.t < seconds:
        arm.tick(); cell.step()
        if cell.t >= nxt:
            nxt += every
            rgb, mask, view, proj = E.picture(cell, seg=True)
            name = f"{out}/{split}/{seed}_{k:03d}.jpg"
            Image.fromarray(rgb).save(name, "JPEG", quality=92)
            bx = E.boxes_from_mask(cell, mask)
            rows.append({"file": name, "seed": seed, "t": round(cell.t, 3), "belt": round(belt, 3),
                         "boxes": [{"label": b["label"], "box": [round(v, 5) for v in b["box"]], "n": b["n"], "px": b["px"], "on_belt": b["state"] == "belt"} for b in bx]})
            k += 1
    cell.close()
    with open(f"{out}/{split}_{seed}.jsonl", "w") as f:
        for r in rows:
            f.write(json.dumps(r) + "\n")
    return len(rows), sum(len(r["boxes"]) for r in rows)

if __name__ == "__main__":
    split = sys.argv[1]
    seeds = [int(s) for s in sys.argv[2:]]
    t0 = time.time()
    for s in seeds:
        n, b = record(s, split)
        print(split, s, "frames", n, "boxes", b, "wall %.0f s" % (time.time() - t0), flush=True)
