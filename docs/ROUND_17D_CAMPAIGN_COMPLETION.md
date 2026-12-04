# Round 17D — Campaign Completion

## Outcome

Round 17D delivered three new playable mechanic-introduction geometries: Levels 12, 14, and 16. Each keeps its stable campaign ID, advances content version 1 to 2, passes its complete applicable solvability check, and has a simulator-replayed witness. Levels 5–10 remained byte-for-byte frozen at the puzzle geometry level; Level 17’s approved portal positions remain unchanged.

This is a **partial campaign reconstruction**, not completion of all Round 17D objectives. Levels 11, 13, 15, and 17–20 were not replaced. Fresh Level 13 and Level 15 candidates passed mathematical proof but were rejected after static phone-scale review because their compositions left conspicuous empty space. A bounded Level 11 manual-hybrid attempt did not produce a candidate. Levels 18–20 were not reconstructed in this pass.

The production release is verified against the containing `main` commit and its Pages workflow run. New geometry awaits incremental physical review; the static previews below are not device playtests.

## Starting state and preservation

- Starting production and `origin/main`: `6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8`.
- Development branch: `round-17d/campaign-completion`.
- Recovery refs: `checkpoint/round-17d-before-campaign-completion` and tag of the same name.
- Campaign remains twenty contiguous levels with their original stable IDs and numbers.
- Save schema remains v5; no progression or gameplay code changed.
- Levels 5–10 retain their starting definitions. Levels 5–7 retain their physical approvals; Levels 8–10 retain the Round 17C “Just right” geometry.
- Level 17 portal positions remain P=(2,6) and Q=(10,12).
- The ten Mechanics Lab and six approved Design Lab definitions remain unchanged.
- QA remains paused and production synchronization remains disabled.

## New playable geometry

| Level | Before → after | Construction and verified mechanic interaction | Geometry fingerprint | Status |
|---|---|---|---|---|
| 12 — Into the Void | 7×7, 10 → 9 arrows; v1 → v2 | Manually authored black-hole approach backbone, then independently packed routes. The backbone is absorbed head-first at the reserved hole. | `80f87c83594d3c89fc548f206f505dc20441a6e55e0c3fc5aed61ff2e778c5ac` | Integrated; physical review pending |
| 14 — Against the Count | 8×8, 12 → 8 arrows; v1 → v2 | Countdown position and blocked route authored first; surrounding routes packed while preserving the witness. The route is blocked by count 3 and becomes clear after three successful removals. Tutorial text describes the approved no-heart-loss behavior. | `642789920b52bbcc52c5ffc6938f6318618a3d6cca01961e2562160746eb5775` | Integrated; physical review pending |
| 16 — The Other Side | 8×8, 12 → 8 arrows; v1 → v2 | One reciprocal pair at P=(3,1), Q=(6,6), with a manually authored portal-seeking route and independently packed neighbors. One arrow uses the pair in the complete witness. | `93c163d2273604f75ccd484aa9dca174247eac3efa55e5049e9f2c0a4653a32f` | Integrated; physical review pending |

These new compositions are substantially less occupied by the current automated cell-coverage measure than their older definitions. The intent was to give the mechanic introductions independent route relationships and clearer device-first composition; whether that tradeoff is better is a physical design question. The measured comparison is recorded without presenting higher occupancy as proof of better puzzle design:

| Level | Cell coverage before → after | Occupied intersections before → after | Largest empty cell region before → after | Dependency links before → after |
|---|---:|---:|---:|---:|
| 12 | 71.4% → 51.0% | 59 → 40 | 6 → 7 | 12 → 8 |
| 14 | 65.6% → 28.1% | 73 → 31 | 8 → 44 | 12 → 3 |
| 16 | 64.1% → 35.9% | 69 → 35 | 12 → 29 | 11 → 5 |

Levels 14 and 16 are intentionally simpler introductions, but their measured space reduction is material. If the developer considers them too sparse or too easy, the archived starting definitions remain recoverable and the next revision should add routes locally around the existing device-first interactions.

## Candidate decisions and remaining content

### Not promoted

