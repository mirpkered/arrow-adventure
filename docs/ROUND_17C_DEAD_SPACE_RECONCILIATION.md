# Round 17C — Dead-Space Reconciliation and Campaign Review

## Outcome

Round 17C makes modest, local geometry refinements to campaign Levels 8–10 and redistributes Level 17's portal endpoints without changing arrow geometry. All selected changes pass complete geometry/solvability checks and full witness replay. The existing twenty-level campaign, save schema v5, ten Mechanics Lab definitions, six approved Design Lab definitions, gameplay, and player completion credit remain intact. These candidates are deployed for incremental prelaunch review, not physically approved.

No permanent level was added. Levels 5–7 remain byte-for-byte the approved references. A meaningful review was completed for every remaining level. Where bounded alternatives were weaker or could not be proven, the existing frozen puzzle was retained and the evidence recorded.

## Extended execution and candidate disposition

The work was split into isolated parallel studies for Levels 1–4/11, mechanic levels 12–17, and combined-mechanic levels 18–20. The main integration retained one authoritative active catalog; the studies wrote separate candidate artifacts. Unique active puzzle definitions changed in this release are four (Levels 8, 9, 10, and the Level 17 portal placement); repeated parameter variations were not counted as unique designs.

The introductory study validated and rendered a simpler Level 1 alternative, but its cell coverage and shared-board relationships were weaker. The Level 11 independent multi-region route schedule failed twice within bounded runs of 9.8 and 17 seconds; the current dense board remains the mathematically complete fallback. Mechanic-level candidate studies generated complete proofs for alternative definitions, but those borrowed approved Design Lab routes and had much larger empty regions than the current campaign versions. Distributed device relocation on Levels 18–20 repeatedly failed full mechanic certificates (Level 20: 30 complete attempts deadlocked, typically with 38 arrows left). No incomplete candidate was added to gameplay.

## Baseline and method

The release baseline is `47ca43cb314271bc3b289bff36cb2c15dd698037`, which matched the production source at task start. `docs/archive/round-17c-baseline/adventure-catalog.json` preserves the full starting catalog; `docs/archive/round-17c-before-dead-space/` preserves the pre-refinement definitions. Starting and final campaign quality records use the same eight-sample cell-coverage, full-board, four-neighbor empty-component definitions.

The authoring principle remains space-first and direction-neutral. Straight, hooked, winding, diagonal, and mixed paths are candidate shapes, not quotas. The final pass focuses on gaps adjacent to route families and bends. Local graph screening reduced the cost of candidate evaluation, but every selected board was revalidated with the authoritative full-catalog geometry checks and its complete exact-state, static blocker-DAG, or monotonic-mechanics proof. Full removal witnesses were replayed through the gameplay simulator.

## Levels 8–10

| Level | Grid | Arrows | Route units | Segments | Occupied intersections | Cell coverage | Largest empty component | Straight arrows | H/V/D segments | Version | Decision |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---|
| 8 before | 14×14 | 32 | 156.439 | 132 | 164 | 56.12% | 10 | 5 | 38/35/59 | v4 | Round 17B candidate, reviewed Similar / slightly sparse |
| 8 final | 14×14 | 34 | 163.267 | 138 | 172 | 59.18% | 7 | 6 | 39/38/61 | v5 | Local hook + 2 compact arrows; review pending |
| 9 before | 16×16 | 39 | 192.238 | 162 | 201 | 55.08% | 15 | 4 | 50/39/73 | v4 | Round 17B candidate, reviewed Similar / slightly sparse |
| 9 final | 16×16 | 41 | 200.894 | 169 | 210 | 57.81% | 14 | 6 | 50/42/77 | v5 | Local hook + 2 compact arrows; review pending |
| 10 before | 18×18 | 39 | 252.936 | 214 | 253 | 54.63% | 24 | 1 | 66/54/94 | v3 | Round 17B candidate, reviewed Similar / slightly sparse |
| 10 final | 18×18 | 41 | 261.593 | 221 | 262 | 56.79% | 20 | 3 | 67/56/98 | v4 | Local hook + 2 compact arrows; review pending |

Relative to the prior Round 17B content, route length changed by +4.37%, +4.50%, and +3.42%; this is reported separately from occupied intersections and cell coverage. Coverage rose 3.06, 2.73, and 2.16 percentage points. Largest empty components fell by 3, 1, and 4 intersections. The modest change in Level 9's largest component shows that aggregate coverage does not guarantee every perceived gap was removed. The diagnostic considers full-grid cell occupancy and reports dynamic exit rays separately; it does not silently classify all travel corridors as permanently reserved.

For each level, 31/32, 38/39, and 38/39 original arrow paths are unchanged; one existing path received a two-vertex hook extension and two arrows were added. Removed arrows: zero. Reoriented arrows: zero. Final geometry fingerprints: L8 `ede02d056c4a03569d6de3bb453ef11805d6acfc9b86f2d37856173eb4ab5c7d`, L9 `0e290edee0c2800c27bcc333023fa79fadd1190721b17358f1b5655d38e46017`, L10 `ba8800501a3d441642813d3fc46fdaafea2a77973689a57594ff99455ee42013`. The complete catalog-content fingerprints and full arrow diffs are in the machine-readable candidate report.

