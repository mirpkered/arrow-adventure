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

Release details are recorded here after deployment: source commit, checkpoint, Actions run, and live source-SHA verification.

## Milestone B — Level 9, 16×16

Status: in progress. Do not consider the level part of Adventure Mode until its geometry, visual clearance, blocker-DAG solvability certificate, runtime replay, touch/viewport checks, progression/save tests and production build pass. Its final title, arrow count, frozen fingerprint, density/dependency measurements, benchmark and deployment source will be added here only after the candidate is complete.

QA remains paused. Round 13A production candidates are not pushed to a QA-triggered branch; the production-only workflow remains the sole active release path.
