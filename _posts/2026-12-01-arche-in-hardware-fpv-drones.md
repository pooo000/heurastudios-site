---
title: "Arche in Hardware: FPV drones"
description: "Arche, our 2B base model, piloting a simulated FPV racing drone at 120 km/h after one 14.5-minute LoRA, accelerated on a single GPU. On 10 circuits it had never flown, it finished 6 laps, threaded 55 arches and made 2,016 calls without one the drone couldn’t read."
author: Ryan
date: 2026-12-01 17:00:00 -0800
---

Heura Studios trains a model for the one context you need it in, from reading a data set to steering a robot. Here, Arche, our 2B base model, pilots a simulated FPV racing drone at 120 km/h after a 14.5-minute fine-tune.

<figure>
<video class="bl-wide" src="/img/blog/arche-pilot-flight.mp4" poster="/img/blog/arche-pilot-flight-poster.jpg" width="1680" height="720" autoplay muted loop playsinline preload="auto" aria-label="A first-person lap of a racing circuit at about 120 km/h on a black background. Pillars, blocks and arches are lit up white, each in a coloured box with its label and score: pink for pillars, blue for blocks, purple for arches. A bar at the bottom shows the speed, the height and Arche’s latest call. On the right, the circuit from above and the path flown."></video>
<figcaption>Arche piloting exam circuit 13000, a circuit it had never flown: the 1,552 m lap in 52 seconds, 119.3 km/h on average and 121.2 at the top, never closer than 0.99 m to anything. Left: the drone’s camera, with the boxes its eyes drew and Arche’s call at the bottom. The video is repainted black for clarity; the drone saw the normal render. Right: the circuit from above and the path flown.</figcaption>
</figure>

Arche in Hardware is where we put Arche in charge of a machine, and this drone is the first. Arche is small: 2 billion parameters, 4 GiB of GPU memory once loaded. You don’t need a bigger model to fly a drone through arches at 120 km/h. You need your model trained on that one job. We accelerated that fine-tune on a single GPU.

Three parts fly the drone: a Boxes model sees, Arche calls the line and the speed, and the flight computer moves the motors, with a safety planner checking Arche’s calls in between.

## The Boxes feature: how the drone sees

The Boxes tab in Heura Studios trains a model to draw a labelled box around everything you care about in a picture or a video. It takes clips straight in: your browser splits them into frames, you box a few, and once a version is trained it boxes the rest and shows you only the frames it’s unsure about.

Here a Boxes model is the drone’s only eyes. Nothing tells the drone where the obstacles are.

- **What it looks for:** three labels, pillar, block and arch. Each box in the video is coloured by its label and shows its score: pink for pillars, blue for blocks, purple for arches.
- **How often:** every camera frame, 30 a second, at 480 × 360 pixels, in 33 ms a frame on a T4.
- **How well:** on 1,084 frames from laps it never trained on, it caught 97.5% of the nearby obstacles.
- **What happens to the boxes:** each frame’s boxes go into a map of what’s ahead, which keeps track of obstacles after they leave the frame. Arches only count once most of their width is in view, since a hidden leg would put the opening in the wrong place.

We didn’t box the frames by hand. In a simulator, every frame’s boxes come exact from the renderer’s own pixel mask, so they stand in for the boxes a person draws in the Boxes tab. The eyes took five versions to get here, each training on from the one before with the Studio’s Box the rest loop: fly with the latest eyes, keep the frames they got wrong, and train on those.


Here’s that kind of data in the Studio. We took one of the 12 laps the eyes trained on, saved every tenth frame of its first 40 seconds with the boxes the simulator drew, and brought the zip into a Boxes model with Import a dataset:

<figure>
<img src="/img/blog/hs-boxes-tab.jpg" width="1800" height="1125" alt="The Boxes tab of a model called FPV drone eyes in Heura Studios, in dark mode: buttons to upload pictures, upload a clip or import a dataset, a note that 120 pictures came in from a YOLO dataset, and the first examples, drone camera frames of a red ground and a white sky.">
<figcaption>The Boxes tab after the import: 120 frames and 1,120 boxes from a YOLO zip, 96 kept as examples and 24 set aside as tests. 12 boxes that covered nothing were skipped, and the Studio says so.</figcaption>
</figure>

