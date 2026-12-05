# The robot arm example (Dec 4, 2026)

How the home page's second example, `img/examples/robot-arm.*`, was made. Ryan, Dec 4: "do another example with a
robotic arm that identifies like moving objects and sorts different colors of like a factory item just run it on a
sim". He picked eyes from Heura Studios with plain code for the arm (over Arche in the loop).

## What it is

A sorting cell in PyBullet: a KUKA iiwa (pybullet_data's) with a suction cup beside a conveyor belt set to 0.20 m/s. Parts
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
- **The belt is set to 0.20 m/s; the parts ride at about 0.18.** `cell.py` carries a part by setting its speed to the
  belt's at every step, and friction with the (still) belt body takes about 0.02 m/s back within the step: measured
  0.182 m/s from the parts' true positions (Dec 5). The eyes' tracker reads 0.181. The post tells it as a lesson.
- **The arm can be outrun.** A pick takes about 3.4 s; with a part every 2.4 to 4 s, two close together can beat it. The
  reference on seeds 201-203 (not the exam's): 47 of 50 in the right bin at 0.20 m/s (3 off the end); 52 of 67 at
  0.25 m/s with a part every 1.8 to 3 s. The exam's 6 runs had no part get away, for the eyes or the reference.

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

## The post (Dec 5): "Arche in Hardware: industrial cobots"

`_posts/2026-12-05-arche-in-hardware-industrial-cobots.md`, in the drone post's shape. The title is Ryan's (it was
"Boxes in Hardware: robot arms"); there's no Arche in the cell, and the post says so near the top and in its limits.
Its pictures:

- `charts.py`: `img/blog/arm-eyes-loss.png` (the loss of each epoch, from `models/eyes-v1/report.json`),
  `arm-pick-time.png` (one pick's median stages over the exam's 111 picks, from the arm's log in `exam.py`'s output)
  and `arm-exam.png` (parts in the right bin, run by run). Roboto Mono from the fontsource package, made into `.ttf`
  files with fontTools (matplotlib can't read `.woff`).
- `cellmap.py`: `img/blog/arm-cell-map.jpg`, the cell from above; what the camera sees is its picture's edges taken
  onto the belt's plane with `eyes.to_world`.
- The Studio screenshots (`arm-hs-boxes-tab.jpg`, `-grid.jpg`, `-editor.jpg`): a throwaway Heura Studios from the app
  repo's `live` (`6952357`), `HEURA_STUDIO_DIR=/tmp/hs-arm python3 web.py --fake-engine --port 8010`, a local account
  through `POST /api/studio/signup`, a model "Robot arm eyes", and the real Import a dataset with a YOLO zip of 121
  frames (training runs 1009 and the first 50 of 1010; 325 boxes): 97 examples and 24 tests. Dark mode, 1440 x 900 at
  1.25x. A Boxes run started there on those 97 got 2 of 24 test frames fully right after its first round of 8 epochs
  and was stopped in its second: 97 frames of small parts are too few for the Studio's strict frame test, and the post
  shows only the import, as the drone post did.
- In every number the post states, the source is above: `models/eyes-v1/report.json`, `results.json`, the exam's log.
