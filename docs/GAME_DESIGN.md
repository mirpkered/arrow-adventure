# Shared-Board Game Design

> **Historical Round 17A status:** The active catalog remains twenty levels. Levels 6–9 received local route additions and Level 10 was rebuilt with independent winding routes; Level 5 preserves its physically approved Round 17 definition, and Levels 1–4 and 11–20 are unchanged. A countdown-blocked arrow turns red without losing a heart; ordinary arrow collisions still cost one heart. Schema v5, completion credit, the ten Mechanics Lab boards, and the six approved Design Lab boards are preserved. Permanent mechanics work with temporary flags disabled. QA Pages and temporary synchronization remain paused. See [Round 17A](ROUND_17A_CONDENSED_TANGLES.md), [Round 17](ROUND_17_CAMPAIGN_RECONSTRUCTION.md), [mechanic proof assumptions](MECHANICS_SOLVABILITY.md), and [Roadmap](ROADMAP.md).

> **Round 17B update:** Levels 5–7 remain unchanged, with Levels 6–7 physically approved as “Just right.” Levels 8–10 now use a balanced space-first candidate composition. No arrow direction is preferred: fit straight, hooked, diagonal, and winding shapes to the shared space. Levels 8–10 pass complete validation but await physical review. This supersedes Round 17A's active Level 8–10 geometry; see [Round 17B](ROUND_17B_BALANCED_SPACE_FILLING.md).

## Active prototype rules

Each arrow is an ordered polyline from tail to head. New Adventure levels use an explicit visible-cell grid: an `W×H` board draws `W+1` by `H+1` intersections at integer coordinates, with `pathOffset: 0`. There are no hidden half-cell routes. Historical content and older QA prototypes without that explicit spec retain the legacy 0.5-unit grid and 0.5 offset. Every level's grid spec is applied consistently to SVG rendering, zoom, pan, touch coordinates, movement, collision, solver and fit bounds. Segments are one grid unit and may be horizontal, vertical, or exact 45° diagonals; Round 10 uses orthogonal routes. A path cannot revisit a point, leave the board, disconnect, or self-intersect.

When selected, the head moves continuously along the full route and then continues in its final heading. Every part of the body follows by distance along that same route, and the tail retracts. The SVG board updates existing elements on `requestAnimationFrame`; animation speed is a timing preference and has no effect on move legality. Restart invalidates an active animation.

Collision checks use continuous segment distance plus the arrowhead triangle. Swept movement is sampled every 0.05 board-unit distances, and the interval is conservatively included in collision clearance. This checks the entire moving body, head, turns and exit. The solver uses this same movement simulator, so its removal sequences match gameplay. The canonical collision envelope is fixed at 0.18 board units, including a conservative maximum head geometry. The default visible body is 0.12 units; QA body presets are 0.12, 0.15, and 0.18. The visible arrowhead stays at its existing 0.15-unit reference size for every body preset. Appearance choices cannot change static validation, collisions, solver results, or heart deductions.

A fine, low-contrast board grid is rendered beneath arrows in the same SVG. It is visible in both themes and remains aligned automatically during fit, zoom, and pan. New Adventure boards draw only their true visible cell lattice; legacy half-unit puzzles retain their former denser grid. The QA geometry diagnostic can emphasize the configured intersections.

Arrow selection uses one delegated `pointerdown` handler. Pointer coordinates are transformed to board coordinates and compared with every path; the nearest centerline within 0.75 cells wins, with arrow ID as deterministic tie-break. The separate click handler only handles controls, so a synthesized touch click cannot activate an arrow twice. The 220 ms action gate suppresses rapid duplicate input and is reset when an animation completes or a level restarts.

The app opens with the Mirpworks launch splash, then presents a composed title menu. Play, Continue, Settings, and Credits use responsive touch-sized controls. The gameplay shell fills the dynamic viewport, respects safe-area insets, and prevents page scrolling. The board is fitted initially, supports pinch zoom and panning, and can be reset to fit. In development and explicitly flagged QA builds, holding the compact level label for two seconds opens temporary settings; release, cancellation or pointer drift over ten CSS pixels cancels the hold. Enter or Space opens it for keyboard testing. The panel adjusts speed and stroke width, toggles diagnostics, jumps among the active catalog levels, restarts, displays solver-backed board state, and highlights a safe arrow. QA navigation runs temporarily and does not persist progress. Production builds omit the dynamically imported QA panel chunk.

