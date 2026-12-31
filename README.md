# Arrow Adventure

Arrow Adventure is a mobile-first, advertisement-free puzzle game from MIRPWORKS. Clear each board by selecting winding arrows in an order that lets their heads follow their paths and their bodies trail behind. First Flight has twenty curated levels. Later revisions include the Round 18 restoration of Levels 12, 14, and 16. Physical approval of earlier references does not establish approval of later revisions. Levels 12–20 use black holes, countdown blockers, and a single reciprocal portal pair in selected puzzles.

Production: <https://mirpkered.github.io/arrow-adventure/>

Separate QA Pages deployment is paused while larger boards are developed and tested through validated production releases. See [environment and release procedures](docs/QA_ENVIRONMENT.md).

## Play

The Mirpworks startup splash leads to the title menu. Play begins at Level 1; Continue starts the current unfinished campaign level fresh, with every arrow, three hearts, and no red marks. Completion persists. Unfinished board state does not. Schema v5 stores only current level identity and completed-level IDs. Existing v3/v4 completion credit and valid selection migrate safely; settings stay independent. Pausing, opening Settings, or switching apps while the page remains alive preserves the board in memory. Leaving a progressed puzzle asks for confirmation. Reloading or reopening starts it fresh. Once the campaign is complete, Continue is hidden until new levels are added.

Tap an arrow to try to clear it. It follows its winding route, then travels in its final heading until its whole body exits. If another arrow blocks it, the arrow moves to the collision point, turns red, and returns along its path; it stays red until successfully cleared, and the player loses one heart. An active countdown blocker also stops the arrow, turns it red, and sends it back along its path, but does not cost a heart or change the blocker’s counter. Restart resets the level and hearts. There is no undo, timer, advertising, or monetization.

The board fits the available viewport, supports pinch zoom and panning, and has a reset-view control. Touch hit tolerance is independent of visible line thickness. Light is the default on first launch; saved Light, Dark, or Automatic preferences are respected. The interface follows device appearance when Automatic is selected, respects safe areas, and shortens motion for reduced-motion preferences.

## Menus and settings

The full-screen title scene uses an original static portrait landscape at `public/branding/arrow-adventure-title-scene.svg`; the approved square logo remains unchanged for icons and credits. During prelaunch development, it presents Play, Continue, Select Level, Settings, and Credits. Select Level opens a mobile-friendly list generated from the active catalog. A selected test run is temporary and isolated: it never writes campaign completion, position, arrows, or hearts, and a refresh ends the test run. The pause menu can restart, select another level, or return to the title. The selector is controlled by the production build's `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT` flag; change its value from `true` to `false` in `.github/workflows/pages.yml` for the public-launch build. The disabled variant is built and checked in the same release workflow. The in-game menu offers resume, restart, settings, and return to title. Settings save Light/Dark/Automatic appearance, optional background music, and independently optional sound effects. Background music is a quiet synthesized original loop; it is off by default. The game does not pause or replace music from Apple Music, Spotify, or other services.

## Mechanics Lab (prelaunch)

Open **Select Level → Mechanics Lab** for ten isolated experiments in four groups: countdown blockers, linked portals, black holes, and combinations. Countdown blockers disappear after the configured number of successful arrow removals; blocked attempts do not advance them. A puzzle supports at most one linked portal pair, which preserves all eight incoming compass directions. Black holes absorb an arrow only when its head reaches the hole. Lab runs have three hearts and restart, pause, settings, zoom, pan, and reset-view controls. They never write campaign progress. Reload returns safely to the title screen.

Both `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT=true` and `VITE_ENABLE_MECHANICS_LAB=true` are required. The current prelaunch production build enables both. Setting the lab flag to `false` removes the lab independently; setting both flags to `false` builds the public-launch variant. Artifact checks verify the active lab catalog is absent from that disabled build. QA remains paused.

## Design Lab (prelaunch)

Open **Select Level → Design Lab** to play six independent-route composition experiments. The Design Lab is for evaluating visual and logical tangling; the Mechanics Lab remains the separate behavior regression collection. The Design Lab boards start fresh with three hearts, support pause/restart/settings/zoom/pan, and never change campaign saves or completion credit. The six frozen experiments range from 8×8/9 arrows to a 16×16/22-arrow combined-mechanics prototype. They are experimental boards, not approved Adventure Mode levels.

