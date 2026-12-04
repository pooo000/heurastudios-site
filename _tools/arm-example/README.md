# The robot arm example (Dec 4, 2026)

How the home page's second example, `img/examples/robot-arm.*`, was made. Ryan, Dec 4: "do another example with a
robotic arm that identifies like moving objects and sorts different colors of like a factory item just run it on a
sim". He picked eyes from Heura Studios with plain code for the arm (over Arche in the loop).

## What it is

A sorting cell in PyBullet: a KUKA iiwa (pybullet_data's) with a suction cup beside a conveyor belt at 0.20 m/s. Parts
of three colors (red, green, blue) and three shapes (cube, puck, block) ride the belt, 2.4 to 4 seconds apart. One
camera looks down the belt from above its near side.

- **The eyes** are a Boxes model: the Studio's own engine (`studio/families/boxes.py` in the app repo, D-FINE nano),
  trained on this cell's frames, judged with the Studio's own judge (`studio/judges.py`), packed as the download's
  `model.onnx` and run through the download's `runtime/detect.py` (`Detector`). Every box it trained on came exact
  from the renderer's object mask, as the drone's did.
- **The arm is plain code** (`control.py`): nothing learned. Each look's boxes become parts on the belt (where the
  camera's ray meets the belt, a tracker, a color by vote over the looks); the arm picks the part that leaves its reach
  first, meets it on the moving belt, comes down until the cup's vacuum holds (the sim's contact, as a vacuum sensor
  would tell it), and drops it in the bin of the color the eyes called.
- **The reference** is the same arm told exactly where every part is and what color it is (`control.Truth`).

## The numbers

| | |
| --- | --- |
| Training frames | 1,132 frames (2,679 boxes) from 16 reference runs, a look every 0.8 s, 640 x 480, light varied per run |
| Training | 6 epochs, 1,698 steps at 512 px, 34 min on 2 CPU cores (no GPU) |
| Test frames | 282 frames from 4 other runs: 269 fully right (nothing missed, nothing extra) at confidence 0.4; recall 99.1%, precision 98.5%; every part on the belt in sight (489 of 489) found; 1 box in the right place with the wrong color |
| Speed | 84 ms a look (median; 102 ms at the 90th percentile) through the download's `runtime/detect.py` on 200 test frames, on the same 2 cores, nothing else running |
| Exam | 6 runs of 60 s the eyes never saw (seeds 3001-3006): 102 of 102 parts in the right bin, none in the wrong one, none missed or dropped, no failed pick, no part lost; the reference, the same 102 of 102 |

The eyes look 15 times a second of the sim's time. At 84 ms a look on 2 cores that is slower than real time, so the
sim waits for them (rendering waits too); real time at 15 looks a second needs a look in 67 ms or less.

## The video

`video.py 3001 models/eyes-v1 58 vid3001 37`: exam run 3001 again (the same run: the sim, the eyes and the arm are
deterministic), frames from 37 s to 58 s, 30 a second, 1680 x 720. Left, the camera repainted black (the eyes saw the
normal render), with the boxes from the eyes' latest look and a bar of numbers; right, the whole cell with each bin's
count and a ring around the part the arm is going for, where the eyes put it. `encode.sh` makes the site's files: the
`.mp4` (H.264, first for iPhones), the `.webm`, the phone pair (the camera half at 640 x 480) and a `.webp` poster each.

## Running it again

Python 3.11 or newer with `pybullet torch transformers scipy onnx onnxscript onnxruntime huggingface_hub pillow numpy`
(torch from the CPU index is enough), the app repo checked out next to this one (or `HEURA_APP=<its path>`), and the
font: `npm pack @fontsource/roboto-mono@5.3.0` unpacked into `fonts/` here. Then, from this folder:

    python3 record.py train 1001 ... 1016     # (two at a time is faster: they're one core each)
    python3 record.py test 2001 2002 2003 2004
    python3 train_eyes.py eyes-v1 6           # -> models/eyes-v1 (report.json, model.onnx)
    python3 exam.py models/eyes-v1 3001 3002 3003 3004 3005 3006
    python3 video.py 3001 models/eyes-v1 58 vid3001 37
    bash encode.sh vid3001 0 630 ../../img/examples/robot-arm

`run.py` runs the reference alone (3 runs, about 10 s each).
