# Round 14 — Level Select and large-grid expansion

## Baseline and checkpoints

- Round 14 baseline production/main SHA: `d8be2d4124770ddd91fb90218f61d6fe4df213fe`.
- Production deployment verified before changes at <https://mirpkered.github.io/arrow-adventure/deployment.json>.
- Branch: `round-14/level-select-and-large-grid`.
- Checkpoint: `checkpoint/round-14-before-development` at the baseline SHA.
- Production remains the sole playtest deployment. QA is paused and `ENABLE_TEMPORARY_PRODUCTION_SYNC=false`.
- Initial active catalog: nine levels through Level 9 — The Vast Weave (16×16, 50 arrows); save schema v4 and catalog `first-flight-r4-large-grid`.

## Milestone A — Temporary Level Select

Status: deployed to production from `71580aa19651a7c7c6dec2dfd82d768f890f8dbc`; live metadata and application assets were verified.

The main menu's optional **Select Level** opens a safe-area-aware scroll list generated from `CURATED_LEVELS`. Each active catalog row shows its number, title, grid dimensions, and completion marker. No prototype/archive content is included. The entry point and direct selection both require the compile-time `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT` flag.

Selecting a level starts the real frozen puzzle as an in-memory test session. It uses normal hearts, movement, collision, red feedback, restart, zoom/pan, and settings. Test completion offers replay, another level, or title; the pause and out-of-hearts menus also offer another level and title. A refresh ends the test session.

Test runs do not save arrows, hearts, completion IDs, current level, or progress position. Continue restores the normal v4 campaign save exactly as before. Appearance and audio preferences remain ordinary settings and can still be changed during testing.

Prelaunch production explicitly sets `VITE_ENABLE_PRELAUNCH_LEVEL_SELECT: 'true'` in `.github/workflows/pages.yml`. The same workflow builds the `'false'` variant and verifies the selector/test-session strings are absent, then builds and verifies the enabled production artifact. For public launch, change the production flag to `'false'`; no manual menu-code deletion is needed. The [documented interaction walkthrough](previews/round-14/level-select-walkthrough.md) explains the flow.

The production-only workflow run [46754954769](https://github.com/mirpkered/arrow-adventure/actions/runs/46754954769) passed and deployed the exact source SHA. Live verification confirmed the page, nine application assets, and `deployment.json` returned the expected source revision and workflow run. At deployment time the full suite passed 149 tests across 22 files, TypeScript passed, and both enabled and disabled production builds passed their feature-flag and artifact-isolation checks.

## Milestone B — Level 10, 18×18

Status: implemented and under full regression validation on `round-14/18x18-and-20x20-levels`; production promotion follows only after all release checks pass.

Level 10 — **The Great Tangle** (`first-flight-010`) is authored on an 18×18 true visible grid with 62 arrows. It uses a frozen deterministic Hamiltonian weave over all 361 visible intersections, split into 62 routes at 61 verified handoffs. The accepted level has 299 arrow route units, 26 short routes (≤4 units), 34 medium routes (>4 to 14), and 2 long routes (>14). It reports 76 interleaved arrow pairs, 237 blocker links, dependency depth 44, five initial safe moves, 100% adjacent-grid coverage, and 1.0-unit minimum and median segment spacing. The measured large-gap ratio is 0.00%. The exit direction mix is 20 south, 12 west, 15 east, and 15 north.

Validation uses the complete static blocker-DAG certificate and replay through the gameplay simulator; it is not exhaustive subset enumeration. The exact state enumerator remains capped at 20 arrows. A conservative swept-route broad phase now filters distant arrows once per movement; the full collision geometry still resolves every possible contact at each deterministic animation sample. The full suite passed **153 tests across 23 files**, TypeScript passed, and the enabled prelaunch production build passed artifact checks. The disabled public-launch variant also passed, with Level Select strings excluded. `git diff --check` passed.

The local authoring benchmark (Node/Vite module run, not a browser frame-rate test) measured Level 10 geometry validation at 58 ms, cold blocker-DAG certificate plus simulator replay at 1.82 s, and one initial legal move against the full board at 4.26 ms. The broad phase retained 656 of 3,782 directed arrow pairs as possible contacts. The comparison Level 8 figures were 60 ms, 642 ms, and 2.89 ms respectively; Level 9 was 52 ms, 681 ms, and 0.40 ms. The certificate and move timings are CPU/environment dependent.

Static previews are in [docs/previews/round-14-large-grid](previews/round-14-large-grid/README.md). They are generated from frozen coordinates and use the game’s renderer dimensions and styling; the portrait assets are static renderer previews, not Safari screenshots. The preview files have not been directly visually inspected in this environment, and the level still needs physical iPhone playtesting.

## Milestone C — Level 11, 20×20

Status: not started. It remains conditional on successful Level 10 production deployment, proof scalability, and phone-scale selection quality. No 20×20 content is included in the active catalog.

## Releases

The Level Select release is live at `71580aa19651a7c7c6dec2dfd82d768f890f8dbc`. The ten-level candidate is not yet deployed. Production remains the current playtest environment; QA and the temporary synchronizer remain paused.
