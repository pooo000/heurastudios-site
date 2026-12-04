"""the eyes: the Studio's Boxes engine (studio/families/boxes.py, D-FINE nano) trained on the recorded frames on this
machine's CPU, judged on frames from other runs with the Studio's own judge, packed as the download's model.onnx"""
import glob, json, os, sys, time
sys.path.insert(0, os.environ.get("HEURA_APP", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "heurastudios-app")))
from studio.families import boxes
from studio import judges
import cell as C

def rows(split):
    out = []
    for path in sorted(glob.glob(f"frames/{split}_*.jsonl")):
        out += [json.loads(l) for l in open(path)]
    return out

def evaluate(folder, test, conf=0.4, log=print):
    finder = boxes.Finder(folder)
    tot = {"pictures": 0, "passed": 0, "drawn": 0, "found": 0, "hit": 0, "belt_drawn": 0, "belt_hit": 0, "wrong_color": 0}
    t0 = time.time()
    for r in test:
        got = [f for f in finder.find(r["file"]) if f["score"] >= conf]
        exp = [{"label": b["label"], "box": b["box"]} for b in r["boxes"]]
        j = judges.boxes(exp, got)
        tot["pictures"] += 1; tot["passed"] += j["passed"]
        tot["drawn"] += len(exp); tot["found"] += len(got); tot["hit"] += len(j["pairs"])
        hit_i = {i for i, _, _ in j["pairs"]}
        for i, b in enumerate(r["boxes"]):
            # the ones that matter to the arm: on the belt, mostly in sight
            if b["px"] >= 150 and b.get("on_belt", True):
                tot["belt_drawn"] += 1; tot["belt_hit"] += i in hit_i
        # a box in the right place with the wrong color
        for i, e in enumerate(exp):
            if i in hit_i: continue
            if any(judges.overlap(e["box"], g["box"]) >= 0.5 and g["label"] != e["label"] for g in got):
                tot["wrong_color"] += 1
    tot["recall"] = round(tot["hit"] / max(1, tot["drawn"]), 4)
    tot["precision"] = round(tot["hit"] / max(1, tot["found"]), 4)
    tot["belt_recall"] = round(tot["belt_hit"] / max(1, tot["belt_drawn"]), 4)
    tot["eval_s"] = round(time.time() - t0, 1)
    return tot

if __name__ == "__main__":
    name, epochs = sys.argv[1], int(sys.argv[2])
    init = sys.argv[3] if len(sys.argv) > 3 else None
    train = rows("train")
    examples = [(r["file"], [{"label": b["label"], "box": b["box"]} for b in r["boxes"]]) for r in train]
    print("train pictures", len(examples), "boxes", sum(len(e[1]) for e in examples), flush=True)
    base = boxes.ensure_base()
    t0 = time.time()
    res = boxes.train(base, examples, list(C.LABELS), f"models/{name}", init=init, epochs=epochs, size=512,
                      log=lambda m: print(time.strftime("%H:%M:%S"), m, flush=True))
    res["train_s"] = round(time.time() - t0, 1)
    print(json.dumps(res), flush=True)
    test = rows("test")
    ev = evaluate(f"models/{name}", test)
    print("test", json.dumps(ev), flush=True)
    t1 = time.time()
    boxes.pack(f"models/{name}")
    sp = boxes.speed(f"models/{name}")
    print("packed in %.0f s" % (time.time() - t1), json.dumps(sp), flush=True)
    json.dump({"train": res, "test": ev, "speed": sp, "pictures": len(examples)}, open(f"models/{name}/report.json", "w"), indent=1)
