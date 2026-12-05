---
title: "Arche in Hardware: industrial cobots"
description: "A Boxes model trained on 1,132 simulator frames in 34 minutes on two CPU cores is the only eyes of a simulated industrial cobot, sorting red, green and blue parts off a moving belt. On 6 runs it had never seen, the cobot put 102 of 102 parts in the right bin."
author: Ryan
date: 2026-12-05 15:00:00 -0800
---

Heura Studios trains a model for the one context you need it in, from reading a data set to steering a robot. Here, a Boxes model trained in 34 minutes on two CPU cores is the only eyes of a simulated industrial cobot, sorting parts by color off a moving belt.

<figure>
<video class="bl-wide" poster="/img/examples/robot-arm.webp" width="1680" height="720" autoplay muted loop playsinline preload="auto" aria-label="A simulated sorting cell repainted black. On the left, the camera over a conveyor belt: each part in a box of its colour with its label and score, a white robot arm coming down on the parts with a suction cup, and a bar at the bottom showing the belt’s speed, the parts sorted and what the arm is doing. On the right, the whole cell from the far end of the belt: the arm lifting parts into a red, a green and a blue bin, each bin’s count above it.">
<source src="/img/examples/robot-arm.mp4" type="video/mp4">
<source src="/img/examples/robot-arm.webm" type="video/webm">
</video>
<figcaption>21 seconds of exam run 3001, a run the eyes had never seen: six parts taken off the moving belt and dropped in the bin of the color the eyes called, 15 sorted and 15 right by the end. Left: the camera over the belt, with the boxes the eyes drew at their latest look and what the arm is doing at the bottom. The video is repainted black for clarity; the eyes saw the normal render. Right: the whole cell, each bin’s count over it, and a ring around the part the arm is going for, where the eyes put it.</figcaption>
</figure>

The drone in [the first Arche in Hardware](/blog/arche-in-hardware-fpv-drones/) had two trained parts: a Boxes model that saw, and Arche, which called the line. This post is about the first of those on its own: there’s no Arche in this cell. The Boxes model is the only part of it that learned anything, and everything else is plain code. If a small detector, trained on a CPU from frames nobody boxed by hand, can run a sorting line, the Boxes tab is a way into machines all by itself.

Three parts run the cell: a Boxes model sees, plain code turns its boxes into parts on the belt and picks the next one, and the arm’s controller moves its seven joints and the suction cup.

## The Boxes feature: how the arm sees

The Boxes tab in Heura Studios trains a model to draw a labelled box around everything you care about in a picture or a video. You bring pictures or clips, box a few, train, and download the model with a runtime that reads a camera. Nothing of Heura’s is needed to run it.

Here a Boxes model is the arm’s only eyes. Nothing tells the arm where the parts are, or what color they are.

- **What it looks for:** three labels, red, green and blue: a part’s color is its label. Each box in the video is in its label’s color, with its score.
- **How often:** 15 looks a second of the simulator’s time, at 640 × 480 pixels, in 84 ms a look on two CPU cores, through the runtime the Boxes tab downloads.
- **How well:** on 282 frames from 4 runs it never trained on, it found 638 of the 644 parts in view, including every one of the 489 on the belt with at least 150 pixels in sight, and 638 of its 648 boxes were right. One part came out the wrong color.
- **What happens to the boxes:** each box becomes a point on the belt, and the points become parts the arm can go for: how in the next section.

We didn’t box the frames by hand. In a simulator, every frame’s boxes come exact from the renderer’s own pixel mask, so they stand in for the boxes a person draws in the Boxes tab. The eyes trained on 1,132 frames from 16 runs of the cell, one frame every 0.8 seconds, under a different light every run.

Here’s that kind of data in the Studio. We took two of the 16 training runs, 121 frames with the boxes the simulator drew, and brought the zip into a Boxes model with Import a dataset:

<figure>
<img src="/img/blog/arm-hs-boxes-tab.jpg" width="1800" height="1125" alt="The Boxes tab of a model called Robot arm eyes in Heura Studios, in dark mode: buttons to upload pictures, upload a clip or import a dataset, a note that 121 pictures came in from a YOLO dataset, and the first examples, frames of a grey robot arm over a conveyor belt with small boxes around the parts.">
<figcaption>The Boxes tab after the import: 121 frames and 325 boxes from a YOLO zip, 97 kept as examples and 24 set aside as tests.</figcaption>
</figure>