- **Level 13 — The Hungry Weave:** the first 10×10 candidate had 8 arrows, two successful absorption routes, 5 dependency edges, 31% cell coverage, and a largest empty region of 57 cells. It passed its monotonic-mechanics certificate but was rejected after the rendered preview showed excessive open space. A later bounded local-repack candidate preserved those 8 core routes and added 2 short routes; it passed the full catalog gate and complete mechanics certificate, raising coverage to 37% and dependency edges to 7, while reducing the largest empty region to 51 cells. This modest gain remains an offline candidate because the remaining gap is large and that variant has not had visual review. Larger 15-route and 12-route whole-board packs and a subsequent two-route local addition failed bounded witness-preserving construction. The original 20-arrow definition remains active.
- **Level 15 — Locked Paths:** the 12×12 candidate had 18 arrows, countdown stages at 3 and 4 removals, 11 dependency edges, and a complete monotonic certificate. Its rendered layout still looked scattered with a largest empty region of 74 cells, so the original 30-arrow definition with stages 5 and 12 remains active.
- **Level 11 — The Labyrinth:** a bounded hybrid attempt started from three manual winding backbones and attempted to pack 17 witness-preserving routes. It did not yield a candidate; the current 75-arrow version remains active.
- **Level 17 — Crossroads:** the existing arrows were visually reviewed with the approved portal positions retained. The 30-arrow board has 63.2% measured cell coverage, 69 dependency links, depth 9, and 14 interleaved pairs. The static phone render still has a rectilinear texture worth revisiting, but no superior fully validated alternative was produced, so the approved device placement and current geometry remain intact.
- **Levels 18–20:** no new device-first compositions were completed. Their existing complete proofs and definitions remain intact.

The Level 13 and Level 15 candidates and their proofs/previews are preserved under `docs/round17d-candidates/` and `docs/previews/round-17d-campaign-completion/`; they are not active campaign content or new lab entries. The validated 10-arrow Level 13 local-repack candidate is also archived there, with its bounded attempt log and reproducible offline authoring script. It has not been visually reviewed or published.

## Campaign status

All proofs below were rerun against the final catalog and complete witnesses were replayed through the applicable simulator. “Retained” means the starting puzzle definition remains active; it does not claim that the puzzle was newly authored or physically reapproved in this round.

| # | Stable ID | Title | Grid / arrows | Version | Mechanics | Round 17D disposition | Complete proof |
|---:|---|---|---:|---:|---|---|---|
| 1 | `first-flight-001` | First Steps | 5×5 / 5 | 2 | — | Retained after review | Static blocker DAG |
| 2 | `first-flight-002` | Close Quarters | 6×6 / 8 | 2 | — | Retained after review | Static blocker DAG |
| 3 | `first-flight-003` | Winding Paths | 7×7 / 10 | 3 | — | Retained after review | Static blocker DAG |
| 4 | `first-flight-004` | The Weave | 7×8 / 12 | 2 | — | Retained after review | Static blocker DAG |
| 5 | `first-flight-005` | First Challenge | 8×8 / 14 | 3 | — | Physically approved; frozen | Static blocker DAG |
| 6 | `first-flight-006` | Larger Weave | 10×10 / 19 | 3 | — | Physically approved; frozen | Static blocker DAG |
| 7 | `first-flight-007` | The Deep Weave | 12×12 / 23 | 4 | — | Physically approved; frozen | Static blocker DAG |
| 8 | `first-flight-008` | Grand Weave | 14×14 / 34 | 5 | — | Round 17C approved; frozen | Static blocker DAG |
| 9 | `first-flight-009` | The Vast Weave | 16×16 / 41 | 5 | — | Round 17C approved; frozen | Static blocker DAG |
| 10 | `first-flight-010` | The Great Tangle | 18×18 / 41 | 4 | — | Round 17C approved; frozen | Static blocker DAG |
| 11 | `first-flight-011` | The Labyrinth | 20×20 / 75 | 1 | — | Retained; reconstruction attempt unresolved | Static blocker DAG |
| 12 | `first-flight-012` | Into the Void | 7×7 / 9 | 2 | Black hole | New geometry; review pending | Exact reachable-state audit |
| 13 | `first-flight-013` | The Hungry Weave | 10×10 / 20 | 1 | Black holes | Starting geometry retained; candidate rejected | Monotonic-mechanics certificate |
| 14 | `first-flight-014` | Against the Count | 8×8 / 8 | 2 | Countdown blocker | New geometry; review pending | Exact reachable-state audit |
| 15 | `first-flight-015` | Locked Paths | 12×12 / 30 | 1 | Countdown blockers | Starting geometry retained; candidate rejected | Monotonic-mechanics certificate |
| 16 | `first-flight-016` | The Other Side | 8×8 / 8 | 2 | One portal pair | New geometry; review pending | Exact reachable-state audit |
| 17 | `first-flight-017` | Crossroads | 12×12 / 30 | 2 | One portal pair | Approved portal positions retained; no arrow edit | Monotonic-mechanics certificate |
| 18 | `first-flight-018` | The Gathering | 14×14 / 40 | 1 | Countdown blockers, black holes | Not reconstructed | Monotonic-mechanics certificate |
| 19 | `first-flight-019` | Through the Void | 16×16 / 50 | 1 | Portal, black hole | Not reconstructed | Monotonic-mechanics certificate |
| 20 | `first-flight-020` | The Grand Escape | 20×20 / 70 | 2 | Countdown blockers, portal, black holes | Not reconstructed | Monotonic-mechanics certificate |

