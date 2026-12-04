# Round 17B — Balanced Space-Filling Geometry

## Outcome

Round 17B adopts a space-first authoring standard and replaces the rejected Round 17A versions of Levels 8–10 with deterministic, geometry-checked candidates. Levels 5–7 and all approved lab content remain frozen. The new Levels 8–10 pass complete geometry validation, static blocker-DAG certification, and full witness replay. Their previews are static renders and still require the developer's physical review.

This is a partial campaign reconstruction: Levels 8–10 changed in this round; Levels 1–7 and 11–20 otherwise retain their existing geometry. Level 10 is materially improved against its rejected Round 17A reconstruction, but remains less occupied than the old 62-arrow layout. Its new candidate is released for review without claiming that the density tradeoff is resolved.

## Baseline and root-cause findings

- Starting production and development parent: `891f71c270d8ef762cfe1b8d8273754b4f521a3e`.
- Baseline campaign snapshot: [`docs/archive/round-17b-baseline/`](archive/round-17b-baseline/).
- The current production metadata was cache-busted and confirmed to report the starting SHA before work began.
- Round 17B preserves the approved Level 5–7 definitions and the ten Mechanics Lab and six Design Lab definitions.

Source inspection confirmed two scoring biases worth removing. [`multiRegionWeave.ts`](../src/game/authoring/multiRegionWeave.ts) selected routes using a direction/turn-seeking score that added a turn-count bonus. [`orientationQuality.ts`](../src/game/authoring/orientationQuality.ts) used exit-heading entropy in ranking candidate orientations. The former could reward added turns independent of how a route occupied the board; the latter could prefer directional dispersion as a score component. The older [`round16b-extend-composition.mjs`](../scripts/authoring/round16b-extend-composition.mjs) also rewarded turn count. The source does **not** show a direct diagonal segment bonus or a required direction ratio, so the prior diagonal-heavy appearance is not attributed to a proven explicit diagonal preference.

The Round 17A gaps also exposed a measurement limitation: its 4×4 empty-region summary could hide smaller, connected gaps, while route length alone treated Euclidean diagonal distance as added length even when it did not improve useful occupancy. The rejected Level 10 reconstruction illustrates the tradeoff: it had independently wound paths but fell from the old layout's 299 route units and 0.8179 sampled cell coverage to 223.037 route units and 0.466 usable cell coverage. Levels 8–9 likewise showed that more route length did not establish that the remaining space looked well used.

These are confirmed properties of the inspected scoring and metrics. Whether a specific score caused the physical response to Levels 8–10 is an inference; the developer's physical judgments remain the quality authority.

## Authoring changes

The new [`spaceFirstQuality.ts`](../src/game/authoring/spaceFirstQuality.ts) reports total segment count and Euclidean route length separately; straight-arrow count; H/V/diagonal segment counts; occupied intersections; usable intersection and cell coverage; connected empty-cell regions; largest gap; large-gap area; device-reserved space; and adjacent clear cells. These values are diagnostics, not direction quotas or an enjoyment score.

[`spaceFirstAuthoring.ts`](../src/game/authoring/spaceFirstAuthoring.ts) makes bounded, seeded proposals from straight, hook, winding, and mixed route families. Candidate contribution scoring considers added usable coverage, reductions in the largest open region, adjacent empty cells and distinct neighboring routes. It does not directly reward direction, turns, exit heading or raw dependency-link count. Straight, diagonal, hooked and winding routes are considered as alternative tools for the available shape of the space. Straight and diagonal segments remain equally legal under existing geometry rules.

The accepted Levels 8–10 were built by hybrid local route additions and then bounded orientation refinement. The process did not impose a direction quota. New straight arrows are included where the proposed path fit the local board and passed the complete geometry and dependency checks. The exact authored definitions are frozen in [`adventure-catalog.json`](../src/game/adventure-catalog.json). Construction scripts and deterministic candidate records are under `scripts/authoring/round17b-*` and [`round17b-candidate-decisions.json`](round17b-candidate-decisions.json).

The selected Level 8 local proposal used seed 171813 and took 51.647 seconds. Level 9 used seed 171914 (149.607 seconds of local refinement, followed by 32 orientation attempts in 185.393 seconds). Level 10 used seed 171010 (925.554 seconds of local refinement, followed by 128 orientation attempts in 272.359 seconds). These bounded searches are reproducible but show that the current large-board approach is still expensive; manual or hybrid construction should be used sooner on future large boards rather than scaling attempt counts.

## Levels 8–10 comparison

Coverage denominators are board-intersection and board-cell counts, excluding the distinction between path length and the number of occupied cells. `large gap` counts usable cells in the audit's connected empty regions meeting its size cutoff. It is a reproducible proxy and not a perceptual segmentation. H/V/D counts are descriptive only.

