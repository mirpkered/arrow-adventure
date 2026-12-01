# Round 13A — Visual Clearance and 16×16 Expansion

This report tracks the Level 7 movement-clarity repair and the Level 9 expansion. It separates completed releases from in-progress work. Previews are static SVG renders of frozen game coordinates unless explicitly identified otherwise.

## Milestone A — Level 7 visual-clearance correction

### Baseline and diagnosis

- Production baseline: `718880c8c3c2bf981300c907d4045dd46f42efd9`.
- Development branch: `round-13a/visual-clearance-and-16x16`.
- Recovery checkpoint before changes: `checkpoint/round-13a-before-changes` at the production baseline.
- Production workflow remains independent of QA; temporary synchronization remains disabled and the QA Pages environment remains paused.
- Existing Level 7: `first-flight-007`, 12×12 visible cells, 30 arrows, 139 route units.

The production routes for g23 and g29 matched the reported coordinates. Each ended with a south-facing head pointing back toward its original tail, one grid step away. Frame sampling with the actual flexible-body movement and rendered arrowhead/tail footprints found a minimum surface clearance of 0.2873 board cells at 0.30 cells of travel. Neither route had an actual self-body collision, failed exit, or illegal stationary centerline intersection. The failure was visual: the moving head's footprint approached its own tail marker closely enough to look like it was passing over itself on a phone. This is the same defect class previously documented for Round 11A c05.

### Corrections

- **g23:** reversed on its existing corridor; the head exits east and moves away from its original tail.
- **g24:** reversed on the same corridor to preserve an acyclic blocker graph after the g23 direction change.
- **g29:** locally rerouted over the same seven corridor edges and original vertex set, with its head now exiting east. This avoids changing its route length or local board footprint.

The level remains a 12×12 true-grid puzzle with 30 arrows and 139 route units. Level 7's content version increments from 1 to 2. Save migration preserves completed-level credit, selected level and preferences; an in-progress v1 Level 7 board restarts with three hearts and the v2 arrow set.

### Permanent geometry diagnostic

`auditArrowVisualClearance` samples the same distance-based flexible-body route used by gameplay at 0.05-cell intervals. It checks head/body self-collision, head-to-own-tail surface spacing, movement completion and whether the head initially points directly toward the original tail. `validateArrow` rejects either actual self-collision or a head/tail surface gap below 0.5 cells. This uses the rendered head triangle, its outline and the tail marker/outline dimensions; it does not change inter-arrow collision, movement or hit-selection rules. The threshold catches the old c05/g23/g29 arrangements while accepting the corrected paths and other tight turns.

### Eight-level visual audit and Level 7 validation

| Level | Arrows audited | Minimum moving head/tail gap | Blocker links | Depth | Initial legal moves |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 5 | 1.2299 | 4 | 4 | 2 |
| 2 | 8 | 0.6854 | 9 | 5 | 3 |
| 3 | 10 | 0.6812 | 12 | 5 | 4 |
| 4 | 12 | 0.9690 | 16 | 8 | 4 |
| 5 | 15 | 0.6854 | 28 | 9 | 3 |
| 6 | 20 | 0.6812 | 31 | 5 | 5 |
| 7 | 30 | 0.6812 | 62 | 7 | 4 |
| 8 | 40 | 0.6854 | 95 | 11 | 9 |

The full audit sampled 140 arrows. It found zero head/tail visual risks below the threshold and zero arrows that initially point toward their original tail after the targeted corrections. The active catalog's geometry validation checks the complete body sweep and rejects any self-collision or invalid exit. Levels 1–6 remain under the exact 20-arrow audit cap; Levels 7–8 use the complete static blocker-DAG certificate. The corrected Level 7 has an acyclic 62-edge graph, no deadlocks, and a 30-arrow removal order replayed through `simulateMove`.

The correction preview labels the static route, the sampled moving frame, and measured clearance:

- [Matched-scale Level 7 before/after](previews/round-13a-visual-clearance/level-7-before-after.svg)
- [Reported arrows g23, g24 and g29 at a movement frame](previews/round-13a-visual-clearance/level-7-reported-arrows.svg)
- [Corrected Level 7 390×844 portrait renderer preview](previews/round-13a-visual-clearance/level-7-iphone-390x844.svg)
- [Preview notes](previews/round-13a-visual-clearance/README.md)

