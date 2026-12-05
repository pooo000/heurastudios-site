"""the post's charts, in the drone post's look: Roboto Mono, black and grey, on a clear background (the blog puts
pictures on white)"""
import json
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm

for w in ("300", "400", "500", "700"):
    fm.fontManager.addfont(f"fonts/RobotoMono-{w}.ttf")
plt.rcParams.update({"font.family": "Roboto Mono", "font.size": 15, "axes.edgecolor": "#000000",
                     "axes.spines.top": False, "axes.spines.right": False, "savefig.transparent": True})
DPI = 150
GREY = "#9a9a9a"

# 1. the eyes' learning curve: the loss of each epoch (the Boxes engine's run, 2 CPU cores)
losses = json.load(open("models/eyes-v1/report.json"))["train"]["losses"]
fig, ax = plt.subplots(figsize=(1589 / DPI, 574 / DPI), dpi=DPI)
x = np.arange(1, len(losses) + 1)
ax.plot(x, losses, color="#000000", lw=2.2, marker="o", ms=6)
ax.set_xlim(0.6, 6.4); ax.set_ylim(0, 19)
ax.set_xticks(x)
ax.set_xlabel("Epoch (283 steps each; 33 min 47 s in all, 2 CPU cores)")
ax.set_ylabel("Training loss")
ax.grid(axis="y", color="#e2e2e2", lw=1); ax.set_axisbelow(True)
for i in (0, len(losses) - 1):
    ax.annotate(f"{losses[i]:.2f}", (x[i], losses[i]), xytext=(10, 8), textcoords="offset points", fontweight="bold")
fig.tight_layout()
fig.savefig("blog/arm-eyes-loss.png", dpi=DPI)
plt.close(fig)

# 2. where a pick's time goes: the medians over the 6 exam runs (111 picks)
rows = [json.loads(l) for l in open("exam_all.jsonl")]
meet, carry, back, cycle = [], [], [], []
for d in rows:
    ev = [(float(l[0]), l[1]) for l in d["eyes"]["log"]]
    for i, (t, k) in enumerate(ev):
        if k != "picked":
            continue
        meet.append(t - max(tt for tt, kk in ev[:i] if kk == "target"))
        drops = [t2 for t2, k2 in ev[i:] if k2 == "dropped in"]
        if not drops:
            continue
        carry.append(drops[0] - t)
        nxt = [t3 for t3, k3 in ev if k3 == "target" and t3 > drops[0]]
        if nxt:
            back.append(nxt[0] - drops[0])
    pk = [t for t, k in ev if k == "picked"]
    cycle += list(np.diff(pk))
med = [float(np.median(a)) for a in (meet, carry, back)]
fig, ax = plt.subplots(figsize=(1620 / DPI, 420 / DPI), dpi=DPI)
left = 0
shades = ["#000000", "#5c5c5c", GREY]
names = ["meet it and\ncome down", "lift, carry to\nthe bin, let go", "back to\nthe belt"]
for m, c, n in zip(med, shades, names):
    ax.barh([0], [m], left=left, color=c, height=0.55, edgecolor="white", lw=2)
    ax.text(left + m / 2, 0, f"{m:.2f} s", ha="center", va="center", color="white", fontweight="bold")
    ax.text(left + m / 2, 0.42, n, ha="center", va="bottom", fontsize=13, linespacing=1.15)
    left += m
ax.set_xlim(0, 3.6); ax.set_ylim(-0.45, 1.05)
ax.set_yticks([])
ax.spines["left"].set_visible(False)
ax.set_xlabel(f"Seconds, the median of {len(meet)} picks; pick to pick, {np.median(cycle):.1f} s")
fig.tight_layout()
fig.savefig("blog/arm-pick-time.png", dpi=DPI)
plt.close(fig)
print("pick medians", [round(m, 2) for m in med], "pick to pick", round(float(np.median(cycle)), 2), len(meet), len(carry), len(back), len(cycle))

# 3. the exam: parts in the right bin, run by run, the eyes against the reference
seeds = [d["seed"] for d in sorted(rows, key=lambda d: d["seed"])]
eyes = [d["eyes"]["right"] for d in sorted(rows, key=lambda d: d["seed"])]
parts = [d["eyes"]["parts"] for d in sorted(rows, key=lambda d: d["seed"])]
ref = [d["reference"]["right"] for d in sorted(rows, key=lambda d: d["seed"])]
fig, ax = plt.subplots(figsize=(1620 / DPI, 560 / DPI), dpi=DPI)
y = np.arange(len(seeds))[::-1]
ax.barh(y, eyes, height=0.62, color="#000000")
for yy, e, n in zip(y, eyes, parts):
    ax.text(e + 0.25, yy, f"{e}/{n}", va="center", fontweight="bold", fontsize=14)
ax.set_yticks(y); ax.set_yticklabels([f"Run {s}" for s in seeds])
ax.set_xlim(0, 20); ax.set_xticks([0, 5, 10, 15, 20])
ax.set_xlabel("Parts in the right bin, the eyes in charge, run by run")
fig.tight_layout()
fig.savefig("blog/arm-exam.png", dpi=DPI)
plt.close(fig)
print("exam", list(zip(seeds, eyes, parts, ref)))
