# Round 14 — Level Select and large-grid expansion

## Baseline and checkpoints

- Round 14 baseline production/main SHA: `d8be2d4124770ddd91fb90218f61d6fe4df213fe`.
- Production deployment verified before changes at <https://mirpkered.github.io/arrow-adventure/deployment.json>.
- Branches: `round-14/level-select-and-large-grid`, `round-14/18x18-and-20x20-levels`, and `round-14/20x20-level11`.
- Checkpoints: `checkpoint/round-14-before-development` at the baseline SHA; `checkpoint/round-14-before-level-10` at the Level Select release; `checkpoint/round-14-level10-production` at the verified Level 10 release; `checkpoint/round-14-level11-production` at the verified Level 11 release.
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

Status: deployed to production from `d4909702f9755aa72229f5ddb3fa74fcc55ab97d`; Actions run 46765325719 passed and live verification confirmed the source SHA, page, and nine assets.

Level 10 — **The Great Tangle** (`first-flight-010`) is authored on an 18×18 true visible grid with 62 arrows. It uses a frozen deterministic Hamiltonian weave over all 361 visible intersections, split into 62 routes at 61 verified handoffs. The accepted level has 299 arrow route units, 26 short routes (≤4 units), 34 medium routes (>4 to 14), and 2 long routes (>14). It reports 76 interleaved arrow pairs, 237 blocker links, dependency depth 44, five initial safe moves, 100% adjacent-grid coverage, and 1.0-unit minimum and median segment spacing. The measured large-gap ratio is 0.00%. The exit direction mix is 20 south, 12 west, 15 east, and 15 north.

Validation uses the complete static blocker-DAG certificate and replay through the gameplay simulator; it is not exhaustive subset enumeration. The exact state enumerator remains capped at 20 arrows. A conservative swept-route broad phase now filters distant arrows once per movement; the full collision geometry still resolves every possible contact at each deterministic animation sample. The full suite passed **153 tests across 23 files**, TypeScript passed, and the enabled prelaunch production build passed artifact checks. The disabled public-launch variant also passed, with Level Select strings excluded. `git diff --check` passed.

The local authoring benchmark (Node/Vite module run, not a browser frame-rate test) measured Level 10 geometry validation at 58 ms, cold blocker-DAG certificate plus simulator replay at 1.82 s, and one initial legal move against the full board at 4.26 ms. The broad phase retained 656 of 3,782 directed arrow pairs as possible contacts. The comparison Level 8 figures were 60 ms, 642 ms, and 2.89 ms respectively; Level 9 was 52 ms, 681 ms, and 0.40 ms. The certificate and move timings are CPU/environment dependent.

Static previews are in [docs/previews/round-14-large-grid](previews/round-14-large-grid/README.md). They are generated from frozen coordinates and use the game’s renderer dimensions and styling; the portrait assets are static renderer previews, not Safari screenshots. The preview files have not been directly visually inspected in this environment, and the level still needs physical iPhone playtesting.

## Milestone C — Level 11, 20×20

Status: deployed to production from source `5339661bdc3b985f1399828863e7528193b08c8c`; [Pages workflow run 46768297805](https://github.com/mirpkered/arrow-adventure/actions/runs/46768297805) passed, and the live deployment metadata, page, and nine assets verified against that SHA. A recoverable checkpoint is at `checkpoint/round-14-level11-production`.

Level 11 — **The Labyrinth** (`first-flight-011`) is a 20×20 true-grid board with 75 arrows. Its Hamiltonian composition assigns each of the 441 visible intersections once. It has 366 route units: 32 short paths (≤4), 40 medium (>4 to 14), and 3 long (>14). It reports 91 interleaved pairs, 1,404 close segment contacts, 325 blocker links, depth 49, 6 opening moves, 98.36% adjacent-grid coverage, and 0% sampled large-gap area. The routes point south 20, north 21, west 13, and east 21 times. The blocker graph is acyclic; the full gameplay simulator replayed all 75 removals. This is a complete static blocker-DAG certificate, not exact subset enumeration.

Benchmark in the same local Node/Vite authoring process: geometry validation 92 ms; cold graph certificate and full replay 4.42 s; initial move check against all remaining arrows 3.93 ms; broad phase retained 826 of 5,550 directed pairs for exact collision sampling. These CPU-dependent numbers are not browser frame-rate results. Phone-sized fit and every route-segment midpoint selection are covered by automated tests at 320×568, 390×844, 430×932, and desktop sizes. The [Level 11 preview set](previews/round-14-large-grid/README.md) is static renderer output, not Safari captures; physical iPhone testing remains outstanding.

The release passed 157 automated tests across 24 files, TypeScript, both enabled and disabled production builds, and production artifact checks. The in-app browser security policy blocked opening the local SVG preview, so the Level 11 static render was not visually inspected here. Its fit and touch mapping were checked by tests; physical iPhone review remains outstanding.

## Releases

Level Select is live at `71580aa19651a7c7c6dec2dfd82d768f890f8dbc`; Level 10 is live at `d4909702f9755aa72229f5ddb3fa74fcc55ab97d`; Level 11 is live at `5339661bdc3b985f1399828863e7528193b08c8c`. The latest live SHA and workflow are available at <https://mirpkered.github.io/arrow-adventure/deployment.json>. Production remains the current playtest environment; QA and the temporary synchronizer remain paused.