The selected local additions passed complete static blocker-DAG proofs: 34, 41, and 41 removals, each replayed. Sampled legal-order diagnostics show final opening options of 5, 8, and 8. The sampled metrics are not exhaustive measures of human difficulty or enjoyment. No devices are present in these three levels. The remaining large empty regions, particularly Level 9's 14-cell component and Level 10's 20-cell component, remain for human judgment rather than being filled blindly.

## Portal placement on Level 17

Level 17 remains 12×12 with 30 arrows. Portal P stays at (2,6); Q moved from (6,5) to (10,12), increasing endpoint distance from 4.123 to 10. The arrow paths are exactly unchanged and the mechanic set remains one reciprocal pair. The complete monotonic-mechanics proof and 30-step witness replay pass; the witness uses both endpoints. The static preview was generated but not directly inspected in the browser, so endpoint readability is not claimed as reviewed.

## Campaign review, Levels 1–20

| Level | Stable ID | Title | Grid | Arrows | Version | Mechanics | Complete proof | Round 17C status |
|---:|---|---|---:|---:|---:|---|---|---|
| 1 | `first-flight-001` | First Steps | 5×5 | 5 | v2 | — | Exact-state enumeration | Reviewed; retained |
| 2 | `first-flight-002` | Close Quarters | 6×6 | 8 | v2 | — | Exact-state enumeration | Reviewed; retained |
| 3 | `first-flight-003` | Winding Paths | 7×7 | 10 | v3 | — | Exact-state enumeration | Reviewed; retained |
| 4 | `first-flight-004` | The Weave | 7×8 | 12 | v2 | — | Exact-state enumeration | Reviewed; retained |
| 5 | `first-flight-005` | First Challenge | 8×8 | 14 | v3 | — | Exact-state enumeration | Physically approved; frozen |
| 6 | `first-flight-006` | Larger Weave | 10×10 | 19 | v3 | — | Exact-state enumeration | Physically approved; frozen |
| 7 | `first-flight-007` | The Deep Weave | 12×12 | 23 | v4 | — | Static blocker-DAG | Physically approved; frozen |
| 8 | `first-flight-008` | Grand Weave | 14×14 | 34 | v5 | — | Static blocker-DAG | Locally refined; physical review pending |
| 9 | `first-flight-009` | The Vast Weave | 16×16 | 41 | v5 | — | Static blocker-DAG | Locally refined; physical review pending |
| 10 | `first-flight-010` | The Great Tangle | 18×18 | 41 | v4 | — | Static blocker-DAG | Locally refined; physical review pending |
| 11 | `first-flight-011` | The Labyrinth | 20×20 | 75 | v1 | — | Static blocker-DAG | Reviewed; retained, reconstruction unresolved |
| 12 | `first-flight-012` | Into the Void | 7×7 | 10 | v1 | Black hole | Exact-state enumeration | Reviewed; retained |
| 13 | `first-flight-013` | The Hungry Weave | 10×10 | 20 | v1 | Black holes | Monotonic-mechanics certificate | Reviewed; retained |
| 14 | `first-flight-014` | Against the Count | 8×8 | 12 | v1 | Countdown | Exact-state enumeration | Reviewed; retained |
| 15 | `first-flight-015` | Locked Paths | 12×12 | 30 | v1 | Countdown blockers | Monotonic-mechanics certificate | Reviewed; retained |
| 16 | `first-flight-016` | The Other Side | 8×8 | 12 | v1 | Portal pair | Exact-state enumeration | Reviewed; retained |
| 17 | `first-flight-017` | Crossroads | 12×12 | 30 | v2 | Portal pair | Monotonic-mechanics certificate | Portal placement refined; physical review pending |
| 18 | `first-flight-018` | The Gathering | 14×14 | 40 | v1 | Countdown, black holes | Monotonic-mechanics certificate | Reviewed; retained |
| 19 | `first-flight-019` | Through the Void | 16×16 | 50 | v1 | Portal pair, black hole | Monotonic-mechanics certificate | Reviewed; retained |
| 20 | `first-flight-020` | The Grand Escape | 20×20 | 70 | v2 | Countdown, portal pair, black hole | Monotonic-mechanics certificate | Reviewed; retained |

Every final definition's exact fingerprint, content version, grid, mechanic list, proof result, and status are recorded in [`round17c-campaign-status.json`](round17c-campaign-status.json). The table lists the active catalog; where unchanged, the pre-existing definition was retained rather than newly authored.

Levels 1–4 pass exact-state audits and already have compact geometry. A simpler Level 1 study was rendered and validated but reduced coverage and shared-board interaction, so it was rejected; see `docs/round17c-candidates/intro/level-review.json`. Level 11 occupies all 441 intersections, has 82% cell coverage and a largest empty component of 4. Two bounded independent-route construction attempts (36-route and 32-route) failed to pack completely. Its complete DAG proof passes, but its 48-layer depth / sampled 21-move forced run and Hamiltonian-slice origin remain quality concerns; this level is not represented as reconstructed. See `docs/round17c-candidates/level-11/`.

