"""the exam: runs of the line the eyes never trained on (seeds 3001 and up), first with the eyes in charge, then the
same run with the reference (it knows every part); one JSON line a run"""
import json, sys, time
import numpy as np
import run as R, eyes as E

MODEL = sys.argv[1]
SEEDS = [int(s) for s in sys.argv[2:]]
for seed in SEEDS:
    t0 = time.time()
    holder = {}
    def make(cell):
        holder["eyes"] = E.Eyes(cell, MODEL)
        return holder["eyes"]
    res, cell, arm = R.episode(seed, source="eyes", eyes=make)
    eyes = holder["eyes"]
    res["eyes_ms_median"] = round(float(np.median(eyes.ms)), 1)
    res["eyes_ms_p90"] = round(float(np.percentile(eyes.ms, 90)), 1)
    res["looks"] = len(eyes.ms)
    res["log"] = [[str(x) for x in l] for l in arm.log]
    res["wall_s"] = round(time.time() - t0, 1)
    cell.close()
    ref, rcell, rarm = R.episode(seed, source="truth")
    rcell.close()
    print(json.dumps({"seed": seed, "eyes": res, "reference": ref}), flush=True)
