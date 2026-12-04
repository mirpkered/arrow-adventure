# Round 17C isolated combined-mechanic candidates

These are **offline fallback experiments**, not promoted campaign content. They were created in an isolated directory; no active campaign catalog, shared gameplay code, lab definition, or documentation was modified.

## Construction and limitations

To keep this pass bounded and use route compositions already preferred by the developer, the prototypes start from frozen Round 16B design references:

| Campaign candidate | Frozen route source | Candidate size | Devices added or adjusted |
|---|---|---:|---|
| 18 — The Gathering | Locked Tangle | 12×12, 21 arrows after refinement | Two countdowns at 8,2 (4) and 2,10 (9); black hole at 1,8 |
| 19 — Through the Void | Portal Tangle | 14×14, 20 arrows after refinement | Original reciprocal portal pair; black hole at 1,6 |
| 20 — The Grand Escape | The Ultimate Knot | 16×16, 23 arrows after refinement | Original portal pair and hole; countdowns relocated to 4,1 (5) and 15,9 (15) |

Routes were copied from those approved reference geometries with campaign IDs and level numbers applied. The three compositions are therefore mechanically useful, style-consistent prototypes, but they are not original large campaign layouts. They are **smaller than the campaign targets** (14×14, 16×16, and 20×20 respectively) and should not be recommended for campaign promotion without further design work. This status is especially clear for Level 20: its space-first cell coverage is 41.04%, compared with the current 20×20 campaign definition's 77.41%. The level 18 and 19 candidates likewise have lower coverage than their current 14×14/16×16 definitions. The compact references are preserved because they offer validated fallback examples for their mechanic combinations.

## Bounded local refinement

Each reference received one deterministic bounded addition pass using the existing offline space-first route proposer, `scoreSpaceFirstContribution`, and incremental static blocker-DAG screen. The search evaluated up to 500 deterministic proposals, geometrically screened candidates, ranked the strongest compositions, tried at most 22 routes in two orientations with the full mechanics validator/certificate, then required the campaign catalog's full validation gate. It accepted one route per level:

| Level | Added route | Shape family | Before → after cell coverage | Occupied intersections | Largest empty component |
|---|---|---|---:|---:|---:|
| 18 | `c18-extra-01`, boundary straight hook-up | Straight | 44.68% → 48.23% | 94 → 100 | 48 → 43 cells |
| 19 | `c19-extra-01`, lower-boundary corridor | Straight | 44.04% → 47.15% | 118 → 126 | 34 → 34 cells; next region 24 → 20 |
| 20 | `c20-extra-01`, local mixed winding route | Winding | 38.65% → 41.04% | 132 → 139 | 85 → 62 cells |

These are measurable local gains, but the remaining large open components and scale mismatch mean they do not resolve the campaign composition problem. The Level 18 and 19 routes occupy useful boundary space and add dependencies; Level 20's route reduces its largest gap by 23 cells. Full-board and phone previews are provided for review. The preview script records that these renders were not directly inspected in a browser or on a device.

Compared with the active campaign versions, these references are substantially smaller and less occupied. This is why they remain preserved fallback experiments rather than proposed replacements:

| Level | Active campaign baseline: grid/arrows/route/intersections/coverage/largest gap | Refined isolated candidate: grid/arrows/route/intersections/coverage/largest gap |
|---|---|---|
| 18 | 14×14 / 40 / 161.000 / 201 / 66.15% / 9 cells | 12×12 / 21 / 93.497 / 100 / 48.23% / 43 cells |
| 19 | 16×16 / 50 / 219.000 / 269 / 63.64% / 14 cells | 14×14 / 20 / 125.468 / 126 / 47.15% / 34 cells |
| 20 | 20×20 / 70 / 338.828 / 408 / 77.41% / 18 cells | 16×16 / 23 / 139.196 / 139 / 41.04% / 62 cells |

The isolated layouts use more balanced independent routes and more intentional mechanic relationships than the old campaign arrangements, but their footprint coverage and scale are weaker. I do **not recommend promoting these candidates** to Adventure Mode. Their value is as validated fallback mechanic demonstrations and as a starting point for stronger campaign-size compositions.

## Complete validation and mechanic evidence

All three frozen candidates pass `validateLab`, the complete monotonic-mechanics certificate, full witness replay through `simulateLabMove` and `transitionLab`, and `validateCuratedLevels` when substituted for their active level in an in-memory catalog copy. No active catalog file was changed.

| Level | Fingerprint (SHA-256 of candidate identity, puzzle, devices) | Initial legal choices | Replayed moves | Witness outcomes | Specific mechanic evidence |
|---|---|---:|---:|---|---|
| 18 | `dd452646a5c36e4709abb9f80b879c172d0c000117519898259c82881e4c62fa` | 8 | 21/21 | 18 exits, 3 absorptions | Countdown 4 blocks `c18-02` at start and unlocks it at removal 4; countdown 9 blocks `c18-05` at start and unlocks it at removal 9. |
| 19 | `cf1620b95c34e92ba71e1d258a0a17ca589da71dd4c3a9172de0e9330424a226` | 6 | 20/20 | 18 exits, 2 absorptions | Three successful portal users in the witness; both endpoints and multiple directions are used. `c19-03` travels through Q and is absorbed at removal 9. |
| 20 | `633acd592d141f71369dcab039ea01d908256b04695e0551bd47fb81099445f0` | 7 | 23/23 | 22 exits, 1 absorption | Countdown 5 blocks `c20-01` at start and unlocks it at removal 5. Countdown 15 blocks `c20-04` and `c20-15` at removal 14 and unlocks them at removal 15. `c20-09` travels through Q and is absorbed at removal 21. |

The monotonic proof is the complete static guarantee for the approved removal-only mechanics. It replays the full witness against the actual simulator and establishes completion from any reachable state under its documented monotonicity assumptions; it is not an exhaustive enumeration of every state. The detailed assumptions, certificate, frozen routes, and per-step replay are included with each candidate JSON.

## Candidate files and previews

- [Level 18 candidate JSON](./level-18.json)
- [Level 19 candidate JSON](./level-19.json)
- [Level 20 candidate JSON](./level-20.json)
- [Combined metric and proof summary](./combined-summary.json)
- [Verified candidate report with complete witness replay](./verified-candidate-report.json)
- [Bounded local refinement results](./refinement-results.json)
- [Static renderer contact sheet and per-board previews](./previews/README.md)

Reproducible authoring commands:

```powershell
node docs/round17c-candidates/combined/build-candidates.mjs
node docs/round17c-candidates/combined/relocate-ultimate-countdowns.mjs
node docs/round17c-candidates/combined/bounded-space-refinement.mjs
node docs/round17c-candidates/combined/verify-candidates.mjs
node docs/round17c-candidates/combined/render-previews.mjs
```

No production tests, TypeScript builds, commits, or deployments were run for this isolated subtask. The parent integration remains responsible for full release validation.