<figure class="bl-stack">
<img src="/img/blog/hs-boxes-grid.jpg" width="1375" height="1020" alt="The examples in the Boxes tab: rows of drone camera frames with white boxes around the pillars and blocks, each frame labelled with its count, from 2 to 21 boxes.">
<img src="/img/blog/hs-boxes-editor.jpg" width="1375" height="1020" alt="One drone camera frame open in the Boxes tab: pillars and blocks in labelled boxes, the nearest a large block on the right, and under the frame a numbered list of its boxes, each a pillar or a block with a Delete button.">
<figcaption>Top: the examples, each with its box count. Bottom: one frame open, every obstacle in its own labelled box, each there to fix or delete by hand. From here, Train makes the model’s first version; the eyes that flew trained on 6,006 frames like these.</figcaption>
</figure>

## Arche: the pilot’s calls

Five times a second, the map and the drone’s state go to Arche as plain text: its speed, where it sits across the track, how the track turns, and for each stretch ahead, the gap that’s free and any arch. Arche answers in one short line, like `line +2.5, speed 100`: where to be across the track, in metres, and what share of the 120 km/h set speed to hold.

A safety planner rides along. Thirty times a second it flies Arche’s call through 363 short futures and keeps it, unless it would hit something or miss an arch. Then it overrides the call, and the override is logged.

## Motor movement: from a call to four motors

A quadcopter has no wings and no rudder. Every move it makes comes from the speeds of its four motors. The flight computer does that part, 240 times a second, while the physics runs at 480 steps a second.

1. **Speed and line to a push.** From the line and speed asked for, it works out the push the drone needs: forward, sideways and up, plus the extra sideways push a turn takes at that speed. The sideways push comes first, so the drone holds its line before it chases speed.
2. **Push to tilt.** A quad’s thrust only points out of its top, so to push sideways it tilts. The flight computer tips the drone until its thrust points the right way, never more than 72°, and budgets the sideways push from 80% of full thrust.
3. **Tilt to spin rates.** It turns the gap between the tilt it has and the tilt it wants into spin rates: up to 14 radians a second to roll and pitch, and up to 3 to turn the nose, which it keeps pointed 8 m down the track.
4. **Spin rates to motors.** A mixer splits the thrust and those spin rates across the four motors, in an X. If the mix asks a motor for less than nothing, it raises all four together, so the drone keeps control even with the throttle low.

The split-S uses the same chain. At the top it rolls upside down at 12 radians a second on 35% of its weight in thrust. Then it pulls through a half loop that was planned from the physics: it tried 1,520 ways to pull, kept the one that comes out level 6 m up through the bottom arch, and tracks it with its thrust.

## The specs

### By the numbers

<div class="bl-stats">
<div><b>2B</b><span>parameters in Arche</span></div>
<div><b>17.4M</b><span>of them trained by the pilot LoRA, under 1%</span></div>
<div><b>14.5 min</b><span>of training, accelerated on one GPU</span></div>
<div><b>98%</b><span>speed calls matching the expert’s, on 300 situations held out from training</span></div>
<div><b>6 of 10</b><span>laps finished on circuits it had never flown</span></div>
<div><b>55</b><span>arches threaded</span></div>
<div><b>2,016</b><span>calls in flight, and 0 the drone couldn’t read</span></div>
<div><b>124.1 km/h</b><span>top speed</span></div>
<div><b>0.53 m</b><span>its closest pass to anything on a finished lap</span></div>
</div>

### The drone and the circuit

