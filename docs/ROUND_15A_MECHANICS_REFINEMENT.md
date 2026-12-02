# Round 15A — Mechanics Refinement

## Release summary

Round 15A refines the prelaunch Mechanics Lab after the developer's Round 15 iPhone playtest. The active experiments now demonstrate three mechanics only: countdown blockers, one reciprocal linked portal pair per board, and black holes. The original eleven Adventure Mode definitions, their catalog fingerprint, schema v5, and progression behavior are unchanged. Gates and gate switches are not in the active model, catalog, or selector.

The work starts from production source `7f980f085ea5b81254c74c7eeb1e3c0bb19df6cc`, on `round-15a/mechanics-refinement`, with rollback ref `checkpoint/round-15a-before-refinement`. The production release source SHA and workflow run are recorded here after validation and deployment.

## Player-facing behavior

- **Countdown blocker:** a numbered solid blocks movement while its derived counter is positive. Each fully completed arrow exit or black-hole absorption decreases every active counter exactly once. Portal traversal alone is not a removal. A failed attempt, canceled animation, pause, restart, or camera action never changes a counter. At zero, the obstacle disappears; the obstructed arrow remains on the board for the player to select.
- **Portal:** each lab board has either no portals or exactly two reciprocal endpoints. Entry is head-first, bidirectional, and supports all eight compass directions. The arrow retains its incoming direction and physical travel speed. The body is rendered as separate route pieces across the discontinuity; no bridge is drawn between endpoints. Occupied emergence space blocks the move. Re-entering an already used endpoint is treated as a blocked nonterminating route and such authored routes are rejected.
- **Black hole:** head-first arrival absorbs the full arrow without a heart penalty. Holes stay in place and have unlimited use. A preceding arrow or countdown obstacle wins collision ordering if encountered before the hole.
- All failed accepted moves retain the existing red-return behavior and deduct one heart. Restart creates the original arrows, three hearts, initial counter values, and clear red state.

The Mechanics Lab remains behind both `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT` and `VITE_ENABLE_MECHANICS_LAB`. It has its own in-memory session and never writes campaign progress or schema-v5 saves. Settings use their existing independent persistence. Pause and Settings retain the running lab state; a reload starts a new session at the title. QA remains paused, and no QA workflow or synchronizer was changed.

## Active experiments

| Group | Stable ID | Title | Grid | Arrows | Purpose |
| --- | --- | --- | ---: | ---: | --- |
| Countdown Blockers | `lab-countdown-001` | Countdown 5 | 7×7 | 6 | One route opens after five successful removals. |
| Countdown Blockers | `lab-countdown-002` | Double Block | 8×8 | 8 | Two globally decremented blockers unlock at 3 and 6. |
| Countdown Blockers | `lab-countdown-003` | Locked Weave | 10×10 | 16 | Campaign-derived dense weave with two staged blockers. |
| Portals | `lab-portal-cardinal-001` | Cardinal Portal | 9×9 | 4 | East, west, north, and south entry. |
| Portals | `lab-portal-diagonal-001` | Diagonal Portal | 10×10 | 4 | NE, NW, SE, and SW entry on exact 45° routes. |
| Portals | `lab-portal-junction-001` | Portal Junction | 12×12 | 16 | Interwoven routes around one portal pair. |
| Black Holes | `lab-hole-001` | Into the Void | 6×6 | 3 | Preserves the originally approved absorption demonstration. |
| Black Holes | `lab-hole-weave-001` | The Hungry Weave | 12×12 | 16 | Dense removal dependencies leading to one absorption. |
| Combined Mechanics | `lab-combined-countdown-hole-001` | Unlock the Void | 10×10 | 12 | Normal exits and absorption both advance a countdown. |
| Combined Mechanics | `lab-combined-all-001` | Beyond the Block | 12×12 | 16 | Clear three arrows, pass a countdown, travel through one portal, and absorb the seeker; includes a second independent hole. |

The two portal tutorial boards together exercise all eight entry directions. The portal engine and validator support each direction on the same one-pair rule; the catalog keeps cardinal and diagonal demonstrations visually legible.

## State-aware proof

Lab state is the sorted set of remaining arrow IDs. A countdown is derived as `max(0, initialCount - removedArrowCount)`, avoiding duplicated persistent state. A successful state transition removes exactly one arrow whether it exits or is absorbed. A blocked move is not a solver transition. The one-way removal rank means this version's successful-action graph has no cycles, but every reachable state is still enumerated and checked rather than inferred from that observation.

`auditLab` validates content, constructs the exact reachable state graph using the same material-route frames and gameplay collision predicates, deduplicates states, reports every legal transition and deadlock witness, then reverse-checks that every reachable state can reach the single empty-board terminal state. The implementation accelerates repeated movement checks by calculating each arrow's static route/blocker relationships once and deriving countdown legality at each removal rank. A direct, unoptimized simulator BFS is compared against it in small fixtures. The exact audit has a 100,000-state limit; reaching that limit throws and cannot pass release validation. The largest active lab has 16 arrows. This lab-specific proof does not replace the campaign's static blocker-DAG proof.