For Levels 12–16, isolated alternatives were certified but were materially sparser/weaker or reused physically approved Design Lab route geometry; their mechanic/device candidates did not improve the active definition enough to promote. Levels 18–20 device redistribution attempts failed complete proofs and smaller reference-derived alternatives were far sparser than the active puzzles. Detailed records are in `docs/round17c-candidates/mechanics/` and `docs/round17c-candidates/current-device-audit/`. Thus the campaign has not been comprehensively reconstructed, even though every remaining level received documented review. Retention means the existing complete puzzle remained stronger than the candidate evidence or no safe replacement was proven; it does not claim every retained layout meets the new authoring ideal.

### Removal-order diagnostics

The following are deterministic samples of seven legal-play policies, not exhaustive play-state enumeration and not a human difficulty model:

| Level | Blocker links before→after | DAG depth | Initial legal choices | Sampled order disagreement | Mean available choices | Forced-move rate | Longest sampled forced run |
|---|---:|---:|---:|---:|---:|---:|---:|
| 8 | 85→90 | 8→9 | 6→5 | .1970→.2037 | 3.66→3.77 | .14→.14 | 5→5 |
| 9 | 80→92 | 6→6 | 7→8 | .3419→.3243 | 5.09→5.03 | .08→.07 | 3→2 |
| 10 | 131→144 | 14→15 | 8→8 | .1549→.1503 | 3.95→3.98 | .13→.12 | 3→3 |

The added arrows produce somewhat more dependency links; sampled order divergence is flat or slightly lower on Levels 9–10. The lower sampled forced-move rate on 9–10 is encouraging but modest. These tradeoffs do not indicate physical enjoyment.

## Authoring and performance

Reusable offline components are documented in [Dead-Space Reconciliation](DEAD_SPACE_RECONCILIATION.md). They report full-grid occupancy, cell and intersection measures, connected empty components, bends and neighboring route families, stationary device cells, and dynamic exit rays. Bounded local extension and incremental blocker-graph screening are reproducible. Cached/incremental results are candidate screens only; final geometry, complete proof, and full simulator replay remain mandatory.

The earlier Level 10 bounded route-add search took about 15.4 minutes. Round 17C's local proposal screens took tens of seconds to about 75 seconds for the selected-board workloads, but these runs are not identical workloads and should not be presented as a controlled speedup. Final full catalog validation took about 18.5 seconds on desktop Node; the full campaign policy and proof audit took about 257.6 seconds. Authoring measurements are in [`round17c-authoring-performance.json`](round17c-authoring-performance.json). Full campaign policy samples and runtime microbenchmarks are captured in [`round17c-campaign-quality.json`](round17c-campaign-quality.json) and [`round17c-runtime-performance.json`](round17c-runtime-performance.json). A supplementary simulator benchmark replays the frozen mechanic witnesses and samples portal traversal, absorption, countdown collision and transition categories in [`round17c-mechanics-performance.json`](round17c-mechanics-performance.json); these are heterogeneous single-machine samples rather than controlled before/after comparisons. All timing records are desktop Node measurements, not iPhone performance.

## Validation, compatibility, and production

The frozen catalog retains twenty contiguous campaign IDs and save schema v5. Existing completion credit is unchanged. The ten Mechanics Lab and six original Design Lab definitions are unchanged. The approved countdown collision behavior and movement implementation are untouched. No QA integration or QA-to-production synchronization is enabled. The separate action-maintenance release is live at `cc8dee268711c1258e19a49f2992aedee643330c` (workflow [47270624034](https://github.com/mirpkered/arrow-adventure/actions/runs/47270624034)); the geometry release is deployed independently after that step.

Release validation includes 260 tests across 35 files, TypeScript typecheck, all five supported feature-flag configurations, public artifact verification, geometry and complete solvability for the changed definitions, and the campaign-wide proof audit (20/20 complete proofs: 9 exact-state, 5 static blocker-DAG, 6 monotonic-mechanics). `npm audit` reports zero advisories. The Node 20 workflow warning was addressed in a separate maintenance commit; see [action maintenance](ROUND_17C_ACTION_MAINTENANCE.md).

## Evidence and physical review

Static renderer assets are indexed in [`previews/round-17c-dead-space-reconciliation/preview-index.json`](previews/round-17c-dead-space-reconciliation/preview-index.json). Contact sheets, full-board and 390×844 renders, arrow IDs, and cell-gap maps are linked there. The Level 8–10 renderer PNG comparisons were directly inspected with the local image viewer; the final Level 9 hook extension was inspected as a renderer capture, but no browser gameplay session was available. Level 17's new device placement render was generated but not directly inspected. No new geometry received physical iPhone testing.

## Incremental developer review

Please review only the changed playable content:

1. Levels 8–10: are the previously conspicuous gaps sufficiently reconciled without disrupting the winding composition? Look at whole-board space use, not raw path length alone.
2. Level 17: do the separated portal endpoints read clearly, and does the portal connect the board meaningfully?

Levels 5–7 and previously approved collision, portal, hole, movement, zoom, and progression behavior are unchanged and do not need repeat testing.
