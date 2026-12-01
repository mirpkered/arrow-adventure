# Round 14 — Level Select and large-grid expansion

## Baseline and checkpoints

- Round 14 baseline production/main SHA: `d8be2d4124770ddd91fb90218f61d6fe4df213fe`.
- Production deployment verified before changes at <https://mirpkered.github.io/arrow-adventure/deployment.json>.
- Branch: `round-14/level-select-and-large-grid`.
- Checkpoint: `checkpoint/round-14-before-development` at the baseline SHA.
- Production remains the sole playtest deployment. QA is paused and `ENABLE_TEMPORARY_PRODUCTION_SYNC=false`.
- Initial active catalog: nine levels through Level 9 — The Vast Weave (16×16, 50 arrows); save schema v4 and catalog `first-flight-r4-large-grid`.

## Milestone A — Temporary Level Select

Status: implemented and locally validated; production release pending.

The main menu's optional **Select Level** opens a safe-area-aware scroll list generated from `CURATED_LEVELS`. Each active catalog row shows its number, title, grid dimensions, and completion marker. No prototype/archive content is included. The entry point and direct selection both require the compile-time `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT` flag.

Selecting a level starts the real frozen puzzle as an in-memory test session. It uses normal hearts, movement, collision, red feedback, restart, zoom/pan, and settings. Test completion offers replay, another level, or title; the pause and out-of-hearts menus also offer another level and title. A refresh ends the test session.

Test runs do not save arrows, hearts, completion IDs, current level, or progress position. Continue restores the normal v4 campaign save exactly as before. Appearance and audio preferences remain ordinary settings and can still be changed during testing.

Prelaunch production explicitly sets `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT: 'true'` in `.github/workflows/pages.yml`. The same workflow builds the `'false'` variant and verifies the selector/test-session strings are absent, then builds and verifies the enabled production artifact. For public launch, change the production flag to `'false'`; no manual menu-code deletion is needed. The [documented interaction walkthrough](previews/round-14/level-select-walkthrough.md) explains the flow.

Local validation to date: 148 tests across 22 files passed before the final style regression was added; the selector/title/release focused set then passed 9 tests, TypeScript passed, and both enabled and disabled production builds passed their feature-flag and production-artifact checks. The full release workflow will rerun the final suite before deployment.

## Milestone B — Level 10, 18×18

Status: not started.

## Milestone C — Level 11, 20×20

Status: not started; conditional on Level 10, proof scalability, and phone-scale selection quality.

## Releases

No Round 14 changes have been deployed yet. The latest live production release remains source `d8be2d4124770ddd91fb90218f61d6fe4df213fe`.