<figure class="bl-stack">
<img src="/img/blog/arm-hs-boxes-grid.jpg" width="1335" height="634" alt="The examples in the Boxes tab: rows of frames from the camera over the belt, the arm reaching over it and the bins behind, with small white boxes around the parts, each frame labelled with its count, from nothing to find to 3 boxes.">
<img src="/img/blog/arm-hs-boxes-editor.jpg" width="1010" height="985" alt="One frame open in the Boxes tab: the conveyor belt with a red part and a green one on it, a green part coming into view at the left edge and a red part on the arm’s suction cup, each in a labelled box, and under the frame a numbered list of the four boxes, each red or green with a Delete button.">
<figcaption>Top: the examples, each with its box count. Bottom: one frame open, with a red part and a green one on the belt, a green one coming into view at the edge and a red one on the cup, each in its own labelled box, each there to fix or delete by hand. From here, Train makes the model’s first version; the eyes that ran the arm trained on 1,132 frames like these.</figcaption>
</figure>

## Machine movement: from a box to the bin

A robot arm knows nothing about the parts. All it can do is set its seven joints, 240 times a second. Everything between a box and a joint is plain code, with nothing learned:

1. **A box to a point on the belt.** The camera doesn’t move and its lens is known, so the middle of each box is a ray from the camera. Where that ray meets the belt, 2 cm up, about a part’s middle, is where the part is.
2. **Points to parts.** Each new point joins the part it’s nearest to where that part was heading, within 7 cm. Each part gets a speed from its last 1.5 seconds of points, and a color by vote: every box adds its score to the color it says. A part is told to the arm after 3 looks, and one the camera loses for 1.2 seconds is let go. While the cup holds something, the box around the cup is left out, or the arm would chase the part it’s carrying.
3. **Choosing.** The cup can come down anywhere 42 cm either side of the arm’s middle. The arm goes for the part that will leave that stretch first, if it can still get there in time.
4. **Meeting it.** The cup’s tip chases a point 9 cm over the part in straight lines, at up to 1.3 m/s and 7 m/s², and arrives at the belt’s speed. Inverse kinematics turns each point into the seven joints’ angles.
5. **Coming down.** Straight down at 0.55 m/s, riding along with the part, until something is under the cup within 1.2 cm, where a real cup’s vacuum would hold it. If the cup reaches the belt with nothing, it backs off and chooses again.
6. **To the bin.** Up 24 cm, then a joint move: every joint at most 2.4 radians a second, easing in and out, so the arm swings round its base instead of reaching across it. Each bin has five spots to drop on, taken in turn.
7. **Letting go.** Only within 4 cm of its spot and slower than 0.25 m/s. Then it’s back to the belt for the next part.

<figure>
<img src="/img/blog/arm-pick-time.png" width="1620" height="420" alt="A bar split in three: 0.80 seconds to meet the part and come down on it, in black; 1.73 seconds to lift it, carry it to the bin and let go, in dark grey; 0.87 seconds back to the belt, in light grey. Under it: the median of 111 picks, and 3.4 seconds from one pick to the next.">
<figcaption>One pick, the median of the 111 in the exam. 3.4 seconds from one pick to the next is mostly the belt: a part arrives every 2.4 to 4 seconds.</figcaption>
</figure>

## The specs

### By the numbers

<div class="bl-stats">
<div><b>102 of 102</b><span>parts in the right bin on 6 runs the eyes never trained on</span></div>
<div><b>0</b><span>parts missed, dropped or in the wrong bin</span></div>
<div><b>3.75M</b><span>parameters in the eyes</span></div>
<div><b>1,132</b><span>frames they trained on, every box drawn by the simulator</span></div>
<div><b>34 min</b><span>of training, on two CPU cores, no GPU</span></div>
<div><b>99.1%</b><span>of the parts in view found, on frames from runs it never trained on</span></div>
<div><b>84 ms</b><span>a look, on those two cores</span></div>
<div><b>15.4 MB</b><span>the eyes as the Boxes tab downloads them</span></div>
<div><b>3.4 s</b><span>from one pick to the next</span></div>
</div>

### The cell