| Level | Arrows | Route length | Segments | Occupied intersections | Intersection coverage | Cell coverage | Largest empty component | Large-gap cells | Straight arrows | H / V / D segments |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 8 before → after | 26 → 32 | 135.782 → 156.439 (+15.2%) | 113 → 132 | 139 → 164 | .6178 → .7289 | .4694 → .5612 | 18 → 10 | 76 → 30 | 2 → 5 | 28/30/55 → 38/35/59 |
| 9 before → after | 33 → 39 | 161.338 → 192.238 (+19.1%) | 134 → 162 | 167 → 201 | .5779 → .6955 | .4531 → .5508 | 27 → 15 | 115 → 61 | 2 → 4 | 32/36/66 → 50/39/73 |
| 10 rejected R17A → after | 33 → 39 | 223.037 → 252.936 (+13.4%) | 187 → 214 | 220 → 253 | .6094 → .7008 | .4660 → .5463 | 50 → 24 | 105 → 44 | 0 → 1 | 51/49/87 → 66/54/94 |

The duplicate first columns are intentional: “before” and “after” in each row are the two compared states. The candidate records include the full underlying values and route-length distributions.

| Level | Unique neighboring arrows, mean | Bend contacts | Ordinary dependency links / depth | Opening moves | Sampled forced-move rate | Longest sampled forced run | Sampled order disagreement |
|---|---:|---:|---:|---:|---:|---:|---:|
| 8 before → after | 4.615 → 5.188 | 261 → 349 | 54/6 → 85/8 | 6 → 6 | .1374 → .1473 | 5 → 5 | .2324 → .1991 |
| 9 before → after | 4.667 → 5.436 | 294 → 402 | 88/8 → 80/6 | 5 → 7 | .1255 → .0733 | 4 → 2 | .1876 → .3429 |
| 10 rejected R17A → after | 4.667 → 4.872 | 500 → 580 | 103/16 → 131/14 | 7 → 8 | .1818 → .1282 | 7 → 3 | .1227 → .1569 |

Removal-order statistics come from deterministic policy samples, not exhaustive enumeration. In particular, Level 8's sampled forced-move rate rose slightly and its sampled disagreement fell; the change is accepted for the clear whole-board occupancy gain, with that logical tradeoff called out for physical review. Levels 9 and 10 improved these sampled measures. None of these values establishes player enjoyment.

### Level 10 historical tradeoff

The old 62-arrow Level 10 had 299 route units, 361/361 occupied grid intersections, 0.8179 sampled cell coverage, 36 straight arrows, H/V/D segment counts of 129/170/0, 237 ordinary dependency links, depth 43, five initial moves, and sampled order disagreement of .0449. It was substantially more occupied but visibly orderly and derived from a single route partition. The rejected Round 17A version was more irregular but too sparse. The Round 17B version has 39 arrows, 252.936 route units, 0.7008 intersection occupancy, 0.5463 usable cell coverage, 131 dependency links, depth 14, eight opening moves, and shorter sampled forced runs. This improves space use and removal choice relative to the rejected R17A candidate while retaining winding routes; it does not recover the old layout's raw occupancy. The developer should compare the actual previews before this geometry is considered physically approved.

## Campaign status

Stable level IDs, titles and numbers are unchanged. For Levels 8–10, the old and new content versions and puzzle fingerprints are recorded in the candidate report. All other active definitions compare equal to the R17B baseline archive at the catalog-content level.