## Round 8 catalog baseline (historical)

The catalog contains exactly six fixed puzzle definitions, with stable local IDs `shared-board-001` through `shared-board-006`. Each entry includes a title, difficulty and design note. The JSON puzzle definitions are frozen in tests by SHA-256 fingerprints. Automated validation checks structure, geometry, variety, dependencies, the normal solver, and every state reachable through successful removals. This audit runs in tests/deployment validation, not during app startup.

Round 6 first exhaustively checked 842 reachable states and 2,948 legal transitions. The self-geometry addendum corrected four unsafe exit routes and checked 536 states and 1,571 transitions. Round 8's Level 5 refinement raises the current exact audit to 555 states and 1,622 legal transitions, with no deadlocks or dependency cycles. The Level 3 reproduction, Level 4 seven-arrow reconstruction, and current results are in [Solvability Audit](SOLVABILITY_AUDIT.md).

| Level | Board | Arrows | Centerline occupancy* | Interleaved pairs | Close segment contacts | Dependency depth | Initially removable |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 — Small Tangle | 9×9 | 7 | 0.67 | 7 | 119 | 5 | 2 |
| 2 — Dense Mini-Maze | 12×11 | 12 | 0.71 | 10 | 222 | 7 | 4 |
| 3 — Nested Paths | 12×12 | 7 | 0.53 | 6 | 131 | 2 | 4 |
| 4 — Interwoven Board | 14×12 | 10 | 0.64 | 8 | 218 | 8 | 2 |
| 5 — Shaped Puzzle | 12×14 | 8 | 0.58 | 6 | 141 | 3 | 4 |
| 6 — Dense Challenge | 16×16 | 16 | 0.67 | 20 | 354 | 8 | 5 |

\*Centerline occupancy is total route length divided by board area. It is a density proxy, not a filled-pixel percentage. The shaped board uses less rectangular space intentionally. Contact totals count near segment pairs, not unique locations; visual review remains necessary.

Levels alternate between compact and broad compositions. Level 5 is hand-authored as a fuller canopy-and-hooked-trunk silhouette; Level 6 remains the unchanged quality benchmark. Levels 5 and 6 include diagonal path segments. The path lengths, turns, direction variety and dependencies vary within each puzzle instead of relying on a repeated serpentine template.

## Interlocking and QA measurements

`analyzeLevel` reports:

- **Centerline occupancy:** path distance divided by board area.
- **Close segment contacts:** distinct segment pairs no farther than 1.5 board cells.
- **Interleaved pairs:** arrow pairs with at least three close segments on each route, measuring repeated neighborhood weaving rather than bounding-box overlap.
- **Blocker links and per-arrow blockers:** arrows that prevent another arrow from exiting under the full simulator.
- **Initially removable:** safe choices before any removal.
- **Unlock gains:** additional initially safe choices after each initial safe removal.
- **Dependency depth:** number of safe-removal waves when all currently available arrows are cleared each wave.
- **Path lengths and turns:** a range check for route and shape variety.

These metrics screen weak boards but do not prove readability. Inspect the full board at phone scale and play it with each visible stroke preset. Use the QA ownership and hit-target overlays to check close neighboring arrows. The current geometry preview is available at `docs/previews/round-4-levels.png`; it is a local render, not a mobile-browser screenshot.

## Menus, saves and appearance

The title screen provides Play, Continue, Settings and Credits. Continue opens the current unfinished campaign level fresh. Schema v5 stores currentLevelId and completedLevelIds only. Completion persists; unfinished arrows, hearts, red marks, animation and camera do not. Pause and Settings preserve the live board in memory; leaving a progressed puzzle asks for confirmation. V3/v4 migrations retain explicit valid completion credits and selection, discard board details, and remove the source only after a successful v5 write. Settings are independent. Catalog additions select the next unfinished level without resetting completion credit.