The portrait and board images are static renders, not Safari or physical-device captures. The original concern was physically observed on iPhone. Automated checks do not replace a follow-up iPhone review of the correction.

### Validation and production release

The first full regression run exposed an outdated Round 11A test expectation: it expected the historical c05 route to pass validation. The test now asserts that the old route is collision-free but visually below the new floor and is rejected; the corrected production c05 route remains valid.

Validation for this correction milestone: 139/139 tests across 20 files passed; TypeScript passed; the production build completed for `/arrow-adventure/`; `verify-production-build.mjs` confirmed the base path, manifest and QA-module exclusion; the all-eight-level 140-arrow motion-clearance audit had no findings; `git diff --check` passed. These are desktop Node/static-render validations. The original issue was physically reported on iPhone; follow-up iPhone review of the correction remains outstanding.

The correction was released as `d9847d4ecb41aa14e92c8a1717185ae28b0486cb` from the isolated Round 13A branch and fast-forwarded to `main`. The production deployment completed in [Actions run 46731444015](https://github.com/mirpkered/arrow-adventure/actions/runs/46731444015). Independent verification read the same source SHA from the live deployment, returned HTTP 200, and found nine required assets. The pre-release recovery tag is `checkpoint/round-13a-before-level7-production`; the post-correction checkpoint is `checkpoint/round-13a-after-level7-clearance`.

## Milestone B — Level 9, 16×16

Status: implemented, validated, and deployed to production. Physical iPhone review of Level 9 and the corrected Level 7 arrows remains outstanding.

### Frozen level

- **Level 9 — The Vast Weave**, stable ID `first-flight-009`, content version 1, fingerprint `bf16ccdb72ccea84ae79f74cf1b29c6a9c69cc9fa92364c23623779148c4452e`. The accepted routes are kept as frozen JSON; no generator seed is claimed as a route-for-route reconstruction method.
- The board is a true 16×16 rectangular grid: 16 visible cells per axis and 17×17 integer intersections. All 50 routes are orthogonal and use no half-step or diagonal coordinates.
- The candidate is frozen JSON. The deterministic grid-forest and route-orientation helpers are offline authoring tools only; the runtime does not generate routes.
- Level 8 remains unchanged. Level 8 now advances to Level 9; Level 9 is the end of the current catalog. Adding the new level keeps catalog version and save schema v4, so completed levels, settings and compatible active boards are retained. No save reset is needed.

### Composition and dependencies

| Measure | Level 9 result |
| --- | ---: |
| Arrows / total route units | 50 / 239 |
| Route lengths | 1 unit: 4; 2–3: 11; 4–6: 21; 7: 14 |
| Exit headings | east 13; west 12; north 7; south 18 |
| Distinct occupied intersections | 289 / 289 |
| Adjacent-grid path coverage | 99.16% |
| Neighbor spacing | min / p10 / median / p90: 1 grid unit |
| Sampled large-gap ratio | 0% |
| Interleaved pairs / close segment contacts | 42 / 838 |
| Blocker links / dependency depth | 104 / 16 |
| Initial legal moves | 13: `h01`, `h03`, `h06`, `h07`, `h12`, `h15`, `h22`, `h28`, `h30`, `h45`, `h46`, `h47`, `h48` |

The 50 arrows vary from one to seven route units; four are one-unit exits, while 46 have at least two units. The lattice is fully occupied by distinct route vertices and the design has no sampled large-gap area. These measurements establish packing, not aesthetic approval. The static preview is a compact field of short and medium orthogonal routes; physical iPhone review should decide whether the route silhouettes feel sufficiently distinct and readable at fitted scale.

### Proof and runtime checks

The 20-arrow exact subset-audit limit remains unchanged. Level 9 is **not** represented as an exhaustive reachable-state enumeration. Its complete static blocker-DAG certificate has 104 directed blocking links, no cycles, 13 initial sinks/legal moves, and a 50-arrow removal witness. Each witness move passed `simulateMove` against the current remaining arrows. Under the current static-obstacle, whole-arrow-removal rules, the acyclic graph proves that every reachable nonterminal state retains a route to completion. The separate exact-audit call correctly rejects this 50-arrow puzzle as over its bound.

The catalog test validates all arrows, exact integer-grid routing, footprint, content fingerprint, touch selection and board fitting. Level 9 fit/zoom/pan-reset and hit selection were exercised by unit tests at 320×568, 390×844, 430×932, and 1280×800. These are simulated viewport and board-camera tests, not browser screenshots or physical iPhone checks.

On the Windows Node authoring benchmark, Level 9 blocker graph construction took 4.86 s, graph certificate 2.05 s, solver witness generation 0.27 ms, and 100 full-board simulator calls 554.78 ms (about 5.55 ms per call). The whole nine-level validation benchmark took 21.80 s. Sampled process RSS rose from about 96 MB to 157 MB; this is not a peak or browser-memory guarantee. Level 8 comparison: graph construction 3.04 s, certificate 1.28 s, solver 0.29 ms, and 100 full-board simulator calls 621.86 ms. Graph construction is an offline release check, not per-frame or per-tap gameplay work.

### Previews

- [Nine-level contact sheet](previews/round-13-large-grid/contact-sheet.svg)
- [Level 9 full board](previews/round-13-large-grid/level-9-full.svg)
- [Level 9 fitted 390×844 portrait render](previews/round-13-large-grid/level-9-iphone-390x844.svg)
- [Arrow-ID diagnostic](previews/round-13-large-grid/level-9-arrow-ids.svg)
- [Grid and route coverage](previews/round-13-large-grid/level-9-grid-coverage.svg)
- [Level 8 versus Level 9 density](previews/round-13-large-grid/level-9-density-summary.svg)
- [Route-length and blocking summary](previews/round-13-large-grid/level-9-route-and-blocking.svg)

All are static SVGs rendered from the frozen game geometry and styling, not Safari captures. A rendered candidate preview was visually inspected during authoring. Physical iPhone review of the corrected Level 7 arrows and new Level 9 remains outstanding.

### Validation status

After `npm ci`, the complete automated suite passed **145 tests across 21 files**. The scalability comparison is split into exact-vs-graph checks at or below the 20-arrow cap and graph proof/replay checks above it; all three larger current levels pass. TypeScript passed; the production build completed with base `/arrow-adventure/`; the production artifact verifier confirmed the manifest, two application assets and exclusion of QA modules. The all-level visual-clearance audit covered 190 arrows across nine levels and found zero risks and zero heads initially pointing toward their own tails. Geometry, graph certificate and simulator replay passed. Production dependencies have zero reported `npm audit --omit=dev` vulnerabilities. The full development dependency audit reports one high-severity transitive `ws` advisory in the development toolchain; it is not present in production dependencies. `git diff --check` passed (Git emitted only line-ending normalization warnings for JSON/Markdown/TypeScript files).

The release checkpoint `checkpoint/round-13a-before-level9-production` is pushed at the prior production SHA `d9847d4ecb41aa14e92c8a1717185ae28b0486cb`. Level 9 was released at source `0961fc21c386062d6b9c5bdbd456208de1d7632e` in [production workflow run 46744114488](https://github.com/mirpkered/arrow-adventure/actions/runs/46744114488). GitHub Actions passed its tests, TypeScript, build, artifact isolation, deploy, and live verification. Independent verification confirmed the live `deployment.json` source commit and workflow URL, page HTTP 200, nine required assets, and JavaScript containing the Level 9 stable ID, title, and final arrow ID. The final report-only production sync may advance the source SHA without changing gameplay.

QA remains paused. Round 13A production candidates are not pushed to a QA-triggered branch; the production-only workflow remains the sole active release path.

### Release-gate follow-up

The documentation-only sync at `2c098789b704c3cd06bebe694e6657ef295e5686` exposed test-runner contention: a catalog-validation test exceeded Vitest's 30-second per-test timeout while the suite was running with the default 21 workers. Production deployment was correctly blocked; the live game remained on `0961fc21c386062d6b9c5bdbd456208de1d7632e`. The test assertions were unchanged. Vitest is now limited to four workers with a 60-second test timeout. The full suite then passed locally: 145/145 tests across 21 files in 69.33 seconds. TypeScript, the `/arrow-adventure/` production build, artifact isolation, and whitespace checks also passed. This runner adjustment keeps the expensive offline catalog proofs from timing out under parallel CPU contention; it does not weaken puzzle validation. A fresh production workflow run is required to confirm the same gate in GitHub Actions.