| Level | Stable ID | Title | Grid | Arrows | Content version | R17B geometry status | Mechanic / validation | Physical status |
|---:|---|---|---|---:|---:|---|---|---|
| 1 | first-flight-001 | First Steps | 5×5 | 5 | 2 | unchanged | ordinary / exact or DAG per audit | retained |
| 2 | first-flight-002 | Close Quarters | 6×6 | 8 | 2 | unchanged | ordinary / exact or DAG per audit | retained |
| 3 | first-flight-003 | Winding Paths | 7×7 | 10 | 3 | unchanged | ordinary / exact or DAG per audit | retained |
| 4 | first-flight-004 | The Weave | 7×8 | 12 | 2 | unchanged | ordinary / exact or DAG per audit | retained |
| 5 | first-flight-005 | First Challenge | 8×8 | 14 | 3 | unchanged | ordinary / exact or DAG per audit | physically approved earlier |
| 6 | first-flight-006 | Larger Weave | 10×10 | 19 | 3 | unchanged | ordinary / exact or DAG per audit | physically approved “Just right” |
| 7 | first-flight-007 | The Deep Weave | 12×12 | 23 | 4 | unchanged | ordinary / exact or DAG per audit | physically approved “Just right” |
| 8 | first-flight-008 | Grand Weave | 14×14 | 32 | 4 | revised from v3 | ordinary / static blocker-DAG | new geometry; review pending |
| 9 | first-flight-009 | The Vast Weave | 16×16 | 39 | 4 | revised from v3 | ordinary / static blocker-DAG | new geometry; review pending |
| 10 | first-flight-010 | The Great Tangle | 18×18 | 39 | 3 | revised from v2 | ordinary / static blocker-DAG | new geometry; review pending |
| 11 | first-flight-011 | The Labyrinth | 20×20 | 75 | 1 | unchanged | ordinary / exact or DAG per audit | retained |
| 12 | first-flight-012 | Into the Void | 7×7 | 10 | 1 | unchanged | black hole / complete mechanic proof | retained |
| 13 | first-flight-013 | The Hungry Weave | 10×10 | 20 | 1 | unchanged | black holes / complete mechanic proof | retained |
| 14 | first-flight-014 | Against the Count | 8×8 | 12 | 1 | unchanged | countdown / complete mechanic proof | retained |
| 15 | first-flight-015 | Locked Paths | 12×12 | 30 | 1 | unchanged | countdowns / complete mechanic proof | retained |
| 16 | first-flight-016 | The Other Side | 8×8 | 12 | 1 | unchanged | one portal pair / complete mechanic proof | retained |
| 17 | first-flight-017 | Crossroads | 12×12 | 30 | 1 | unchanged | one portal pair / complete mechanic proof | retained |
| 18 | first-flight-018 | The Gathering | 14×14 | 40 | 1 | unchanged | countdowns + black holes / complete mechanic proof | retained |
| 19 | first-flight-019 | Through the Void | 16×16 | 50 | 1 | unchanged | one portal pair + black hole / complete mechanic proof | retained |
| 20 | first-flight-020 | The Grand Escape | 20×20 | 70 | 2 | unchanged | all three approved mechanics / complete mechanic proof | retained |

The exact proof method and result for every level are recorded in [`round17b-final-quality.json`](round17b-final-quality.json). The table abbreviates “exact or DAG” for the ordinary boards because the audit record is authoritative and distinguishes the applicable method per level. No exact-enumeration counts are claimed for Levels 8–10; they use complete static blocker-DAG certificates and witnesses replayed through the simulator.

## Fingerprints and recovery

| Level | Previous content version / puzzle fingerprint | New content version / puzzle fingerprint |
|---:|---|---|
| 8 | v3 / `f1447daf749d4d3c64872d3ac4959004aa9a9718c9ce0c55261fb479f212a7a2` | v4 / `75e861cc1014c039cef4bc74ad52d3e08867b02a358c0cf6ae19fce6cd8b6406` |
| 9 | v3 / `89e5ecdcc6b6d9d294800fe98f60ed7cb8b502bded96904929385831a461b48e` | v4 / `cf95b6c3f5f7cdc6ca2fb4067df6c6b87cdfa1bb43f71d3a2cfbbda3c8916cbd` |
| 10 | v2 / `e51355adc0ed9c229a46583e6b0423c70ef35c3b83cd223c11c94bc26f3df4f8` | v3 / `8dcf6c3e3bc68afd0a5a0e88c93976f33b10596ff65fd3d33e8622f0f22186e4` |

The full old and new puzzle and content fingerprints are in [`round17b-candidate-decisions.json`](round17b-candidate-decisions.json); the complete baseline catalog and each level definition are recoverable under [`archive/round-17b-baseline/`](archive/round-17b-baseline/). The checkpoint tag `checkpoint/round-17b-before-balanced-geometry` points to the production baseline.

## Validation, compatibility and performance