Everything runs in [gym-pybullet-drones](https://github.com/utiasDSL/gym-pybullet-drones), an open-source quadcopter simulator built on PyBullet.

- **Drone:** the simulator’s racing quad, 0.83 kg, with 4.17 times as much thrust as weight, rated to 200 km/h.
- **Physics:** 480 steps a second, with rotor drag and body drag.
- **Camera:** 480 × 360 pixels, a 90° tall view, 30 frames a second, held level and tipped 12° down like a stabilised camera.
- **What it knows:** its own position, speed and tilt, as a flight controller’s sensors would give them. Nothing about the obstacles.
- **Circuit:** a loop of sharp turns, down to a 60 m radius, 20 m wide and 1.5 to 1.7 km a lap. About 60 pillars and blocks, always leaving a 4 m lane open, and 5 or 6 arches with 8 m openings set a few metres off the centre of the track.
- **Two layers:** the drone flies out and around the loop 6 m up, then climbs to 22 m on the straight back. At its end it threads the top of a stacked arch, then drops back through the bottom with the split-S.
- **Set speed:** 120 km/h, slowing only for the split-S.
- **Fresh every time:** each circuit is generated from a seed. The exam used 10 that never appeared in training.

<figure>
<img class="bl-map" src="/img/blog/arche-circuit-map.jpg" width="720" height="720" alt="Circuit 13000 from above on a black background: a long straight at the top joining a rounded loop below, obstacles as light dots along the dark track, arches as short purple bars, and the path flown as a white line.">
<figcaption>Circuit 13000 from above: the straight at the top, the loop below, obstacles as dots, arches as purple bars, and the path Arche flew in white.</figcaption>
</figure>

### The eyes

The eyes are D-FINE nano, a small real-time detector pretrained on COCO, trained with the Studio’s own Boxes engine and accelerated on T4 GPUs: pictures at 512 pixels, 8 at a time, learning rate 0.0002.

| Version, and what it trained on | Epochs | Time | Near recall | Precision |
| --- | --- | --- | --- | --- |
| **v1**, from D-FINE nano: 5,835 frames (69,030 boxes) from 26 flights by a planner that knows every obstacle | 8 | 30 min | 98.1% | 0.675 |
| **v2**, from v1: 3,366 frames, most of them ones v1 got wrong flying 10 courses itself | 4 | 9 min | 98.3% | 0.688 |
| **v3**, from v2: 2,514 frames, most of them ones v2 got wrong on 24 practice courses | 4 | 6 min | 98.4% | 0.694 |
| **v4**, from v3: 3,591 frames (41,851 boxes) from 16 flights with the level camera | 4 | 9 min | 99.0% | 0.724 |
| **v5**, from v4, with arches: 6,006 frames from 12 circuit laps, 4,936 of the boxes arches | 5 | 20 min | 97.5% | 0.67 |

Versions 1 to 4 learned two labels, pillar and block, on the corridor below, and were each judged on the same 744 frames from 5 courses they never trained on. Version 5 added the arch for the circuit and was judged on 1,084 frames from 3 laps it never trained on, where it caught 69.9% of all obstacles. Near recall is the share of obstacles taller than 30% of the frame, about 30 m away or closer, that the eyes found: the ones the drone has to dodge next. Every version took about 30 ms a frame on a T4.

### Where it started: the corridor

Before the circuit, the eyes learned on a straight course: 600 m long and 40 m wide, with 100 to 150 pillars and blocks, flown 6 m up at a 162 km/h cruise, with a planner flying the drone from the eyes’ map. Every round took the same exam of 24 courses the eyes never trained on, and the same planner flew them knowing every obstacle’s true position, as a ceiling.

<figure>
<img src="/img/blog/fpv-drone-exams.png" width="1740" height="940" alt="Horizontal bar chart of corridor exam courses finished without a crash, out of 24, cruising at 162 km/h. On the same 24 exam courses: round 2 with eyes v2 finished 20, round 3 with eyes v3 18, round 4 with eyes v4 and the level camera 21, round 5 with the planner fix 23, and the planner given every obstacle’s true position 24. On 24 new courses: round 5 finished 23, and the planner given true positions 23.">
<figcaption>Corridor exam courses finished, round by round.</figcaption>
</figure>

| Round | Finished (of 24) | Average | Top |
| --- | --- | --- | --- |
| 2: eyes v2, camera fixed to the frame | 20 | 145.7 km/h | 167.2 km/h |
| 3: eyes v3 | 18 | 146.0 km/h | 167.1 km/h |
| 4: eyes v4, level camera, a map that tracks | 21 | 146.3 km/h | 166.3 km/h |
| 5: the planner fix, no new training | 23 | 141.8 km/h | 165.8 km/h |
| The planner given every obstacle’s true position | 24 | 144.9 km/h | 165.4 km/h |
{: .bl-compact}

Round 5 then flew 24 new courses and finished 23, at 142.2 km/h on average; the planner given true positions also finished 23. Across all 48 exam courses round 5 finished 46, averaging 142 km/h, with a median closest pass of 1.29 m. Three of round 4’s crashes were replayed on the first 24 while chasing a planner bug, so the 24 new courses are the honest number. The circuit took that setup further: arches, two layers, a split-S, and Arche making the calls.

### Training Arche

Arche learned the job the way any Heura model learns one: a LoRA trained on lessons, scored on an eval set it never trains on. Each lesson is the situation as the eyes saw it, written as text, and the call the planner that sees every obstacle made at that moment. The eyes and planner flew 16 practice circuits to record 3,657 of them; Arche trained on 3,142, and 300 others are the eval set. The base is Arche 0.43.0, which is Qwen3-VL-2B-Instruct with Arche’s 0.43.0 adapter merged in, its SHA-256 checked. The LoRA is rank 16 on every attention and MLP layer of the language model.

We accelerated the run on a GPU rather than running it inside the Studio, so here it is laid out the way the Studio’s Fine-tune tab lays out a run:

<div class="bl-studio" role="group" aria-label="The pilot’s run, laid out like the Fine-tune tab in Heura Studios">
<p class="bl-studio-head"><strong>Fine-tune</strong> <span>Arche 0.43.0 → arche-pilot</span></p>
<p class="bl-studio-set">1 round on 3,142 lessons. Eval set: 300 situations held out from training.</p>
<div class="bl-studio-groups">
<section><h3>Evals</h3><dl>
<dt>Speed call right</dt><dd>98%</dd>
<dt>Line within 1.5 m</dt><dd>57%</dd>
<dt>Median line miss</dt><dd>1.0 m</dd>
<dt>Unreadable answers</dt><dd>0 of 300</dd>
</dl></section>
<section><h3>Training</h3><dl>
<dt>Rounds</dt><dd>1 of 1</dd>
<dt>Epochs</dt><dd>1</dd>
<dt>Steps</dt><dd>393</dd>
<dt>Learning rate</dt><dd>2e-4</dd>
<dt>Trained</dt><dd>17.4M params</dd>
<dt>Loss</dt><dd>0.478 → 0.213</dd>
<dt>Run time</dt><dd>14 min 31 s</dd>
</dl></section>
<section><h3>Serving</h3><dl>
<dt>Answer time</dt><dd>1.0 s on a T4</dd>
<dt>Base model</dt><dd>Arche 0.43.0</dd>
<dt>Adapter</dt><dd>LoRA, rank 16</dd>
<dt>Loaded</dt><dd>4.0 GiB</dd>
<dt>Training peak</dt><dd>5.2 GiB</dd>
</dl></section>
</div>
</div>

<figure>
<img src="/img/blog/arche-pilot-loss.png" width="1589" height="574" alt="A line chart of the training loss falling from 0.370 at step 50 to about 0.2 by step 250 and staying there to step 393, where it is 0.212.">
<figcaption>The learning curve: the mean loss over the last 50 steps, from 0.370 at step 50 to 0.212 at step 393. Over the first 25 steps it was 0.478, and over the last 25, 0.213.</figcaption>
</figure>

On a 20 m wide track, the median miss on the line was 1.0 m, and none of its 300 answers on the eval set came out in a form the drone couldn’t read.

### Results

The exam: 10 circuits the drone had never flown, 1.5 to 1.7 km each, one lap each at a 120 km/h set speed. A lap counts only if the drone gets through every arch, the split-S included, without touching anything.

<figure>
<img src="/img/blog/arche-pilot-exam.png" width="1620" height="574" alt="A bar chart of laps finished out of 10. The planner that sees every obstacle: 7. Arche with the eyes: 6, in black. The eyes and planner without Arche: 5.">
<figcaption>Laps finished on the 10 exam circuits. Arche finished one more than the same eyes and planner flying without it.</figcaption>
</figure>

| Brain | Laps | Crash / miss | Arches | Lap time | Average | At 120 | Closest |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Planner that sees every obstacle | 7 | 3 / 0 | 57 | 51.0 s | 119.4 km/h | 96.8% | 0.18 m |
| **Arche + eyes + safety planner** | **6** | **2** / 2 | 55 | 54.4 s | 111.6 km/h | 73.1% | **0.53 m** |
| Eyes + planner, no Arche | 5 | 3 / 2 | 54 | 52.8 s | 116.2 km/h | 83.8% | 0.44 m |
{: .bl-compact}

Crash / miss counts crashes and missed arches. Lap time, average speed on the loop, time at the 120 km/h set speed and closest pass to anything are over finished laps. Arche crashed the least and gave obstacles the most room, and it was the slowest of the three.

In the air, Arche made 2,016 calls over 414 seconds and 11.9 km of flying, and the drone could read every one. The planner overrode it on 2,847 of its 12,066 decisions: 23.6% across the exam, from 12.9% on circuit 13000 to 36.3% on 13006.

### Circuit by circuit

| Circuit | Lap | Sees every obstacle | Eyes + planner | Arche |
| --- | --- | --- | --- | --- |
| 13000 | 1,552 m | 119.7 km/h | 117.6 km/h | 119.3 km/h |
| 13001 | 1,542 m | 119.7 km/h | 116.4 km/h | 113.3 km/h |
| 13002 | 1,574 m | 120.2 km/h | crash, 789 m | 113.3 km/h |
| 13003 | 1,588 m | 120.2 km/h | 119.6 km/h | crash, 608 m |
| 13004 | 1,514 m | 119.3 km/h | crash, 1,034 m | missed arch, 654 m |
| 13005 | 1,692 m | crash, 273 m | missed arch, 456 m | crash, 696 m |
| 13006 | 1,556 m | crash, 645 m | crash, 901 m | **100.3 km/h** |
| 13007 | 1,606 m | 116.6 km/h | missed arch, 635 m | missed arch, 635 m |
| 13008 | 1,608 m | crash, 236 m | 110.0 km/h | 109.4 km/h |
| 13009 | 1,500 m | 120.2 km/h | 117.3 km/h | 114.1 km/h |
{: .bl-compact}

A speed is a finished lap’s average on the loop; a distance is how far into the lap the flight ended. Arche finished 13006, where both other brains crashed, slowing to 100.3 km/h with the planner overriding it 36.3% of the time. It also finished 13008, where the planner that sees every obstacle crashed 236 m in.

## What we learned on the way

- **A camera fixed to the frame loses the ground.** The first camera was bolted on and tilted up 35°, as on a racing quad. When the drone pitched back to brake, the bottoms of the obstacles, where the map measures distance from, slid out of view right when it mattered. Holding the camera level, retraining the eyes on its view and tracking obstacles across frames took the corridor exam from 18 to 21.
- **The planner’s fallback was backwards.** When every move came too close to something, it picked the one whose trouble came latest, even one that ended in a crash. Now it takes the move that stays clearest. That took the practice courses from 18 of 24 to 48 of 48, and the exam from 21 to 23.
- **Copying the planner with a small network didn’t work.** Before any of this, we trained a small network to fly straight from the boxes by imitating the planner, with DAgger to cover its own mistakes. It crashed on every flight we tried, so the flying stayed with the planner until Arche took over the calls.

## Why 2B is the point

Arche didn’t get there by being big. It got there by being taught. The whole pilot is a 2B model and one rank-16 LoRA, trained in a quarter of an hour on one GPU, and it learned something no chat model is trained for: reading a racing line out of a list of gaps at 120 km/h.

That’s Heura Studios in one flight. Pick the job, write the lessons, train a LoRA on Arche, and take the file home. The eyes in this post are an ordinary Boxes model, and the pilot is an ordinary LoRA, the same kind of file you download when you train in the Studio.

## Limits

- **A safety net rides along.** The planner overrode Arche on 23.6% of its decisions across the exam, and 12.9% on the lap in the video. Arche calls the line and the speed; the planner and the flight computer fly them, and the split-S is the flight computer’s.
- **10 circuits is a small exam.** Six laps against five is a lead, not proof.
- **It isn’t real time yet.** Arche takes about a second per call on a T4, and the simulator waits for it. Five calls a second in real time needs it about 5 times faster.
- **The split-S is slow.** The two layers are only 16 m apart, so the drone brakes to about 40 km/h to fit the half loop.
- **The flight computer is the simulator’s:** a speed, tilt and rate cascade, not Betaflight or PX4 firmware.
- **The drone is simulated.** Rendered frames, simulated physics, and a drone that knows exactly where it is. The eyes trained on boxes the simulator drew, not ones boxed by a person in the Studio; a real drone needs real footage, boxed in the Boxes tab.

## Train your own

Arche is the base model you fine-tune in Heura Studios. If there’s one job you need done, a drone to fly, a robot to steer, a call to make, write the lessons and train. [Start training](https://app.heurastudios.com/signup).
