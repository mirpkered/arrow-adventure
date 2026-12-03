# Round 16A — Deep Tangle Investigation

## Status

This pass adds offline quality diagnostics and reproduces the baseline audit for all twenty campaign levels. No campaign candidate met the complete validation and visual-improvement bar during this pass, so the frozen twenty-level catalog remains unchanged. No production release is made from this branch. Production remains at the verified baseline until a stronger and fully validated puzzle is available.

## Baseline

* Source and production baseline: `4251bd3e6bc8fecd3907cbe49a4c515478348262`.
* Development branch: `round-16a/deep-tangle-overhaul`.
* Recovery reference: `checkpoint/round-16a-before-deep-tangle`.
* Catalog: 20 campaign puzzles and 10 isolated Mechanics Lab experiments.
* Save schema: v5. No persistence or runtime mechanic behavior changed.
* QA remains paused; the QA-to-production synchronizer remains disabled.
* Full baseline analyzer: [round16a-baseline-quality.json](round16a-baseline-quality.json).

The baseline audit measures all 20 levels. Each level has seven deterministic legal-play trajectories. Those are sampled behavior, not exhaustive state enumeration. Solvability is reported separately using the existing exact, static DAG, or monotonic mechanics method. The rerun completed in about 205 seconds and all twenty levels passed their applicable complete solvability check. Pairwise order disagreement among sampled policies ranges from 0.0456 (Level 10) to 0.3579 (Level 16); this is a normalized sample statistic, not a difficulty or enjoyment score.

## Root cause

The currently frozen definitions remain valid and the mechanics work, but the Round 16 authoring pipeline has structural constraints that can make the removals feel orderly:

* `round16-generate-campaign.mjs` creates Levels 12–19 from grid-forest path partitions. `gridForest.ts` partitions the visible-intersection lattice into degree-limited paths, using a route-length cap tied to point count and arrow count. This strongly regularizes the route corridors.
* Level 20 uses `hamiltonianWeave.ts`: it slices one spanning Hamiltonian path into the requested route pieces. The routes therefore inherit a shared serpentine backbone, even if the paths do not geometrically overlap.
* Acyclic orientation is then selected to establish solvability. That makes the removal graph valid, but candidate selection is not explicitly optimized for choice diversity or spatially distributed unlocks.
* Devices are assigned after arrow paths are made, by searching available exit rays. This encourages devices to share a convenient row, column, or travel corridor.

Observed baseline evidence supports investigating both the geometry and the sequence. Level 20 has 70 arrows, 267 ordinary blocker links, dependency depth 37, eight initial legal moves, mean available choices of 3.11 over seven strategies, a sampled forced-move rate averaging 0.31, and a longest sampled forced run of 18. Its policy sequences have only 0.0864 normalized pairwise order disagreement. The 3 countdowns, 2 portal endpoints, and 1 black hole all occupy y=6. Level 18's 4 devices share x=2; Level 19's 3 devices share x=16. These metrics do not prove a poor experience by themselves, but they match the reported linear presentation and point to an authoring pipeline that overuses one-axis corridors.

## Baseline summary

