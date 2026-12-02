---
title: "Heura Arche is 2B. We taught it to race a drone at 120 km/h."
description: "We fine-tuned Heura Arche, our 2B base model, for 15 minutes on one free Kaggle GPU to call the line and the speed for a simulated FPV racer. On 10 circuits it had never flown, it finished 6 laps through 55 arches, calling the same speed as the expert 98% of the time."
author: Ryan
---

Heura Arche is our base model, and it’s small: 2 billion parameters, 4 GiB of GPU memory once loaded. Heura Studios is built on one bet: you don’t need a bigger model, you need your model trained on your one job.

So we gave Arche a job that has nothing to do with chat. In our [last post](/blog/fpv-drone/), a Boxes model learned to be the eyes of a simulated FPV racing drone. This time Arche sits in the pilot’s seat. Five times a second it reads what the eyes see, written out as text, and calls the line to fly and the speed to hold: on a looping circuit, at 120 km/h, through arches, with a split-S between two layers of track. A planner rides along as a safety net and only steps in to stop a crash or a missed arch.

One LoRA, trained for 14 and a half minutes on one of Kaggle’s free T4 GPUs, took Arche there. On 10 circuits it had never flown, it finished 6 laps and threaded 55 arches. Quizzed on 300 situations it had never seen, it called the same speed as the expert 98% of the time, and it never once answered in a format the drone couldn’t read.

<figure>
<video class="bl-wide" src="/img/blog/arche-pilot-flight.mp4" poster="/img/blog/arche-pilot-flight-poster.jpg" width="1680" height="720" controls muted loop playsinline preload="metadata" aria-label="A first-person lap of a racing circuit at about 120 km/h on a black background. Pillars, blocks and arches are lit up white, each in a coloured box with its label and score: pink for pillars, blue for blocks, purple for arches. A bar at the bottom shows the speed, the height and Heura Arche’s latest call. On the right, the circuit from above and the path flown."></video>
<figcaption>Heura Arche piloting exam circuit 13000: one lap in 52 seconds, 119.3 km/h on average and 121.2 at the top, never closer than 0.99 m to anything. The safety planner overruled 12.9% of Arche’s calls on this lap. Left: the drone’s camera, with the boxes its eyes drew and Arche’s call at the bottom. The video is repainted black for clarity; the drone saw the normal render. Right: the circuit from above and the path flown.</figcaption>
</figure>

## The job