Everything runs in [PyBullet](https://pybullet.org), an open-source physics simulator.

- **Arm:** a KUKA LBR iiwa, a 7-joint collaborative robot (a cobot, built to work beside people), PyBullet’s own model of it, with a suction cup on its flange.
- **Physics:** 240 steps a second.
- **Belt:** 2.6 m long, 40 cm wide and 30 cm off the floor, set to 0.20 m/s. The parts ride it at about 0.18: more on that below.
- **Parts:** cubes 5 cm a side, pucks 6.4 cm across and blocks 7.2 × 4.8 × 3.6 cm, each red, green or blue, each a little different in shade. A new one every 2.4 to 4 seconds, anywhere within 11 cm of the belt’s middle, turned any way.
- **Bins:** three, 30 cm square and 20 cm deep, behind the arm, each with a strip of its color.
- **Camera:** 640 × 480 pixels, a 40° tall view, above the belt’s near side and upstream of the arm. It sees the belt from about 85 cm before the arm’s middle to its end.
- **Light:** different on every run: its direction, its brightness and the shadows.
- **What the arm knows:** its own joints, where its cup is and whether the vacuum holds. Nothing about the parts but what the eyes say.
- **Fresh every time:** each run is generated from a seed: which parts, when, where, and the light. The exam used 6 that never appeared in training.

<figure>
<img class="bl-map" src="/img/blog/arm-cell-map.jpg" width="720" height="720" alt="The cell from above on a black background: the belt running left to right with a few red, green and blue parts on it, the stretch where the cup can come down outlined, the arm’s base behind the belt, the three bins behind the arm outlined in red, green and blue, the camera in front of the belt, and what it sees shaded.">
<figcaption>The cell from above: the belt running left to right, the stretch where the cup reaches, the arm and the bins behind it, and the camera in front, with what it sees shaded.</figcaption>
</figure>

### The eyes

The eyes are D-FINE nano, a small real-time detector pretrained on COCO, trained with the Studio’s own Boxes engine on two CPU cores: pictures at 512 pixels, 4 at a time, a learning rate of 0.0002, the weights averaged as it trains, then judged with the Studio’s own judge at a confidence of 0.4.

| Version, and what it trained on | Epochs | Time | Frames right | Found | Boxes right |
| --- | --- | --- | --- | --- | --- |
| **v1**, from D-FINE nano: 1,132 frames (2,679 boxes) from 16 runs by the arm told where every part is | 6 | 34 min | 269 of 282 | 99.1% | 98.5% |

One version was enough. It was judged on 282 frames from 4 runs it never trained on. A frame is right when nothing on it is missed and nothing extra is found. Found is the share of the 644 parts in those frames it boxed in the right color; boxes right, the share of its 648 boxes that matched a part. The 13 frames it got wrong were about small things away from where the arm picks: slivers of parts on the cup or in a bin that it missed or boxed off target, and a few low-score boxes on the bins’ colored strips, the cup and the floor. The one on the belt was a sliver of a green part just coming into the frame at its edge, which it called blue: the one wrong color.

We ran the Studio’s Boxes engine on its own for this, so here is the run laid out the way the Boxes tab lays one out:

<div class="bl-studio" role="group" aria-label="The eyes’ run, laid out like the Boxes tab in Heura Studios">
<p class="bl-studio-head"><strong>Boxes</strong> <span>D-FINE nano → robot-arm-eyes v1</span></p>
<p class="bl-studio-set">1 round on 1,132 frames. Tests: 282 frames from 4 runs held out from training.</p>
<div class="bl-studio-groups">
<section><h3>Tests</h3><dl>
<dt>Frames right</dt><dd>269 of 282</dd>
<dt>Parts found</dt><dd>99.1%</dd>
<dt>Boxes right</dt><dd>98.5%</dd>
<dt>Belt parts found</dt><dd>489 of 489</dd>
<dt>Wrong color</dt><dd>1 part</dd>
</dl></section>
<section><h3>Training</h3><dl>
<dt>Rounds</dt><dd>1</dd>
<dt>Epochs</dt><dd>6</dd>
<dt>Steps</dt><dd>1,698</dd>
<dt>Size</dt><dd>512 px</dd>
<dt>Learning rate</dt><dd>2e-4</dd>
<dt>Loss</dt><dd>17.21 → 9.17</dd>
<dt>Run time</dt><dd>33 min 47 s</dd>
</dl></section>
<section><h3>Serving</h3><dl>
<dt>A look</dt><dd>84 ms on 2 cores</dd>
<dt>File</dt><dd>model.onnx</dd>
<dt>Size</dt><dd>15.4 MB</dd>
<dt>Runtime</dt><dd>detect.py</dd>
<dt>Confidence</dt><dd>0.4</dd>
</dl></section>
</div>
</div>

<figure>
<img src="/img/blog/arm-eyes-loss.png" width="1589" height="574" alt="A line chart of the training loss for each of the 6 epochs, falling from 17.21 after the first to 11.48 after the second and leveling off to 9.17 after the sixth.">
<figcaption>The learning curve: the loss of each epoch, from 17.21 to 9.17. D-FINE’s loss is several losses added up, so the fall is what matters, not the number.</figcaption>
</figure>

### Results

The exam: 6 runs of 60 seconds the eyes had never seen, 102 parts in all, with the belt set to 0.20 m/s. A part counts if it ends in the bin of its color; it doesn’t if it rides off the end of the belt, falls off, or lands in another bin.

<figure>
<img src="/img/blog/arm-exam.png" width="1620" height="560" alt="A bar chart of parts in the right bin on each of the 6 exam runs, the eyes in charge: run 3001, 17 of 17; 3002, 17 of 17; 3003, 18 of 18; 3004, 16 of 16; 3005, 17 of 17; 3006, 17 of 17.">
<figcaption>Parts in the right bin, run by run, with the eyes in charge. The same arm told where every part is got the same 102 of 102.</figcaption>
</figure>

| Run | Parts | Right bin | Wrong bin | Off the end or dropped | Arm told every part |
| --- | --- | --- | --- | --- | --- |
| 3001 | 17 | 17 | 0 | 0 | 17 |
| 3002 | 17 | 17 | 0 | 0 | 17 |
| 3003 | 18 | 18 | 0 | 0 | 18 |
| 3004 | 16 | 16 | 0 | 0 | 16 |
| 3005 | 17 | 17 | 0 | 0 | 17 |
| 3006 | 17 | 17 | 0 | 0 | 17 |
| **All 6** | **102** | **102** | **0** | **0** | **102** |
{: .bl-compact}

The arm came down 111 times and the vacuum held every time, on a different part each time, and the eyes had the color right on all 111. The 102 count; the other 9 came onto the belt in the last 6 seconds of a run. Not once did the arm lose a part it was going for.

## What we learned on the way

- **The parts built a tower.** At first the arm let every part go over the middle of its bin. Within a minute they were stacked above the walls, and the ones on top weren’t in the bin. Now each bin has five spots, taken in turn.
- **Parts landed short of the bins.** The bins are behind the arm, and one step of inverse kinematics from over the belt doesn’t get there: parts dropped on the floor in front of the bins. Now the joints for every bin spot are worked out once, on a copy of the arm in a world of its own, solving again and again from its own last answer, and the cup only lets go over its spot, nearly still.
- **The arm can be outrun.** A pick takes about 3.4 seconds and a part comes every 2.4 to 4, so when two come in close together, the second can ride past. On 3 other runs with the belt set to 0.20 m/s, the arm told where every part is let 3 of 50 go off the end. Set to 0.25 m/s, with a part every 1.8 to 3 seconds, it got 52 of 67 into the right bin. In the 6 exam runs, no part got away.
- **The eyes were right about the belt.** They kept saying the parts rode at 0.18 m/s, and the belt was set to 0.20, so we took it for an error in the eyes. It wasn’t. The simulator carries a part by giving it the belt’s speed at every step, and friction with the belt takes a little of it back before the step ends: the parts really do ride at 0.18. The eyes measured the belt better than our settings described it.

## Why a CPU is the point

The eyes didn’t need a GPU. They trained in 34 minutes on two CPU cores, and they look in 84 ms on the same two. That’s a model a factory can run on the computer already standing next to the line.

That’s Heura Studios in one cell. Point a camera at the job, box what matters in the Boxes tab, train, and take the file home: `model.onnx` and `detect.py`, with nothing of Heura’s needed to run it. The download even comes with `example_arm.py`, which turns the boxes it reads into moves for an arm.

## Limits

- **It isn’t real time on two cores.** 15 looks a second at 84 ms each is 1.26 seconds of work for every second of the line, so the simulator waits for the eyes. Real time needs a look under 67 ms: a newer CPU, pictures at 320 pixels, or fewer looks.
- **The arm is plain code.** The eyes are the only part of the cell that learned anything. There’s no Arche in this one.
- **Colors are the easy case.** Clean red, green and blue parts under a changing light, but no motion blur, no camera noise and no two kinds of part that look alike.
- **6 runs is a small exam.** 102 of 102 is a clean sheet on 102 parts, not a defect rate, and the arm can still be outrun when parts bunch up.
- **The cell is simulated.** Rendered frames, simulated physics, and a vacuum that holds whatever is under the cup. The eyes trained on boxes the simulator drew, not ones boxed by a person; a real line needs real footage, boxed in the Boxes tab.

## Train your own

The Boxes tab is in every notebook in Heura Studios. If there’s a thing a camera has to find, parts on a belt, faults on a board, fruit on a branch, box a few frames and train. [Start training](https://app.heurastudios.com/signup).