| Level | Grid / arrows | Route units | Short / medium / long | Turns | Interleaved pairs | Mean distinct neighbors | Arrow dependencies / depth | Cross-region links | Uppermost opening choices | Mean sampled choices | Mean forced rate / longest sampled run |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 First Steps | 5×5 / 5 | 31 | 1 / 4 / 0 | 22 | 3 | 2.80 | 4 / 3 | 4 | 2 | 1.26 | 0.74 / 4 |
| 2 Close Quarters | 6×6 / 8 | 41 | 3 / 5 / 0 | 29 | 8 | 3.25 | 9 / 4 | 9 | 3 | 1.79 | 0.43 / 3 |
| 3 Winding Paths | 7×7 / 10 | 54 | 3 / 7 / 0 | 39 | 9 | 3.80 | 12 / 4 | 12 | 4 | 2.61 | 0.21 / 5 |
| 4 The Weave | 7×8 / 12 | 60 | 4 / 8 / 0 | 47 | 9 | 3.50 | 16 / 7 | 14 | 4 | 1.89 | 0.52 / 6 |
| 5 First Challenge | 8×8 / 15 | 66 | 7 / 8 / 0 | 50 | 11 | 3.87 | 28 / 8 | 26 | 3 | 2.13 | 0.25 / 5 |
| 6 Larger Weave | 10×10 / 20 | 101 | 8 / 12 / 0 | 73 | 17 | 4.40 | 31 / 4 | 25 | 5 | 3.89 | 0.12 / 4 |
| 7 The Deep Weave | 12×12 / 30 | 139 | 14 / 16 / 0 | 101 | 24 | 4.60 | 62 / 6 | 46 | 4 | 3.59 | 0.13 / 3 |
| 8 Grand Weave | 14×14 / 40 | 185 | 17 / 23 / 0 | 138 | 36 | 5.00 | 95 / 10 | 76 | 9 | 4.80 | 0.14 / 5 |
| 9 The Vast Weave | 16×16 / 50 | 239 | 22 / 28 / 0 | 178 | 42 | 5.00 | 104 / 15 | 68 | 13 | 5.47 | 0.13 / 6 |
| 10 The Great Tangle | 18×18 / 62 | 299 | 26 / 34 / 2 | 49 | 76 | 5.64 | 237 / 43 | 217 | 5 | 1.96 | 0.53 / 40 |
| 11 The Labyrinth | 20×20 / 75 | 366 | 32 / 40 / 3 | 54 | 91 | 5.79 | 325 / 48 | 291 | 6 | 2.83 | 0.29 / 21 |
| 12 Into the Void | 7×7 / 10 | 49 | 3 / 7 / 0 | 37 | 7 | 3.40 | 12 / 4 | 10 | 2 | 2.14 | 0.17 / 3 |
| 13 The Hungry Weave | 10×10 / 20 | 86 | 11 / 9 / 0 | 63 | 12 | 4.40 | 38 / 6 | 35 | 7 | 3.41 | 0.16 / 2 |
| 14 Against the Count | 8×8 / 12 | 61 | 3 / 9 / 0 | 46 | 7 | 3.83 | 12 / 4 | 10 | 3 | 2.40 | 0.19 / 3 |
| 15 Locked Paths | 12×12 / 30 | 130 | 15 / 15 / 0 | 97 | 20 | 4.80 | 65 / 11 | 52 | 4 | 2.75 | 0.24 / 6 |
| 16 The Other Side | 8×8 / 12 | 57 | 5 / 7 / 0 | 41 | 7 | 3.67 | 11 / 3 | 10 | 4 | 3.20 | 0.11 / 1 |
| 17 Crossroads | 12×12 / 30 | 122.41 | 15 / 15 / 0 | 89 | 14 | 4.27 | 67 / 9 | 57 | 6 | 2.97 | 0.22 / 5 |
| 18 The Gathering | 14×14 / 40 | 161 | 23 / 17 / 0 | 112 | 26 | 4.45 | 79 / 7 | 61 | 9 | 4.43 | 0.10 / 3 |
| 19 Through the Void | 16×16 / 50 | 219 | 23 / 27 / 0 | 159 | 37 | 4.60 | 120 / 11 | 83 | 9 | 5.67 | 0.07 / 4 |
| 20 The Grand Escape | 20×20 / 70 | 338.83 | 30 / 37 / 3 | 46 | 66 | 5.17 | 267 / 37 | 244 | 8 | 3.11 | 0.31 / 16 |

Opening choices are the uppermost-policy opening count. Mean choices and forced-move rate average the seven deterministic trajectories; the final column reports the maximum forced run observed in any one of them. “Depth” and “links” use only arrow-to-arrow dependencies; device effects are separately measured. These are diagnostics, not a human difficulty score.

Levels 1–11 remain useful foundations and are not modified. Among Levels 12–20, Level 15 and Level 17 have meaningful dependency structures but several strategies still have extended forced sequences. Level 18 has nine opening moves and more options, but its device arrangement is concentrated. Level 19 has broad choices but devices in one boundary column. Level 20 has the clearest combination of device collinearity and sampled forced-run concern. These are review prompts, not automatic aesthetic verdicts.

## Authoring and analysis changes

The branch includes:

* A reusable offline quality analyzer with route/coverage, length, turn, direction, neighborhood, interleaving, graph, device, and deterministic removal-trace measurements.
* An all-campaign quality audit that records fingerprints, appropriate solvability method, and seven reproducible legal-play strategies per level.
* Optional route-scale profiles for the grid-forest and Hamiltonian experiment generators; original default generation remains unchanged.
* A small independent-route multi-region packer that keeps a complete removal witness while adding routes. It passes a 6×6 fixture but has not yielded a useful dense campaign candidate.
* Fixed-route orientation search and mechanic-aware device-position search, both requiring certificate replay.
* Static candidate comparison renders for Level 15 at full-board and 390×844 scales.

## Candidate work and decisions

Candidate families explored included route-scale-biased forests, Hamiltonian slices with longer-route profiles, alternate fixed-route orientations, independent multi-region route packing, device-only relocation, and geometry/device co-generation for Levels 15, 17, and 20.

No candidate is frozen. Several variants passed a complete proof but did not improve the puzzle overall: the Hamiltonian variants were more serial and visually read as parallel lanes; some forest candidates reduced dependencies and interleaving while leaving an overly uniform route field; fixed-route orientation search did not change Level 15's dependency depth or opening choices enough; the multi-region packer could not pack dense campaign-sized fixtures; and no Level 20 device-only layout passed all route interaction and countdown-stage requirements. The report keeps those failed experiments separate from the active catalog.

