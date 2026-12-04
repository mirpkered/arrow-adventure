# Round 17C Mechanic-Level Candidate Work

This isolated subtask authored candidate definitions for Levels 12–17. It did not edit the active campaign, lab catalogs, shared source, or documentation outside this candidate directory. No commit or deployment was made. Baseline SHA: `47ca43cb314271bc3b289bff36cb2c15dd698037`.

## Result

Six primary candidates were built from physically approved Round 16B independent-route reference compositions, with devices searched against those exact authored routes. Levels 14 and 16 also received bounded local route insertions. All six passed route geometry checks, complete applicable solvability proof, full witness replay through the mechanics simulator, and `validateCuratedLevels` when substituted into the twenty-level campaign.

The candidates are mathematically complete but are not automatic campaign upgrades. Their device-aware usable-cell occupancy is lower than the current campaign levels in all six cases. Several borrow an exact frozen Design Lab layout; the candidate itself changes its campaign identity/device configuration, but its geometry is not a wholly new route composition. The comparison is explicit in [comparison.json](comparison.json). The candidates should be visually reviewed before any promotion.

## Primary candidates

| Level | Candidate grid / arrows | Construction basis | Devices | Complete proof | Geometry fingerprint |
| --- | --- | --- | --- | --- | --- |
| 12 | 8×8 / 9 | Nested Tangle independent routes | Hole `(3,0)` | Exact reachable states; 49 states, 3 openings; witness absorbs `r12-08` | `e422773a89854b5c8c7dd4d8f21d10fde84869dfb7dac7afbeabebe6bda2a82b` |
| 13 | 10×10 / 15 | Interlocking Maze independent routes | Holes `(1,0)`, `(6,0)` | Exact reachable states; 174 states, 4 openings; witness absorbs `r13-08`, `r13-13` | `39b5fcbc6b3700073d506cc67f6705649e3f6319c53d07ef1520cf248208cac6` |
| 14 | 8×8 / 10 | Nested Tangle plus a locally inserted hook at the east edge | Countdown 4 at `(2,0)` | Exact reachable states; 28 states, 3 openings | `6e59f7979b26201a768cf4f031ea0fa14f05704269735662649b1ece9bc2bc6b` |
| 15 | 12×12 / 20 | Locked Tangle independent routes | Countdowns 4 at `(8,2)` and 9 at `(2,10)` | Complete monotonic-mechanics certificate; 7 openings | `e30defa8e870c6bf9b225617d3c79be447dfe2326d474b74ee6617bec113c39f` |
| 16 | 8×8 / 10 | Nested Tangle plus a locally inserted diagonal connector | Reciprocal portal pair `(8,7)` ↔ `(0,4)` | Exact reachable states; 37 states, 4 openings; 2 portal interactions | `5bbd8cb26cc92c5e72c40099f0f58de95bb90d374e9e51ebd055d0ecea73c2dd` |
| 17 | 12×12 / 20 | Branching Tangle independent routes | Reciprocal portal pair `(11,0)` ↔ `(4,12)` | Complete monotonic-mechanics certificate; 4 openings; 2 portal interactions | `073d5d44cd820811359b0809fa0ce3c3d2c65cd5097e70a6aaf15b33086a0138` |

All campaign IDs remain the current stable IDs; candidate content version is 2 for each. Full authored definitions, mechanic witnesses, device coordinates, complete proof records, and SHA-256 content fingerprints are in [candidates.json](candidates.json). The original Levels 12–17 were copied to [original-levels-12-17.json](original-levels-12-17.json).

The precise catalog and proof gate result is in [validation.json](validation.json): `PASS`. This full catalog validation also checked campaign footprint, composition contacts, device geometry, and existing progression metadata in addition to individual proof replay.

## Occupancy and route tradeoffs

Measurements use the same `analyzeSpaceFirstComposition` calculation for before and after, with device-reserved cells removed from usable coverage. The old-level and candidate fingerprints and detail fields are in [comparison.json](comparison.json).

| Level | Before → candidate usable cell coverage | Before → candidate largest empty region | Route units | Candidate count |
| --- | ---: | ---: | ---: | ---: |
| 12 | 0.7292 → 0.4286 | 5 → 13 | 49 → 41.870 | 10 → 9 |
| 13 | 0.6633 → 0.4082 | 12 → 20 | 86 → 58.527 | 20 → 15 |
| 14 | 0.6667 → 0.4762 | 7 → 12 | 61 → 45.870 | 12 → 10 |
| 15 | 0.6690 → 0.4437 | 8 → 49 | 130 → 88.497 | 30 → 20 |
| 16 | 0.6613 → 0.4839 | 7 → 12 | 57 → 44.698 | 12 → 10 |
| 17 | 0.6408 → 0.4014 | 9 → 36 | 122.414 → 88.497 | 30 → 20 |

The candidates retain the winding routes and gameplay mechanic interactions of the approved reference compositions, but Levels 12, 13, 15, and 17 have conspicuously larger measured empty regions than their current campaign versions. Those are material tradeoffs, not improvements. Level 14 adds a hook that satisfies the countdown's meaningful-obstruction gate; Level 16 inserts a short diagonal connector and uses separated endpoints with approaches through both portals. Automated proof establishes solvability, not that these are more enjoyable or sufficiently space-filling.

## Denser reference alternatives

To test a less sparse option, separate candidates copy the frozen, physically approved campaign route geometry from Levels 5–7 and add device placements. These are **comparison alternatives**, not unique compositions: they duplicate their source campaign geometry and should not be integrated as-is without addressing that repetition. They also retain lower usable occupancy than the existing campaign versions, although some have smaller largest empty gaps. Every alternative passed full campaign catalog validation and complete proof replay; details are in [denser-reference-alternatives.json](denser-reference-alternatives.json), [denser-reference-comparison.json](denser-reference-comparison.json), and [denser-reference-validation.json](denser-reference-validation.json).

## Construction and validation details

- Device placement was treated as part of construction. Candidate device points were selected on real authored exit rays, checked against stationary-path clearance, then validated using `engine.validateLab` and the full mechanics simulator.
- Levels with at most 16 arrows use exact reachable-state enumeration. Levels 15 and 17 use the complete monotonic-mechanics certificate. Every returned witness was replayed to an empty remaining-arrow state through `simulateLabMove` and `transitionLab`.
- The legacy large-route generator attempt for a 7×7 board was stopped after its bounded search remained slow. No whole-board generator search was used for these candidates. Local route proposals for Levels 14 and 16 were bounded and retained only after full proof.
- A separate large local-gap search on Levels 13, 15, and 17 was stopped when its bounded sample was taking too long; it wrote no changes. The completed candidates above remain unchanged and valid.
- No preview was generated or visually inspected in this isolated subtask. No physical-device review is claimed.
- These are prelaunch review candidates only. No candidate in this folder is production content or physically approved campaign geometry.

## Files

- `candidates.json`: primary campaign-ready definitions, proofs, fingerprints, quality metrics, and witnesses.
- `comparison.json`: consistent before/after spatial and route measurements.
- `validation.json`: full campaign catalog validation result.
- `original-levels-12-17.json`: preserved original definitions.
- `denser-reference-alternatives.json`: denser approved-route comparison candidates.
- `denser-reference-comparison.json`: their measurements against the current levels.
- `denser-reference-validation.json`: their full validation result.
- `baseline.json`: baseline geometry and proof audit.