- The final audit covers 20 campaign levels and 10 Mechanics Lab entries; seven deterministic legal-play samples per campaign level are trajectory samples, not exhaustive state enumeration.
- Levels 8–10 each pass `validateLevel`, the complete static blocker-DAG certificate, and a complete witness of 32, 39 and 39 removals respectively. The full final audit took 207,036 ms on the local desktop Node environment.
- Levels 5–7 fingerprints match the baseline. Original Design Lab and Mechanics Lab catalogs were not edited. Save schema remains v5; campaign IDs and completion-credit semantics remain unchanged.
- No runtime simulator, collision, countdown, portal, black-hole, or movement policy changed in Round 17B. The already approved countdown red/no-heart behavior is untouched.
- The space-use audit and authoring scripts are offline-only; no runtime generation or app dependency was added.
- `npm test`: 248 passing tests in 34 files; `npm run typecheck` passed; `npm audit` reported zero vulnerabilities.
- All five workflow flag combinations passed local build verification: public with all temporary features disabled, full prelaunch, each lab disabled independently, and labs requested while Level Select is disabled. Production artifact verification confirmed the public build has twenty campaign levels, permanent countdown/portal/black-hole mechanics, and no QA modules or temporary lab routes.
- A warmed desktop Node microbenchmark used 500 session/camera setup samples and 1,000 successful and blocked move samples per changed level. Median / p95 successful-move times were L8 35.98 / 56.02 ms, L9 0.82 / 1.33 ms, and L10 21.75 / 37.97 ms. Median / p95 blocked-move times were L8 5.11 / 10.80 ms, L9 2.96 / 5.74 ms, and L10 8.25 / 12.12 ms. The complete DAG certificate took 0.79s, 0.93s and 1.48s respectively. Session/camera setup medians were below 0.005 ms. These values are local Node measurements and are sensitive to the sampled route and host load; they are not browser frame times or iPhone latency. The prior Round 17A benchmark was one cold move per level, so it is not a directly controlled baseline comparison.
- Level 10's bounded local-construction pass took 15.4 minutes. This remains the clearest authoring-efficiency concern.
- QA remains paused and the temporary QA-to-production synchronizer remains disabled.
- Render outputs are static. The layout was directly inspected from SVG-rendered full-board and phone-scale screenshots; no physical-device testing occurred. The developer's previous approval of Levels 5–7 should not be repeated.
- `npm audit` should be rerun with final validation; the Round 17A `ws` remediation reported zero vulnerabilities, but that historical result is not a substitute for the current command.

## Visual evidence

All items below are actual static renderer output from the frozen definitions, not concept art or a live browser/phone session.

| Evidence | Preview |
|---|---|
| Level 8 full before/after | [SVG](previews/round-17b-balanced-space-filling/level-08-balanced-v2/level-08-before-after.svg) |
| Level 8 390×844 phone comparison | [SVG](previews/round-17b-balanced-space-filling/level-08-balanced-v2/level-08-before-after-phone-390x844.svg) |
| Level 8 arrow IDs | [SVG](previews/round-17b-balanced-space-filling/level-08-balanced-v2/level-08-candidate-arrow-ids.svg) |
| Level 9 full before/after | [SVG](previews/round-17b-balanced-space-filling/level-09-balanced/level-09-before-after.svg) |
| Level 9 390×844 phone comparison | [SVG](previews/round-17b-balanced-space-filling/level-09-balanced/level-09-before-after-phone-390x844.svg) |
| Level 9 arrow IDs | [SVG](previews/round-17b-balanced-space-filling/level-09-balanced/level-09-candidate-arrow-ids.svg) |
| Level 10 new vs rejected R17A | [SVG](previews/round-17b-balanced-space-filling/level-10-balanced-vs-rejected/level-10-before-after.svg) |
| Level 10 390×844 phone comparison | [SVG](previews/round-17b-balanced-space-filling/level-10-balanced-vs-rejected/level-10-before-after-phone-390x844.svg) |
| Level 10 new vs old original | [SVG](previews/round-17b-balanced-space-filling/level-10-vs-original/level-10-before-after.svg) |
| Levels 8–10 occupied-space maps | [Level 8](previews/round-17b-balanced-space-filling/space-use/level-08-space-use.svg) · [Level 9](previews/round-17b-balanced-space-filling/space-use/level-09-space-use.svg) · [Level 10](previews/round-17b-balanced-space-filling/space-use/level-10-space-use.svg) |

## Incremental physical review

Please review only changed geometry in this round:

1. Level 8: is the increase in occupied space visible, and do the straight, diagonal and winding routes feel selected naturally for the gaps?
2. Level 9: does the denser whole-board composition remain readable and cohesive, with varied legal choices?
3. Level 10: compare its winding composition and remaining empty regions against the older versions; does the new balance improve on both the orderly original and the sparse rejected reconstruction?
4. Across the three boards, assess space utilization, overall directional balance, straight-arrow usefulness, diagonal usefulness, winding-route relationships, readability and the act of unraveling.

Levels 5–7 and already-approved gameplay behaviors are unchanged and are not part of this retest. No complete solution is included here.

## Remaining work

- Levels 1–4, 11–20 were not reconstructed in this round. Levels 5–7 remain frozen because they were physically approved.
- Levels 8–10 await physical review. Level 8's sampled forced-move rate rose slightly; Level 10 remains materially less occupied than its old regular layout despite gains over the rejected R17A version.
- Space-use and sampled-choice statistics are proxies. Visual cohesion, perceived density, puzzle difficulty and enjoyment require human review.
- Complete campaign reconstruction, device-enabled levels, mobile touch precision, and physical iPhone review remain future work.
