# Arrow Adventure Roadmap

## Round 15: Mechanics Lab

Twelve small isolated experiments cover obstacles, absorption, portals, directional gates, latching switches and combinations. A separate exact state search certifies all reachable successful-action states. Both prelaunch flags are required. The eleven campaign levels and v5 saves remain unchanged. Physical iPhone review is pending. See [Round 15](ROUND_15_MECHANICS_LAB.md).

## Round 14A: fresh unfinished levels

Completion persists; unfinished board state does not. Continue opens a fresh current unfinished level. Schema v5 migrates explicit completion credit from v3/v4 while preserving independent settings. Pause and Settings retain the live board in memory. Level Select stays isolated. See [Persistence](PERSISTENCE.md).

## Current foundation — Round 14 prelaunch development

Round 14 adds a temporary production **Select Level** menu so each active campaign level can be tested without replaying earlier boards. Selected levels run in memory and do not overwrite normal Continue progress or completed-level credit. `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT` is enabled for current production and has an explicit disabled build check for public launch. The production-only workflow and paused QA environment remain unchanged.

The campaign now contains eleven levels through Level 11 — The Labyrinth (20×20, 75 arrows). Levels 10 and 11 are frozen, appended content; Levels 1–9 retain their approved definitions. Level 11 passed geometry, blocker-graph certification, replay, viewport, interaction, and progression tests before release.

## Current foundation — Round 13A

The production-only release workflow is active. QA Pages and the temporary QA-to-production synchronizer are paused; validated development branches move to `main`, where Actions independently validates and deploys the production build. Recovery and restoration instructions are in [QA environment and release procedures](QA_ENVIRONMENT.md).

First Flight keeps the five physically approved Round 11A levels and adds Level 6 (10×10, 20 arrows), Level 7 (12×12, 30 arrows), Level 8 (14×14, 40 arrows), Level 9 — The Vast Weave (16×16, 50 arrows), Level 10 — The Great Tangle (18×18, 62 arrows), and Level 11 — The Labyrinth (20×20, 75 arrows). Levels 1–6 pass exhaustive reachable-state enumeration. Levels 7–11 pass the complete static blocker-DAG proof for the current removal-only rules. Appending new levels preserves existing progress and board saves.

## Round 13 — larger boards and proof scalability

Level 7 is 12×12 with 30 arrows, 169/169 intersections occupied, 24 interleaved pairs, 62 blocker links, and dependency depth 7. Round 13A corrected visually confusing g23/g29 head-to-tail movement and reversed g24 to preserve a DAG; Level 7 is content version 2, so completion credit remains and a stale in-progress board restarts. Level 8 is 14×14 with 40 arrows, 225/225 intersections occupied, 36 interleaved pairs, 95 blocker links, and depth 11. Level 9 is 16×16 with 50 arrows, 289/289 intersections occupied, 42 interleaved pairs, 104 blocker links, and depth 16. It has 239 route units, 99.16% adjacent-grid path coverage, and zero sampled large-gap area. All three use complete graph certificates and simulator-replayed removal orders. The new Level 9 is a static-renderer and automated-test candidate; it still needs physical iPhone review.

The exact reachable-state enumerator remains capped at 20 arrows and reports actual subset and transition totals. Above that cap, a static blocker DAG can establish all-state completion without enumerating subsets because a move is legal exactly when no remaining arrow individually blocks it, and successful moves only remove static obstacles. The graph certificate is complete only for these rules. Future moving obstacles, switches, gates, portals, or other state changes need a separate proof or exact method.

The 16×16 milestone is now implemented as frozen catalog content. Larger grids remain a future experiment. Do not enlarge boards just to hit a target arrow count; composition, geometry, and proof remain release conditions. Level 8's short route `g05` has no multi-segment interleaving or blocker edge but does have close path contacts; Level 9's 50 arrows each have close contacts with other paths.

## Release gates

For each production promotion:

1. Keep unfinished work on a development branch.
2. Run tests, typecheck, production build, build-content exclusion checks, geometry validation, and the appropriate exact or graph proof.
3. Inspect full-board and renderer-generated 390×844 previews; also check 320×568, 430×932, and desktop fit. Distinguish static previews from browser and physical-device tests.
4. Create a rollback checkpoint at the current production `main` revision.
5. Fast-forward or safely merge; never force-push.
6. Confirm the production Pages workflow and live `deployment.json`, page, and assets report the intended source revision.

Production is the current playtest environment, not permission to bypass validation. The developer physically approved the Round 11A five-level foundation and Round 9H movement/grid behavior. New levels still require physical iPhone review after the validated production deployment.

## Historical and deferred direction

Round 10 established the true-grid foundation; Round 11 refined compactness and corrected Level 3 c05. Earlier six-level, provisional ten-level, and prototype catalogs remain preserved in history and archives. Round 12's heart is isolated from Adventure Mode. Generic silhouette authoring, image uploads, Free Play, black holes, switches, gates, portals, monetization, and advertising remain deferred.
