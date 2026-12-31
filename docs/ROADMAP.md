# Arrow Adventure Roadmap

## December 30, 2026 documentation status

The current prelaunch production build has twenty campaign levels and three isolated labs: Mechanics (10), Design (6), and Construction (6). Cross Stitch is Construction Lab board 06, not a campaign level. All require Level Select plus their individual flags; QA Pages remain paused. The current campaign counts for Levels 5–11 are 14, 19, 23, 34, 41, 41, and 75 arrows. Round 18 restored Levels 12, 14, and 16 after sparse variants were rejected. Automated proof is not physical approval; review of the restored layouts remains open. See [Round 18](ROUND_18_CAMPAIGN_REBUILD.md).

**Unreleased Lab candidate:** Seam Junction is the seventh Construction Lab board in this branch (12×12, nine arrows). Both openings and all 19 reachable states pass automated checks. It is not a campaign level or physically approved.

## December 21, 2026 status (historical)

**Live Construction Lab.** Cross Stitch is Lab board 06. Lab arrows have descriptive labels ([#1](https://github.com/mirpkered/arrow-adventure/pull/1)); pinch zoom stays anchored and lifting one finger no longer jumps the board ([#2](https://github.com/mirpkered/arrow-adventure/pull/2)). These updates did not change campaign puzzles or saves.

**Next verification.** Use Cross Stitch and a dense Lab board for a physical iPhone check of tapping, pinching, and panning. Keep Lab results separate from campaign release decisions.

## Round 17B: balanced space-filling composition

Round 17B converts the developer's clarification into the space-first authoring standard: fit straight, hooked, diagonal, and winding arrows to the shared composition without directional quotas. It removes turn and exit-direction preferences from offline ranking, measures occupied intersections separately from route length, and uses connected empty-region data to find broad gaps. Levels 8–10 are the current reconstruction targets; Levels 5–7 and the six approved Design Lab references stay frozen. The new geometry remains pending physical review. See [Round 17B](ROUND_17B_BALANCED_SPACE_FILLING.md), [candidate decisions](round17b-candidate-decisions.json), and [comparison previews](previews/round-17b-balanced-space-filling/).

## Round 17A: condensed tangle refinement (historical)

The countdown collision feedback now matches the approved policy: an arrow turns red on an active numbered block but loses no heart; ordinary arrow collisions still turn red and cost one heart. Levels 6–9 received locally packed additions, and Level 10 was rebuilt from independently composed backbones and local hooks. Level 5 and Levels 1–4 and 11–20 remain unchanged. This is partial campaign reconstruction; the new Level 6–10 geometry still needs physical iPhone review. The approved baseline and candidate inputs are archived, and each active change has a fresh geometry/proof audit. See [Round 17A](ROUND_17A_CONDENSED_TANGLES.md), [baseline density](round17a-baseline-density.json), [final quality audit](round17a-final-density.json), and [previews](previews/round-17a-condensed-tangles/final/preview-index.json).

## Round 17 baseline: approved route style and initial blocker feedback (historical)

Round 17 first changed countdown-blocker contact to stop and reverse without heart loss; its original behavior did not mark the arrow red and is superseded by Round 17A. Levels 5–9 were reconstructed with independently wound routes, informed by the six Round 16B experiments the developer physically rated Better. Their previous definitions and comparative quality records are archived. The original Round 17 level revisions were then physically reviewed; Round 17A preserves Level 5, condenses Levels 6–9, and rebuilds Level 10. Levels 1–4 and 11–20 remain unchanged in the current milestone. See [Round 17](ROUND_17_CAMPAIGN_RECONSTRUCTION.md), [Round 17A](ROUND_17A_CONDENSED_TANGLES.md), and the [historical Round 17 previews](previews/round-17-campaign-reconstruction/preview-index.json).

## Round 16B: independent-route Design Lab

Six temporary Design Lab experiments now demonstrate independently shaped route composition, from Nested Tangle (8×8/9 arrows) to The Ultimate Knot (16×16/22 arrows). The boards use deterministic candidate construction and local refinements; mechanic positions are planned with the route field. Every experiment has complete validation and a replayed witness. This is playable design research, not new permanent campaign content. The 20 campaign levels, ten Mechanics Lab experiments, schema v5, and completion credit remain unchanged. The Design Lab is controlled by `VITE_ENABLE_DESIGN_LAB` and requires the temporary Level Select flag. The final 20×20/55–75-arrow capstone target remains future work; the completed combined prototype is 16×16/22. See [Round 16B](ROUND_16B_DESIGN_LAB.md), [authoring method](INDEPENDENT_ROUTE_AUTHORING.md), and [quality records](round16b-final-quality.json).

## Round 16: permanent campaign mechanics and Levels 12–20

The approved countdown blockers, reciprocal multidirectional portals, and black holes are now supported in permanent Adventure Mode levels 12–20. The original eleven levels remain frozen. Permanent mechanics are independent of the temporary Level Select and Mechanics Lab feature flags; the lab remains isolated and can still be disabled without removing campaign simulation. The nine new puzzles range from 7×7/10 arrows to 20×20/70 arrows. Levels 12, 14, and 16 use exact state-aware enumeration (457 reachable states and 1,353 transitions combined). Levels 13, 15, and 17–20 use the complete monotonic-mechanics certificate, replaying a frozen witness through the shared simulator; see [the Round 16 report](ROUND_16_ADVENTURE_MECHANICS.md) and [proof assumptions](MECHANICS_SOLVABILITY.md). The new rendered SVGs are static previews; physical iPhone review remains required.

## Round 16A: puzzle-quality investigation (historical)

Round 16A's diagnostics for route composition, spatial dependencies, device concentration, and sampled removal orders are reused by Round 17. Its original conclusion—that its own candidates were not stronger—remains a historical record; the developer later physically approved six Round 16B experiments, which establish the independent-route style used in Round 17.

## Round 15A: Mechanics Lab refinement

The active prelaunch lab contains ten isolated experiments across countdown blockers, one linked portal pair per puzzle, black holes, and combinations. Countdown values advance once after each successful exit or absorption; portal traversal alone does not count. The exact lab state search certifies every reachable successful-action state. The rejected permanent blockers, gates, and gate switches are not in the active lab. Both prelaunch flags are required. All eleven campaign puzzles and schema v5 saves are unchanged. Automated browser viewport and pointer checks passed at 320×568 and 390×844; 430×932 and 1280×800 layout bounds were also checked. Physical iPhone review of this refinement remains outstanding. See [Round 15A](ROUND_15A_MECHANICS_REFINEMENT.md).

## Round 14A: fresh unfinished levels

Completion persists; unfinished board state does not. Continue opens a fresh current unfinished level. Schema v5 migrates explicit completion credit from v3/v4 while preserving independent settings. Pause and Settings retain the live board in memory. Level Select stays isolated. See [Persistence](PERSISTENCE.md).

## Historical foundation — Round 14 prelaunch development

Round 14 adds a temporary production **Select Level** menu so each active campaign level can be tested without replaying earlier boards. Selected levels run in memory and do not overwrite normal Continue progress or completed-level credit. `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT` is enabled for current production and has an explicit disabled build check for public launch. The production-only workflow and paused QA environment remain unchanged.

At the Round 14 foundation, the campaign contained eleven levels through Level 11 — The Labyrinth (20×20, 75 arrows). Round 16 appends nine mechanic-enabled levels without changing those eleven definitions.

## Historical foundation — Round 13A

The production-only release workflow is active. QA Pages and the temporary QA-to-production synchronizer are paused; validated development branches move to `main`, where Actions independently validates and deploys the production build. Recovery and restoration instructions are in [QA environment and release procedures](QA_ENVIRONMENT.md).

First Flight keeps the five physically approved Round 11A levels and adds Level 6 (10×10, 20 arrows), Level 7 (12×12, 30 arrows), Level 8 (14×14, 40 arrows), Level 9 — The Vast Weave (16×16, 50 arrows), Level 10 — The Great Tangle (18×18, 62 arrows), and Level 11 — The Labyrinth (20×20, 75 arrows). Levels 1–6 pass exhaustive reachable-state enumeration. Levels 7–11 pass the complete static blocker-DAG proof for the current removal-only rules. Appending new levels preserves existing progress and board saves.

## Round 13 — larger boards and proof scalability

Level 7 is 12×12 with 30 arrows, 169/169 intersections occupied, 24 interleaved pairs, 62 blocker links, and dependency depth 7. Round 13A corrected visually confusing g23/g29 head-to-tail movement and reversed g24 to preserve a DAG; Level 7 is content version 2, so completion credit remains and a stale in-progress board restarts. Level 8 is 14×14 with 40 arrows, 225/225 intersections occupied, 36 interleaved pairs, 95 blocker links, and depth 11. Level 9 is 16×16 with 50 arrows, 289/289 intersections occupied, 42 interleaved pairs, 104 blocker links, and depth 16. It has 239 route units, 99.16% adjacent-grid path coverage, and zero sampled large-gap area. All three use complete graph certificates and simulator-replayed removal orders. The new Level 9 is a static-renderer and automated-test candidate; it still needs physical iPhone review.

The campaign's exact reachable-state enumerator remains capped at 20 arrows. Large arrow-only boards use the static blocker-DAG certificate. Large mechanic-enabled boards use the separately documented monotonic-mechanics witness certificate, restricted to fixed routes, fixed black holes, one reciprocal portal pair, disappearing countdown obstacles, and whole-arrow removals. Do not extend it to gates, switches, mutable routes, or obstacle-creating mechanics.

Levels 12–20 are frozen catalog content. Further campaign mechanics and levels remain future work. Do not enlarge boards just to hit a target arrow count; composition, geometry, and proof remain release conditions.

## Release gates

For each production promotion:

1. Keep unfinished work on a development branch.
2. Run tests, typecheck, production build, build-content exclusion checks, geometry validation, and the appropriate exact or graph proof.
3. Inspect full-board and renderer-generated 390×844 previews; also check 320×568, 430×932, and desktop fit. Distinguish static previews from browser and physical-device tests.
4. Create a rollback checkpoint at the current production `main` revision.
5. Fast-forward or safely merge; never force-push.
6. Confirm the production Pages workflow and live `deployment.json`, page, and assets report the intended source revision.

Production is the current playtest environment, not permission to bypass validation. The developer physically approved the Round 11A foundation, Round 9H movement/grid behavior, and the ten isolated Round 15A mechanic experiments. The Round 16 campaign levels still require physical iPhone review after the validated production deployment.

## Historical and deferred direction

Round 10 established the true-grid foundation; Round 11 refined compactness and corrected Level 3 c05. Earlier catalogs and prototypes remain preserved in history and archives. Round 12's heart remains isolated from Adventure Mode. Mechanics Lab is still prelaunch-only; its three approved mechanics are now also implemented in permanent campaign content. Gates and switches remain retired. Silhouette authoring, image uploads, Free Play, monetization, and advertising remain deferred.
# Round 17C update

Round 17C's modest refinements to Levels 8–10 and Level 17 portal placement are complete, mathematically validated, and pending incremental physical review. Levels 1–4, 11–16, and 18–20 were reviewed; the existing definitions were retained where tested alternatives were weaker or failed complete proof. The twenty-level campaign is therefore not fully reconstructed. Level 11 and combined-mechanic levels 18–20 remain the largest authoring challenges. Detailed status and the candidate decisions are in [Round 17C](ROUND_17C_DEAD_SPACE_RECONCILIATION.md).

## Round 18 status

The Round 18 release restores the more compact archived layouts for Levels 12, 14, and 16 after the Round 17D versions were physically rejected as sparse. They use no diagonal sections and pass fresh exact reachable-state checks; new iPhone review remains outstanding. The controlled-diagonal and weave diagnostics are available offline. This is a partial correction, not the campaign-wide reconstruction target: fresh compositions for Levels 12–16 and reconstructions for Levels 11 and 17–20 remain open. Preserve the existing approved levels until a stronger fully validated candidate is available. See [Round 18](ROUND_18_CAMPAIGN_REBUILD.md).