`VITE_ENABLE_DESIGN_LAB=true` enables this collection only when `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT=true`. It is independently disabled with `VITE_ENABLE_DESIGN_LAB=false`; turning off Level Select excludes all labs regardless of their individual flags. The release workflow builds and verifies the independent flag combinations and the all-temporary-features-disabled public variant. See [Round 16B](docs/ROUND_16B_DESIGN_LAB.md), [independent route authoring](docs/INDEPENDENT_ROUTE_AUTHORING.md), and the [static preview collection](docs/previews/round-16b-design-lab/).

The Mechanics Lab remains a separate collection of ten isolated experiments. The six Design Lab boards were physically reviewed and approved as style references; they remain isolated from campaign progression. Round 17 applies the approved route-construction style to campaign Levels 5–9 and corrects countdown blocker feedback throughout all three gameplay collections. See the [Round 17 report](docs/ROUND_17_CAMPAIGN_RECONSTRUCTION.md), [Round 17 baseline and final quality audits](docs/round17-baseline-quality.json), and [campaign previews](docs/previews/round-17-campaign-reconstruction/preview-index.json).

## Construction Lab (prelaunch)

**Select Level → Construction Lab** opens seven hand-built ordinary-arrow boards: Compact Tangle (6×6/5), Nested Weave (8×8/6), Mixed Tangle (8×8/8), Deep Weave (12×12/9), Large Tangle (16×16/12), Cross Stitch (12×12/9), and Seam Junction (12×12/9). Counts are arrows. Runs start fresh and do not affect campaign progress. The lab requires both `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT=true` and `VITE_ENABLE_CONSTRUCTION_LAB=true`; the production workflow enables it and checks independent removal and the all-disabled launch build. Seam Junction is a Lab-only candidate; automated validation does not establish physical-device approval.

## Local development and validation