## Validation and compatibility

- Automated suite: **262 passing tests across 35 files**.
- TypeScript: `npm run typecheck` passed.
- Final campaign audit: all 20 entries passed geometry validation, applicable complete proof, and full witness replay.
- Five build configurations passed: public-launch with all temporary flags off; prelaunch with all enabled; Mechanics Lab independently disabled; Design Lab independently disabled; labs requested with Level Select disabled.
- Artifact checks confirmed public-launch retains 20 campaign levels and permanent countdown, portal, and black-hole mechanics while excluding Level Select, both labs, and QA modules.
- Stable IDs, campaign count, schema v5, saved completion credit behavior, and all lab definitions are covered by regression tests and remain unchanged.
- Countdown collision, portal traversal, and black-hole gameplay implementations were not changed.
- No workflow or dependency changes were made. QA was not activated.

## Visual references

Static actual-renderer comparisons and device/arrow-ID views are in [the Round 17D preview directory](previews/round-17d-campaign-completion/). Phone-scale before/after renders include Levels 12, 14, and 16; the directory also contains rejected candidate views for Levels 13 and 15 and a Level 17 portal-placement review render. The before/after images and the Level 17 review were directly inspected as static images. No browser gameplay session or physical-device test is claimed.

Audit data:

- [Starting geometry and quality](round17d-baseline-quality.json)
- [Final geometry, quality, proofs, and witnesses](round17d-final-quality.json)
- [Campaign status](round17d-campaign-status.json)
- [Candidate decisions and rejected alternatives](round17d-candidate-decisions.json)
- [Archived starting campaign catalog](archive/round-17d-before-campaign-completion/adventure-catalog.json)

## Incremental physical review checklist

Please play only the newly changed levels:

1. **Level 12:** Is the black-hole approach understandable? Do the independent routes make a satisfying small tangle, and is the remaining open space acceptable?
2. **Level 14:** Does the numbered blocker make its purpose clear? After three successful removals, does the obstructed route read as newly available? Is this introduction too sparse or too simple?
3. **Level 16:** Are the separated portal endpoints easy to understand and select? Does the single authored portal route make the portal introduction clear without overwhelming the board?

Levels 5–10 and the previously approved collision and movement behaviors do not need to be retested for this release.

## Remaining Round 17D work

The campaign is not complete. Highest-priority remaining work is a better Level 11 hybrid construction, a denser Level 13 and Level 15 device-first composition, a measured decision on whether Level 17’s rectilinear arrows merit replacement while keeping its approved portals, and device-first reconstructions of Levels 18–20. The next round should build these in validated stages and retain each level’s existing definition until a superior complete candidate is ready.
