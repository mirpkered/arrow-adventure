# Round 16B — Independent Route Design Lab

## Outcome

Round 16B adds six frozen, playable experiments to a temporary **Design Lab**, separate from both Adventure Mode and the existing Mechanics Lab. The experiments use individually constructed arrow routes and deterministic local refinement rather than slicing one board-filling path into arrows. They are available for prelaunch physical design review; none is approved permanent campaign content.

The active twenty-level campaign, its frozen geometry, all ten Mechanics Lab experiments, schema v5, existing completion credit, and campaign save behavior are unchanged. Round 16B was promoted to `main` at `8b98863fc210cfb47085f15397ef062a390f7811` and deployed by [production workflow 47148252274](https://github.com/mirpkered/arrow-adventure/actions/runs/47148252274). The live deployment metadata reports that source revision; the page, JavaScript, stylesheet, manifest, and icons returned HTTP 200 during verification. QA remains paused.

## Experiments

| # | ID | Title | Grid | Arrows | Mechanics | Construction | Complete validation |
|---:|---|---|---:|---:|---|---|---|
| 1 | `design-nested-tangle-001` | Nested Tangle | 8×8 | 9 | None | Seeded diagonal-hook route composition | Exact reachable-state enumeration; 49 states, 116 legal transitions |
| 2 | `design-interlocking-maze-001` | Interlocking Maze | 10×10 | 15 | None | Seeded independent-route composition, screened variants | Exact reachable-state enumeration; 174 states, 473 transitions |
| 3 | `design-branching-tangle-001` | Branching Tangle | 12×12 | 20 | None | Seeded composition plus four local route refinements | Complete static blocker-DAG certificate and simulator replay |
| 4 | `design-locked-tangle-001` | Locked Tangle | 12×12 | 20 | Two countdown blockers | Device-first hybrid composition and local refinement | Complete monotonic-mechanics certificate and replay |
| 5 | `design-portal-tangle-001` | Portal Tangle | 14×14 | 19 | One reciprocal portal pair | Independent routes, separated devices, local refinements | Complete monotonic-mechanics certificate and replay |
| 6 | `design-ultimate-knot-001` | The Ultimate Knot | 16×16 | 22 | Two countdown blockers, one portal pair, one black hole | Hybrid composition with devices reserved and local refinement | Complete monotonic-mechanics certificate and replay |

The Ultimate Knot is smaller than the requested 20×20, 55–75-arrow target. Its current 16×16/22-arrow geometry is a validated experiment, not a claim that the target scale has been achieved. The larger target remains unfinished; it is not included as an inaccessible or partially validated level.

## What changed in the construction process

The initial small experiments were composed from candidate sets of independently generated routes, then locally refined. For mechanic-enabled boards, device planning was part of route selection: countdown intersections were reserved in separate regions; the portal pair was kept far apart; the combined board incorporated its portal and hole interactions into its verified witness. Local refinement generates additions against the current frozen route field, rejects invalid collisions, and reruns the full graph proof before accepting them.

The process deliberately stops short of claiming that an algorithm can recognize a good puzzle. Candidate generation, static previews, and Round 16A quality measurements assist construction; the selected coordinates remain curated frozen data. An early orthogonal 8×8 candidate was rejected after visual review because its routes read as lanes. The diagonal hook composition was retained for further review. The quality analyzer's near-contact and interleaving measures are treated as clues: close parallel routes can score as neighbors without reading as a visual tangle.

## Validation and interaction

Each entry is checked for true-grid geometry, unique arrow identities, supported device configuration, and complete solvability. Exact state enumeration reports state and transition counts only for levels where it ran exhaustively. Larger ordinary puzzles use the complete static blocker-DAG certificate; mechanic-enabled boards use the documented complete monotonic-mechanics certificate. All frozen witnesses are replayed through the Mechanics Lab simulator shared by the Design Lab. The certificate methods do not claim exhaustive state counts.

The reusable lab controller is shared with Mechanics Lab; Design Lab does not introduce a third gameplay engine. It starts each run with all authored arrows, three hearts, initial devices, and no red marks. Restart restores those values; pause/settings retain the in-memory session; returning to the selector discards it. No campaign persistence APIs are called.

The selector displays Adventure Mode, Mechanics Lab, and Design Lab as separate choices. `VITE_ENABLE_DESIGN_LAB` controls the Design Lab independently and requires `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT=true`. Setting the selector flag to false excludes both temporary labs even if their individual environment variables are true. Mechanics Lab and Design Lab each have a production artifact verifier. Release builds validate all four configurations: all temporary features enabled; Design Lab enabled without Mechanics Lab; Mechanics Lab enabled without Design Lab; all temporary features disabled. Permanent campaign mechanics remain in all builds.

## Quality evidence and limits

The detailed per-level frozen metrics and fingerprints are in [Round 16B final quality data](round16b-final-quality.json); screened design records are in [the candidate report](round16b-candidate-report.json). Static renderer outputs—including contact sheet, board views, phone-size views, arrow IDs, route-length diagrams, progression snapshots, and audit records—are in [the preview collection](previews/round-16b-design-lab/).

The selected layouts use eight compass directions and show varied route lengths. The portal board's pair is at (12,6) and (1,10), and the combined board's pair is at (14,5) and (4,13). In the combined witness, multiple arrows use the pair, and one transported arrow is absorbed. The two countdown blockers are at (2,1), initially 5, and (15,11), initially 15. These are supported interactions, not claims about their human difficulty.

The audits record deterministic policy samples, including observed forced-move rates, consecutive forced runs, choice counts, and region changes. These are finite samples, not exhaustive behavior analysis, a model of human choices, or proof of enjoyment. Interleaved-pair and contact metrics can reward parallel proximity. Visual review is essential. The six-board static contact sheet was directly inspected in a desktop browser; Nested Tangle was also opened in the production UI. Individual SVGs are static renders from frozen definitions, not Safari captures. Automated viewport-fit checks cover 320×568, 390×844, 430×932, and 1280×800; no physical iPhone test was performed in this work.

## Desktop performance measurements

The offline benchmark at [round16b-performance.json](round16b-performance.json) measures the shared simulator and validator on Windows x64 with Node v24.20.0. Geometry checks and complete certificates were timed once per frozen board; movement timings sample every arrow at five deterministic points in a verified removal witness, with three repeated simulator calls per arrow. These are single-process authoring/runtime microbenchmarks, not browser input latency or physical-device results.

| Experiment | Geometry check | Complete validation + witness | Sampled move p95 | Special-operation p95 |
|---|---:|---:|---:|---|
| Nested Tangle | 25 ms | 347 ms | 20 ms | — |
| Interlocking Maze | 27 ms | 791 ms | 16 ms | — |
| Branching Tangle | 34 ms | 369 ms | 21 ms | — |
| Locked Tangle | 51 ms | 326 ms | 17 ms | Countdown update: 0.036 ms |
| Portal Tangle | 77 ms | 617 ms | 36 ms | Portal traversal: 36 ms |
| The Ultimate Knot | 210 ms | 877 ms | 52 ms | Portal: 40 ms; absorption: 3 ms; countdown update: 0.007 ms |

Board-state creation had a median of about 0.001 ms across 100 samples per board. The largest sampled single move was 129 ms on The Ultimate Knot; isolated outliers and desktop runtime timing make that unsuitable as a device performance guarantee. Certificate and quality analysis run in offline scripts, not during ordinary gameplay. Physical iPhone tap latency, animation smoothness, and zoomed-out selection remain for developer review.

## Security maintenance

The Round 16A `ws` advisory was rechecked against the current installed dependency tree. The compatible lockfile-only update is in separate commit `adbe9e1` (`security: update transitive ws dependency`): it updates the affected transitive `ws` resolution while retaining the existing dependency ranges. `npm audit --audit-level=high` reports zero vulnerabilities after `npm ci`. This package is a development dependency; the production artifact does not bundle the development server.

## Physical review requested

Open **Select Level → Design Lab** on iPhone and play the experiments without consulting the optional arrow-ID maps first. In particular, assess whether the independent shapes look like they wrap through shared spaces, whether choices draw attention to different areas, and whether the removal order is less queue-like than the campaign references. The larger experiments also need review for zoomed-out readability and touch selection. Use the report's checklist and previews as references, but judge the experience by play.