The 12 candidate data files contain 48 certificate-passing candidate records across 12 experiment reports; this is a record count, not 48 unique geometry families. Sixteen representative decisions are recorded in [round16a-candidate-report.json](round16a-candidate-report.json), including whether the candidate received a static render review or only metric/validation screening. The main comparison was rejection after screening or render review, not merely lack of a solver witness.

Candidate previews (static renderer output, not browser gameplay captures; inspected in a desktop browser during this pass):

* [Baseline versus Level 15 seed 163184](previews/round-16a-deep-tangle/level-15-seed-163184-before-after-full.svg)
* [390×844 baseline versus Level 15 seed 163184](previews/round-16a-deep-tangle/level-15-seed-163184-before-after-phone-390x844.svg)
* [Seed 163184 arrow IDs](previews/round-16a-deep-tangle/level-15-seed-163184-candidate-arrow-ids.svg)
* [Alternative forest comparison, seed 163141](previews/round-16a-deep-tangle/level-15-seed-163141-before-after-full.svg)
* [Alternative Hamiltonian comparison, seed 163182](previews/round-16a-deep-tangle/level-15-seed-163182-before-after-full.svg)
* [Level 12 candidate, seed 162841](previews/round-16a-deep-tangle/level-12-seed-162841-before-after-full.svg) and [phone-scale comparison](previews/round-16a-deep-tangle/level-12-seed-162841-before-after-phone-390x844.svg)
* [Level 14 candidate, seed 163082](previews/round-16a-deep-tangle/level-14-seed-163082-before-after-full.svg) and [phone-scale comparison](previews/round-16a-deep-tangle/level-14-seed-163082-before-after-phone-390x844.svg)
* [Level 18 candidate, seed 163482](previews/round-16a-deep-tangle/level-18-seed-163482-before-after-full.svg) and [Level 19 candidate, seed 163582](previews/round-16a-deep-tangle/level-19-seed-163582-before-after-full.svg)

Existing frozen campaign references: [20-level contact sheet](previews/round-16-adventure-mechanics/campaign-contact-sheet.svg), [new-level contact sheet](previews/round-16-adventure-mechanics/new-levels-contact-sheet.svg), [Level 20 device map](previews/round-16-adventure-mechanics/level-20-device-map.svg), and [Level 20 combination diagnostic](previews/round-16-adventure-mechanics/level-20-combined-diagnostic.svg). These are static SVGs, not browser or physical-device captures.

The candidate set did not produce a full before/after render for every target. Level 13 and 16 variants were stopped at metric screening; Level 17 did not retain its required portal-use interactions through the candidate gates; Level 20 had no device-layout candidate passing the complete gates. No invalid or incomplete candidate is presented as a playable comparison. The existing 20-level contact sheet therefore remains the final campaign view, and per-level fingerprints and metrics are in the final snapshot.

## Validation and release

Final validation:

* `npm ci` succeeded.
* `npm audit` reports one high-severity transitive `ws` advisory in the development tool dependency tree (fix available); it does not enter the static production artifact and was left unchanged as unrelated dependency maintenance.
* `npm test`: 216 passed in 30 files.
* `npm run typecheck`: passed.
* Production build with Level Select and Mechanics Lab enabled: passed; the artifact verifier confirmed 20 campaign levels, all three permanent mechanics, and QA-module exclusion.
* Build with Level Select enabled and Mechanics Lab disabled: passed; selector remained and the lab chunk was absent.
* Public-launch build with both temporary flags disabled: passed; selector and lab were absent while all permanent campaign mechanics remained.
* `git diff --check`: passed; Git emitted line-ending conversion notices for existing generated SVGs, which were not staged.
* Complete quality/solvability audit: 20/20 complete; 205,191 ms desktop run time.
* [round16a-final-quality.json](round16a-final-quality.json) verifies all twenty catalog fingerprints match the starting baseline because no candidate was accepted.
* Live production remains source SHA `4251bd3e6bc8fecd3907cbe49a4c515478348262`; the site, JavaScript, CSS, and deployment metadata all returned HTTP 200 during this check.

No gameplay, campaign, save, lab, or deployed production files were changed. The production workflow was not run because this pass produced no accepted puzzle revision; production remains at the verified baseline. The 215 tests cover the new diagnostics and existing catalog behavior, but do not substitute for the requested physical iPhone test of revised content. Because no new puzzle was accepted, this pass does not satisfy the puzzle-replacement or production-release criteria; it is a development tooling and evidence milestone only.

## Next step

The next authoring pass should begin with route composition rather than device relocation. A useful generator needs several independently designed winding route families, then a solver-aware selection step that rewards spatially distributed unlocks without turning them into a queue. The current tools make the problem measurable and reproducible, but physical iPhone review of revised campaign content remains outstanding and no candidate should be shipped until it wins that comparison.