Production uses `arrow-adventure.production.*` keys. QA uses `arrow-adventure.qa.*` keys because GitHub Pages project URLs share the `github.io` origin; path separation alone would not isolate `localStorage`. Appearance and audio settings have the same environment separation. Light is the default only when no valid preference is saved; explicit Light, Dark, and Automatic preferences remain respected. Automatic follows the system appearance, and theme changes rerender the current screen without restarting the board. Optional synthesized music is off by default; original sound effects can be toggled separately. Audio settings do not pause or interrupt other apps' music.

Three hearts, restart, and numbered progression remain the Adventure Mode rules. Colliding with another arrow costs one heart and marks the attempted arrow red; contacting an active countdown blocker stops and returns the arrow, marks it red, and costs no heart. The first actual collision controls the penalty, including after portal emergence. Only a completed exit or absorption advances countdowns. Adventure Mode loads twenty frozen true-grid levels. Levels 12–20 introduce countdown blockers, one reciprocal portal pair per portal-enabled puzzle, and head-first black-hole absorption. The prelaunch Mechanics Lab tests approved mechanics, Design Lab tests independent routes, and Construction Lab offers six hand-built ordinary-arrow boards including Cross Stitch. Each requires Level Select and its own flag; none affects campaign progress. There is no Free Play, runtime Adventure generator, gates, switches, undo, timer, or monetization. Future silhouette support should keep a regular logical grid and clip its rendering to an authored footprint; it is not implemented.

## Launch splash

The app reuses `public/branding/mirpworks-logo.jpg` and timing adapted from Word Search Adventure's `launchSplash.ts`: 750 ms initial hold, fade starting at 1950 ms, black transition at 2800 ms, application reveal at 3000–3150 ms, completion at 3750 ms, and 4550 ms failsafe. Reduced-motion timing is shortened. The splash runs once during initial document boot; in-app navigation and returning to an already-running tab do not reinitialize it.

## Branding and delivery

The approved logo master remains at `public/branding/arrow-adventure-official-logo.png`; icon derivatives are in `public/icons/` and PWA metadata is in `public/site.webmanifest`. QA Pages and its deployment workflow are paused; QA code and repository history are retained for a later restoration. Production Pages deploys from validated commits on `main` and does not wait for QA.

## Round 17B puzzle composition

The authoring standard is space first. Individual winding routes establish the tangle; straight, hooked, diagonal, and mixed-direction arrows are fitted to useful gaps and neighboring relationships. No direction or turn count is inherently preferred, and the campaign has no horizontal, vertical, or diagonal ratio requirement. Compare actual occupied intersections and connected open regions separately from Euclidean route length. Automated occupancy and dependency measures are screening evidence; the rendered whole-board composition and physical play review remain decisive. Round 17B changes Levels 8–10 only; Levels 5–7 and both approved labs remain frozen.
# Campaign composition update — Round 17C

Campaign puzzles use independent route composition with natural shape and direction balance. Straight routes, diagonal routes, hooks, and longer winding paths are selected according to their fit and relationship to neighboring arrows; there are no direction quotas. A final dead-space review may improve an unnecessarily open region, but empty space can remain when it improves safety, device function, or readability. Geometry safety and complete solvability are mandatory, while occupancy and route-quality diagnostics remain design evidence rather than a substitute for human play review. See [Round 17C](ROUND_17C_DEAD_SPACE_RECONCILIATION.md).

## Round 18 controlled-diagonal campaign status

Round 18 uses a size-based maximum number of continuous diagonal sections as a construction guidepost, not a target or retroactive validity rule. The intended identity remains a set of independent arrows that genuinely weave together, with straight routes, hooks, orthogonal winding paths, and purposeful diagonals selected by the shared composition. No direction ratio is preferred. Levels 12, 14, and 16 currently use restored pre-Round-17D archived geometry at content version 3; the restorations pass exact mechanic proofs and await physical review. The remaining campaign was not reconstructed in Round 18. See [the campaign completion report](ROUND_18_CAMPAIGN_REBUILD.md).

## Current lab and campaign boundary

The live prelaunch build enables Level Select and all three labs. Construction Lab boards are experiments, not campaign levels. Round 18 restored archived layouts for Levels 12, 14 and 16; exact mechanic proofs passed, but physical review of the restorations remains outstanding. See [Round 18](ROUND_18_CAMPAIGN_REBUILD.md). Seam Junction is integrated in this branch as a seventh Construction Lab candidate only; physical approval remains separate.
