# Round 16 — Adventure Mode mechanics and 20-level campaign

## Release summary

Round 16 appends nine frozen, mechanic-enabled puzzles to the approved eleven-level campaign. The new levels use the existing approved movement engine for black-hole absorption, one reciprocal portal pair, and successful-removal countdown blockers. Gates and switches remain retired. Mechanics Lab stays separate from the campaign and can still be disabled independently.

| Level | Name | True grid | Arrows | Devices | Route units | Interleaved pairs | Dependency depth | Initial legal moves | Solvability method |
|---:|---|---:|---:|---|---:|---:|---:|---:|---|
| 12 | Into the Void | 7×7 | 10 | 1 black hole | 49.0 | 7 | 6 | 2 | Exact state audit: 68 states, 161 transitions |
| 13 | The Hungry Weave | 10×10 | 20 | 2 black holes | 86.0 | 12 | 7 | 7 | Monotonic mechanics certificate |
| 14 | Against the Count | 8×8 | 12 | Countdown 3 | 61.0 | 7 | 5 | 3 | Exact state audit: 103 states, 241 transitions |
| 15 | Locked Paths | 12×12 | 30 | Countdowns 5, 12 | 130.0 | 20 | 12 | 4 | Monotonic mechanics certificate |
| 16 | The Other Side | 8×8 | 12 | 1 reciprocal portal pair | 57.0 | 7 | 5 | 4 | Exact state audit: 286 states, 951 transitions |
| 17 | Crossroads | 12×12 | 30 | 1 reciprocal portal pair | 122.4 | 14 | 10 | 6 | Monotonic mechanics certificate |
| 18 | The Gathering | 14×14 | 40 | Countdowns 5, 20; 2 black holes | 161.0 | 26 | 11 | 9 | Monotonic mechanics certificate |
| 19 | Through the Void | 16×16 | 50 | 1 reciprocal portal pair; 1 black hole | 219.0 | 37 | 12 | 9 | Monotonic mechanics certificate |
| 20 | The Grand Escape | 20×20 | 70 | Countdowns 10, 25, 50; portal pair; black hole | 340.0 | 66 | 40 | 8 | Monotonic mechanics certificate |

The nine boards use 7×7 through 20×20 true visible grids. Every arrow vertex remains on the displayed integer lattice. The original Level 1–11 puzzle fingerprints remain unchanged. Level 17 includes one deliberate unit 45-degree segment to teach a southwest portal approach; the opening eleven levels remain orthogonal.

## Mechanics and progression

Campaign entries reference the same typed devices and simulator used by the approved Mechanics Lab. Black holes absorb only head-first route arrivals. Portals are reciprocal and preserve direction, and the certified levels use at most one pair. Countdown blockers disappear after the specified number of successful removals; portal passage without removal does not advance them. The campaign state is rebuilt from the frozen level on a fresh run or restart. Save schema v5 still stores completion and campaign identity only, so appending these levels retains prior completion credit and Mechanics Lab remains isolated.

Levels 12, 14, and 16 are concise introductions with exact state enumeration. Levels 13, 15, and 17–20 use a simulator-replayed monotonic certificate. Countdown thresholds were verified against the witness: each device blocks a route while active and ceases to be the reported blocker after its threshold, even where a later countdown is still staged on that same route.

## Solvability guarantees

The final catalog audit completed in 94.1 seconds locally. Exact enumeration covered 457 reachable states and 1,353 successful transitions across Levels 12, 14, and 16, with no deadlocks. The remaining six new levels each have a complete 12–70-arrow removal witness replayed through `simulateLabMove` and `transitionLab`, plus the monotonicity proof documented in [Mechanics Solvability](MECHANICS_SOLVABILITY.md). These six are not reported as exhaustive subset enumerations. The certificate applies only to fixed routes, static holes and one reciprocal portal pair, successful whole-arrow removal, and countdowns that only decrease. It does not apply to switches, gates, mutable routes, or mechanics that add obstacles.

The regression suite cross-checks the certificate against exact enumeration on small fixtures. It also checks all new level geometry and devices, portal entry coverage and direction, ordinary and portal-assisted absorption, countdown stages, progression, persistence, and the unchanged first eleven puzzle fingerprints. The initial campaign suite passed 203 tests across 28 files. The runtime and Level 20 geometry follow-ups pass **206 tests across 29 files**. TypeScript validation passed.