Requires Node.js 22 or later and npm.

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
```

For local-only QA tool testing (this does not publish a QA deployment):

```powershell
$env:VITE_BASE_PATH='/arrow-adventure-qa/'
$env:VITE_QA_MODE='true'
$env:VITE_CANDIDATE_SHA='local-preview'
npm run build
```

To preview the prelaunch level selector locally, set `$env:VITE_ENABLE_PRELAUNCH_LEVEL_SELECT='true'` before running Vite or building. The production workflow sets this flag explicitly for the current prelaunch game and also builds a disabled public-launch variant to verify that the selector and test-session navigation are removed.

Developer diagnostics and QA Prototype Review are available only in development or builds with `VITE_QA_MODE=true`; they are excluded from production bundles. The temporary prelaunch Select Level is separate from those diagnostics: it lists active Adventure levels and, when independently enabled, opens the isolated Mechanics Lab, Design Lab, and Construction Lab. Historical prototypes and the paused QA deployment are retained for future review, but are not part of Adventure Mode.

## Deployment

Validated changes are developed on feature branches, then safely fast-forwarded or merged into `main`. The production-only GitHub Actions workflow runs tests, TypeScript validation, geometry and solvability checks, builds with `/arrow-adventure/`, excludes developer tools, deploys Pages, and verifies the live source SHA and assets. There is no QA gate or QA-to-production synchronizer. See [environment and release procedures](docs/QA_ENVIRONMENT.md).

## Architecture

- `src/game/catalog.ts` and `src/game/adventure-catalog.json` — twenty frozen First Flight levels. Campaign revisions preserve stable IDs and completion credit. Levels 12–20 use countdown blockers, reciprocal portals, and black holes. Small mechanic boards use exact reachable-state audits; larger boards use the complete monotonic-mechanics certificate, whose assumptions and proof are documented in [Mechanics Solvability](docs/MECHANICS_SOLVABILITY.md). Round 17 stores the five superseded definitions under `docs/archive/round-17/`.
- `src/game/prototypes/round9c-prototypes.json`, `round9d-prototypes.json`, `round9e-square-15.json`, `round9f-square-7.json`, `round9g-square-7-weave.json`, and `round9h-square-true-7.json` — eight Round 9C/D QA review boards plus separate, frozen Round 9E–9H experiments; A–H and the explicit Round 9H choice are loaded only by QA Prototype Review, never by Adventure Mode.
- `src/game/archive/catalog-round8.ts` and `adventure-catalog-first-flight-r1.json` — non-playable archives of the former six-level release definitions and ten provisional Round 9 levels.
- `src/game/geometry.ts`, `src/game/rules.ts`, `src/game/density.ts`, `src/game/stateAudit.ts` — shared board-coordinate transforms, fixed collision envelopes, grid and segment validation, distance-based body movement, solver, exact reachable-state audit through 20 arrows, and a static blocker-graph proof for the current removal-only rules.
- `src/app/boardGrid.ts` — fine-grid paths rendered in the same SVG coordinate frame as the arrows.
- `src/game/session.ts` — heart and run-state helpers.
- `src/app/viewport.ts` — fitted board view, pinch zoom, pan, and reset.
- `src/app/persistence.ts` — versioned local progress/settings with separate QA and production keys.
- `src/app/audio.ts` — optional synthesized music and original sound effects using Web Audio.
- `src/app/launchSplash.ts` — one-time Mirpworks splash sequence adapted from Word Search Adventure.
- `src/main.ts` — title/menu flow, in-memory prelaunch test sessions, SVG board, delegated touch handling, rAF movement and save orchestration.
- `src/app/levelSelect.ts` — catalog-driven temporary level selector and guarded direct level lookup.
- `src/qa/qaPanel.ts` — development/QA-only testing controls, dynamically imported.

Puzzle geometry and collision assumptions are documented in [Game Design](docs/GAME_DESIGN.md). The exact all-state solvability audit and Level 4 reconstruction are in [Solvability Audit](docs/SOLVABILITY_AUDIT.md). The repeatable process for curated content is in [Level Authoring](docs/LEVEL_AUTHORING.md).

The [Round 11 compactness report](docs/ROUND_11_COMPACTNESS.md) documents the five-level refinement and save migration. The [Round 10 foundation report](docs/ROUND_10_FOUNDATION.md) preserves the original layout metrics. Round 9H remains a historical reference for the physical iPhone-approved movement and grid standard. Round 13 records the production transition and larger-grid work in [the baseline](docs/ROUND_13_BASELINE.md) and [the expansion report](docs/ROUND_13_LARGE_GRID_EXPANSION.md).

## Current scope and limitations

- Round 17 keeps all twenty level IDs, display numbers, and campaign progression. It revises geometry and content versions for Levels 5–9, preserving each earlier definition in a recoverable archive. The current Levels 5–9 use 14, 19, 23, 34, and 41 arrows respectively; the original Round 17 counts are historical. The accepted candidates are less intersection-dense than their predecessors; this is a deliberate style tradeoff, not a density improvement claim.
- Round 14A uses schema v5 progression-only migration and preserves completed-level credit and unrelated appearance/audio settings.
- Round 11A's c05 investigation, correction, and motion-frame previews are in [docs/ROUND_11A_C05.md](docs/ROUND_11A_C05.md).
- Round 11 previews are renderer-generated, not browser captures. The five-level foundation and c05 correction were physically reviewed on iPhone before this production transition.
- Historical prototypes remain outside the Adventure catalog. Production builds verify that QA modules, QA Prototype Review, and QA metadata are absent; the public-launch build also verifies that prelaunch Level Select is absent.
- The developer has physically approved all Round 13A iPhone checks, including the Level 7 visual corrections and Level 9 fit, touch selection, movement, progression, and saving.
- Round 13A established the 0.5-cell visual head-to-tail clearance rule and corrected Level 7 g23/g29; its Level 9 release had 50 arrows. The current Level 9 has 41 arrows. See [Round 13A visual-clearance report](docs/ROUND_13A_VISUAL_CLEARANCE_AND_16X16.md) and [Round 17 reconstruction](docs/ROUND_17_CAMPAIGN_RECONSTRUCTION.md).
- Round 14 added Level 10 — The Great Tangle (18×18, originally 62 arrows, now 41) and Level 11 — The Labyrinth (20×20, 75 arrows). Levels 7–11 use the static blocker-DAG certificate for the current removal-only rules; Level 11’s full contact sheet and diagnostics are in [the Round 14 preview index](docs/previews/round-14-large-grid/README.md).
- Round 16 added Levels 12–20 and the approved permanent mechanics. Round 17 updates the independent-route authoring standard and corrects countdown blocker collision feedback. Round 18 restores Levels 12, 14, and 16. Automated proof and static review do not establish physical iPhone approval of later revisions. Free Play, gates, switches, and additional chapters remain out of scope.