The regression suite verifies a deliberately impossible countdown dependency (two arrows mutually trapped behind a counter requiring three removals), zero/noninteger/decorative blockers, multiple countdown milestones, one-pair portal enforcement, nonterminating portal rejection, all eight direction vectors and split body frames, diagonal absorption, portal-to-hole absorption, and unchanged campaign fingerprint. Every active catalog item also passes the exact all-reachable-state audit with no reachable deadlock and a complete solution witness.

## Exact audit results

Numbers below are for the frozen lab catalog. `states` counts all reachable remaining-arrow subsets; `transitions` counts successful legal actions over those states. These are exact enumerations, not samples or the campaign's DAG certificate.

| Experiment | States | Transitions | Initial legal actions | Deadlocks | Exact |
| --- | ---: | ---: | ---: | ---: | :---: |
| Countdown 5 | 33 | 81 | 5 | 0 | Yes |
| Double Block | 114 | 345 | 6 | 0 | Yes |
| Locked Weave | 584 | 2,011 | 4 | 0 | Yes |
| Cardinal Portal | 16 | 32 | 4 | 0 | Yes |
| Diagonal Portal | 16 | 32 | 4 | 0 | Yes |
| Portal Junction | 528 | 1,735 | 4 | 0 | Yes |
| Into the Void | 6 | 7 | 2 | 0 | Yes |
| The Hungry Weave | 528 | 1,735 | 4 | 0 | Yes |
| Unlock the Void | 231 | 746 | 4 | 0 | Yes |
| Beyond the Block | 1,272 | 5,415 | 6 | 0 | Yes |
| **Total** | **3,328** | **12,139** | — | **0** | **All ten** |

Each board has one terminal empty state. Complete ordered witnesses and per-board exact records are in [`previews/round-15a-mechanics-refinement/audits.json`](previews/round-15a-mechanics-refinement/audits.json). The audit output includes arrow IDs and whether successful actions exited, absorbed, or traversed a portal. The latest local Node/Vite preview-generation run measured approximately 8–1,511 ms per full audit; those numbers are machine-dependent and are not mobile performance guarantees.

## Visual and browser evidence

[`docs/previews/round-15a-mechanics-refinement/README.md`](previews/round-15a-mechanics-refinement/README.md) links the actual renderer-based contact sheet, individual board and 390×844 SVGs, arrow IDs, device diagnostics, countdown sequence, cardinal and diagonal portal frames, absorption frames, and the integrated portal-to-hole sequence. These are static renderer outputs from the frozen catalog, not Safari screenshots.

A local Vite browser session was checked at 320×568, 390×844, 430×932, and 1280×800. The 320×568 review found and fixed a menu markup error that placed only the first group inside the scrolling list; a regression now requires all ten cards and four headings to remain within that scroller. The last lab entry was opened from the compact selector. At 320×568, pointer selection removed an arrow and a blocked portal approach left the countdown unchanged while reducing hearts from three to two. At 390×844, a cardinal portal move transported and cleared the arrow with all three hearts intact. At 430×932 and 1280×800, board, header, and footer bounds remained within the viewport. Automated fit/hit-test tests exercise all ten boards at all four sizes; zoom, pan, and reset are covered by viewport regressions. The contact sheet and portal-arrival collision frame were opened and visually inspected in the browser. These are browser tests and static renderer previews, not physical iPhone tests. The developer should still confirm pinch gestures, portal emergence readability, countdown number legibility, black-hole absorption pacing, and touch selection on an actual iPhone.

## Build and release record

The enabled lab production build must include the active catalog markers. Builds with the lab disabled must omit those markers, including when the prelaunch selector itself remains enabled. The public-launch build disables both flags. Production continues to build from `/arrow-adventure/`; this change does not touch QA.

## Production release

The first validated Round 15A release was promoted from `round-15a/mechanics-refinement` to `main` as source `62b597c160873876d50d63727002659109c0ae55`. [Production workflow run 46936399742](https://github.com/mirpkered/arrow-adventure/actions/runs/46936399742) completed successfully: the full test suite, TypeScript validation, enabled prelaunch build, selector-only build, public-launch build, production artifact checks, Pages deploy, and post-deploy verifier all passed.

The live site at [arrow-adventure](https://mirpkered.github.io/arrow-adventure/) returned HTTP 200. Its `deployment.json` reported source `62b597c160873876d50d63727002659109c0ae55` and the workflow URL above. The production verifier checked the page, project-path manifest, referenced icons, and both branding assets (9 assets total). The JavaScript and CSS assets returned HTTP 200. The production build contains the ten Mechanics Lab experiments behind the two prelaunch flags, while the workflow separately verified builds with the lab disabled and with all prelaunch controls disabled.

`ENABLE_TEMPORARY_PRODUCTION_SYNC` remains `false`. QA remains paused and was not modified. Physical iPhone review of countdown readability, diagonal portal emergence, absorption pacing, and pinch interaction is still outstanding.

### Deployment metadata propagation follow-up

A second push for the documentation-only revision `9feb9e78ecfb121f60d66bf828608b297c8b1b53` successfully built and deployed Pages, but its immediate post-deploy verifier received metadata from a different same-source workflow run and failed the workflow identity check. The serialized manual run for that same source passed, and a subsequent live check confirmed the deployed metadata and assets. This exposed a verifier timing issue during Pages metadata propagation, not a gameplay or artifact failure. The verifier now polls cache-busted `deployment.json` responses for the expected source and workflow run before declaring failure; a new single-run production release validates that correction.