Runtime follow-up: the gameplay simulator now uses a conservative expanded-bounds broad phase before its unchanged exact collision checks. The full catalog audit fell from 94.1s to 20.5s locally. The 70-arrow Level 20 sampled move p95 fell from 428ms to 6.4ms in the same local Node environment. The 206-test follow-up suite and all three feature-flag builds passed. See [Round 16 runtime benchmarks](ROUND_16_RUNTIME_BENCHMARK.md) for methodology and limitations.

Level 20 received a focused content revision (`contentVersion: 2`) to add two short diagonal links on separate arrow routes, satisfying the combined challenge's cardinal-and-diagonal composition requirement. Its 70-arrow count, three countdown milestones, both portal endpoints in the witness, and portal-assisted black-hole absorption remain intact. The updated route totals 338.83 units, uses 408 distinct path intersections, retains 66 interleaved pairs, and has 98.82% adjacent-path coverage. The complete monotonic certificate and simulator witness replay pass; this is certificate validation, not state enumeration. Regression tests freeze the corrected fingerprint and the two diagonal segments.

## Artifact and interface checks

All three production-base build variants passed local verification:

1. Public-launch build: `/arrow-adventure/`, Level Select disabled, Mechanics Lab disabled. It includes the permanent 20-level campaign and mechanic simulation, and excludes the Level Select flow and lab catalog.
2. Current prelaunch build: `/arrow-adventure/`, Level Select and Mechanics Lab enabled. It includes the campaign, selector, and isolated lab.
3. Selector without lab: `/arrow-adventure/`, Level Select enabled, Mechanics Lab disabled. Permanent campaign mechanics remain present while the lab catalog is absent.

Each artifact passed the campaign-content check and production Pages path/manifest/QA-module exclusion check. Automated viewport fit and reset-view checks cover 320×568, 390×844, 430×932, and 1280×800. A local 390×844 browser preview displayed all of Level 20 within the fitted board area; the prelaunch selector exposed all 20 campaign levels. Browser interaction checks confirmed a campaign black-hole absorption, countdown decrement, and a successful portal-assisted removal in Level 16 with hearts unchanged. These are browser and static-render results, not physical-device measurements. A physical iPhone review of the new permanent campaign levels remains outstanding; the developer has not yet reviewed these nine levels on device.

## Previews and machine-readable reports

The renderer-generated assets use the frozen campaign definitions and application styling. They are static SVGs, not Safari screenshots.

- [Twenty-level campaign contact sheet](previews/round-16-adventure-mechanics/campaign-contact-sheet.svg)
- [New-level contact sheet](previews/round-16-adventure-mechanics/new-levels-contact-sheet.svg)
- [Individual full-board, 390×844, arrow-ID, and device maps](previews/round-16-adventure-mechanics/README.md)
- [Black-hole absorption frames](previews/round-16-adventure-mechanics/motion-black-hole-absorption.svg)
- [Countdown progression frames](previews/round-16-adventure-mechanics/motion-countdown-progression.svg)
- [Portal traversal frames](previews/round-16-adventure-mechanics/motion-portal-traversal.svg)
- [Level 20 combined diagnostic](previews/round-16-adventure-mechanics/level-20-combined-diagnostic.svg)
- [Full audit: states, witnesses, coverage, and fingerprints](round16-validation.json)
- [Deterministic authoring metrics and witnesses](round16-authoring-report.json)

## Source and release

Round 16 started from source and production revision `5e09b39e96e8a4e5d7d0861b268303b12c782481`. The campaign release was `09273079394cfeef9646e40d290625ba1fdd4c52`, followed by runtime optimization release `deecbaf731587827b00925de16183c51b3484bbf` (workflow [46995450287](https://github.com/mirpkered/arrow-adventure/actions/runs/46995450287)). The starting recovery checkpoint is `checkpoint/round-16-before-campaign-integration`. QA Pages remains paused and the temporary QA-to-production synchronizer remains disabled. The current production source and workflow run are published in [deployment.json](https://mirpkered.github.io/arrow-adventure/deployment.json).
