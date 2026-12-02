# Round 16 Runtime Benchmark

## Method

`scripts/benchmark-round16-runtime.mjs` measures the shared mechanic simulator for eight evenly spaced actions from each frozen completion witness, with five timed repetitions per sampled action. It uses the real catalog routes, portal and hole routing, arrow collision checks, and countdown state. It excludes browser input, SVG rendering, animation, and device performance. Values are local Node timings, not iPhone benchmarks.

The pre-filter baseline and optimized run used the same local Node v24.20.0 environment. Timing values are indicative; compare the broad trend rather than treating them as device guarantees.

## Results after conservative spatial broad phase

| Level | Arrows | p50 per sampled move (ms) | p95 (ms) | Max (ms) |
|---:|---:|---:|---:|---:|
| 12 | 10 | 4.554 | 19.315 | 23.329 |
| 13 | 20 | 1.807 | 15.902 | 16.430 |
| 14 | 12 | 1.797 | 11.279 | 11.695 |
| 15 | 30 | 2.619 | 15.751 | 16.388 |
| 16 | 12 | 2.487 | 7.639 | 12.832 |
| 17 | 30 | 0.783 | 4.118 | 4.220 |
| 18 | 40 | 0.845 | 5.168 | 7.649 |
| 19 | 50 | 1.426 | 5.861 | 7.673 |
| 20 | 70 | 2.489 | 6.379 | 6.498 |

The Level 20 sample's pre-filter p95/max were 428.033/454.080 ms; after filtering they were 6.379/6.498 ms. This reduction is from skipping narrow-phase arrow tests only when conservative expanded path bounds are disjoint. The exact collision tests still decide every candidate pair that can geometrically interact.

After the focused Level 20 geometry update added two short diagonal links, the same local sampler measured p50 2.539 ms, p95 7.161 ms, and max 14.017 ms for Level 20. The small difference from the earlier run is normal local timing variation; both samples remain well below the pre-filter result.

The complete offline campaign validation took 20.523 seconds in the final optimized run, compared with 94.073 seconds in the prior Round 16 report. That audit still performs geometry validation, blocker analysis, witness replay, and exact state audits where configured; it is never run at ordinary gameplay startup.

## Broad-phase safety

The broad phase expands each centerline bound by 0.45 board units plus half of any additional clearance. The widest arrowhead tip, including its outline, fits within this envelope; tail and body footprints are smaller. The two expanded bounds therefore still overlap for any pair that could satisfy the existing body, head, tail, or sampled swept-contact rules. The filter cannot declare a collision or change collision tolerances. Regression tests cover close head/body contacts, body crossings, separated paths, and extra-clearance samples. Full catalog validation and witness replay passed with the optimization enabled.

## Limits

This benchmark does not measure browser paint time, memory, input-to-animation latency, Safari/WebKit performance, or a physical iPhone. The developer should include Level 20 tapping, zoom, pan, and blocked-arrow reversal in the next device review.