Everything runs in [gym-pybullet-drones](https://github.com/utiasDSL/gym-pybullet-drones), an open-source quadcopter simulator built on PyBullet, with the same racing quad as last time: 0.83 kg, 4.17 times as much thrust as weight.

- **Circuit:** a loop of sharp turns, down to a 60 m radius, 20 m wide and 1.4 to 1.7 km a lap. About 60 pillars and blocks, always leaving a 4 m lane open, and 5 or 6 arches with 8 m openings set a few metres off the centre of the track.
- **Two layers:** the drone flies out and around the loop 6 m up, then climbs to 22 m on the straight back. At its end it threads the top of a stacked arch, then drops back through the bottom with a split-S: a half roll and a half loop.
- **Set speed:** 120 km/h, slowing only for the split-S.
- **Fresh every time:** each circuit is generated from a seed. The exam used 10 that never appeared in training.

## What Arche does in the cockpit

1. **Eyes, 30 times a second.** A Boxes model (D-FINE nano, now with a third label, arch) finds every pillar, block and arch in the camera frame. On 1,084 test frames it caught 97.5% of the nearby ones, in 33 ms a frame.
2. **Map.** The boxes become a map of what’s ahead.
3. **Arche, 5 times a second.** The map and the drone’s state go to Arche as plain text: its speed, where it sits across the track, how the track turns, and for each stretch ahead, the gap that’s free and any arch. Arche answers in one short line, like `line +2.5, speed 100`: where to be across the track, in metres, and what share of the set speed to hold.
4. **Safety planner.** It flies Arche’s call through 363 short futures and keeps it, unless it would hit something or miss an arch. Then it takes over, and the overrule is logged.
5. **Flight computer, 240 times a second.** It turns the plan into motor commands, points the nose down the track, and flies the split-S.

## Training Arche

Arche learned the job the way any Heura model learns one: a LoRA trained on lessons, scored on an eval set it never trains on. Each lesson is the situation as the eyes saw it, written as text, and the call the planner that sees every obstacle made at that moment: 3,657 of them from 16 practice circuits. The base is Heura Arche 0.43.0, which is Qwen3-VL-2B-Instruct with Arche’s 0.43.0 adapter merged in, its SHA-256 checked. The LoRA is rank 16 on every attention and MLP layer of the language model.

The run went on one of Kaggle’s T4s rather than inside the Studio, so here it is laid out the way the Studio’s Fine-tune tab lays out a run:

<div class="bl-studio" role="group" aria-label="The pilot’s run, laid out like the Fine-tune tab in Heura Studios">
<p class="bl-studio-head"><strong>Fine-tune</strong> <span>Heura Arche 0.43.0 → arche-pilot</span></p>
<p class="bl-studio-set">1 round on 3,657 lessons. Eval set: 300 situations held out from training.</p>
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
<dt>Learning rate</dt><dd>2e-4</dd>
<dt>Loss</dt><dd>0.370 → 0.212</dd>
<dt>Run time</dt><dd>14 min 31 s</dd>
</dl></section>
<section><h3>Serving</h3><dl>
<dt>Answer time</dt><dd>1.0 s on a T4</dd>
<dt>Base model</dt><dd>Heura Arche 0.43.0</dd>
<dt>Adapter</dt><dd>LoRA, rank 16</dd>
<dt>GPU memory</dt><dd>5.2 GiB peak</dd>
</dl></section>
</div>
</div>

On a 20 m wide track, the median miss on the line was 1.0 m, and none of its 300 answers came out in a form the drone couldn’t read.

## Results

The exam: 10 circuits the drone had never flown, one lap each at a 120 km/h set speed. A lap counts only if the drone gets through every arch, the split-S included, without touching anything.

<figure>
<img src="/img/blog/arche-pilot-exam.png" width="1620" height="574" alt="A bar chart of laps finished out of 10. The planner that sees every obstacle: 7. Heura Arche with the eyes: 6, in black. The eyes and planner without Arche: 5.">
<figcaption>Laps finished on the 10 exam circuits. Heura Arche finished one more than the same eyes and planner flying without it.</figcaption>
</figure>

| Brain | Laps | Crashes | Missed arches | Arches cleared | Loop average | At set speed |
| --- | --- | --- | --- | --- | --- | --- |
| Planner that sees every obstacle | 7 | 3 | 0 | 57 | 119.4 km/h | 96.8% |
| **Heura Arche, with the eyes and the safety planner** | **6** | **2** | 2 | 55 | 111.6 km/h | 73.1% |
| Eyes and planner, no Arche | 5 | 3 | 2 | 54 | 116.2 km/h | 83.8% |

Arche had the fewest crashes of the three. It was also the slowest: it held the set speed 73% of the time and averaged 111.6 km/h on the loop.

## Why 2B is the point

Arche didn’t get there by being big. It got there by being taught. The whole pilot is a 2B model and one rank-16 LoRA, trained in a quarter of an hour on a free GPU, and it learned something no chat model is trained for: reading a racing line out of a list of gaps at 120 km/h.

That’s Heura Studios in one flight. Pick the job, write the lessons, train a LoRA on Arche, and take the file home. The eyes in this post are an ordinary Boxes model, and the pilot is an ordinary LoRA, the same kind of file you download when you train in the Studio.

## Limits

- **A safety net rides along.** The planner overruled 23.9% of Arche’s calls across the exam, and 12.9% on the lap in the video. Arche calls the line and the speed; the planner and the flight computer fly them, and the split-S is the flight computer’s.
- **10 circuits is a small exam.** Six laps against five is a lead, not proof.
- **It isn’t real time yet.** Arche takes about a second per call on a T4, and the simulator waits for it. Five calls a second in real time needs it about 5 times faster.
- **The split-S is slow.** The two layers are only 16 m apart, so the drone brakes to about 40 km/h to fit the half loop.
- **It’s a simulation.** Rendered frames, simulated physics, and a drone that knows exactly where it is, as in the [last post](/blog/fpv-drone/).

## Train your own

Arche is the base model you fine-tune in Heura Studios. If there’s one job you need done, a drone to fly, a robot to steer, a call to make, write the lessons and train. [Start training](https://app.heurastudios.com/signup).
