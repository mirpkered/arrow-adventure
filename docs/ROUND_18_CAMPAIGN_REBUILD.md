# Round 18 — Controlled Diagonals and Weave-First Campaign

## Outcome

Round 18 is a partial release. It restores the denser archived layouts for Levels 12, 14, and 16 after the Round 17D replacements were rejected as spaced out and insufficiently woven. The restored layouts are exact historical geometry, versioned as new catalog content; they are **not** represented as fresh Round 18 compositions or as physically approved. Levels 1–11, 13, 15, and 17–20 remain unchanged. The campaign still has twenty permanent levels.

The three restorations return the mechanic introductions to compact, orthogonal route arrangements. All three pass full campaign validation, exact reachable-state audits, and complete witness replay. The release does not change gameplay, save schema v5, campaign IDs, lab definitions, or feature flags. New definitions await incremental iPhone review.

## Baseline and recovery

- Production baseline: `cd075c70cdfa4a564598928c73a6ae6865ca4d57`.
- Round 17D development baseline: `e4e076788f7de22e8ddab2aa44a40d3e45ad17cc`.
- Round 18 branch: `round-18/controlled-diagonals-campaign-rebuild`.
- Recovery checkpoint: `checkpoint/round-18-before-campaign-rebuild` and the same-named tag.
- The original Round 18-start campaign, both lab collections, Round 17D report, approval record, and per-level fingerprints are preserved in [the Round 18 archive](archive/round-18-original-campaign/).
- Starting and final static renderer previews are in [the preview collection](previews/round-18-controlled-diagonals/).

## Candidate decisions

| Level | Starting Round 17D | Round 18 candidate | Decision |
|---:|---|---|---|
| 12 — Into the Void | 7×7, 9 arrows, v2 | 7×7, 10 arrows, v3; restored pre-17D geometry | Integrated as a historical restoration after exact audit and full-catalog gate. The arrow routes produce two witnessed absorptions. |
| 14 — Against the Count | 8×8, 8 arrows, v2 | 8×8, 12 arrows, v3; restored pre-17D geometry | Integrated as a historical restoration after exact audit and full-catalog gate. The count-3 route is blocked by its numbered block and later clears through successful removals. |
| 16 — The Other Side | 8×8, 8 arrows, v2 | 8×8, 12 arrows, v3; restored pre-17D geometry | Integrated as a historical restoration after exact audit and full-catalog gate. The witness traverses both endpoints of the reciprocal pair. |

The previous definitions' geometry fingerprints were respectively `80f87c83594d3c89fc548f206f505dc20441a6e55e0c3fc5aed61ff2e778c5ac`, `642789920b52bbcc52c5ffc6938f6318618a3d6cca01961e2562160746eb5775`, and `93c163d2273604f75ccd484aa9dca174247eac3efa55e5049e9f2c0a4653a32f`. The restored geometry fingerprints are `203e0666acbbf2752f6503e79f87031a0be3e2e4c49384c5bc5d0a88a5bd975f`, `287c72d4846934a6908c73b4eca12e4825205035b4a54f49f8f3be2bf66a4891`, and `e9073376e9564b0f3bf6eab9f0e3a1f1026a223d2d71d265e6a4f1724b427493`.

### Measured changes

| Level | Arrows | Route units | Occupied intersections | Cell coverage | Largest empty region | Diagonal sections | Distinct neighboring pairs |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 12 | 9 → 10 | 36.385 → 49 | 40 → 59 | 51.02% → 71.43% | 7 → 6 | 11 → 0 | 12 → 15 |
| 14 | 8 → 12 | 25.485 → 61 | 31 → 73 | 28.13% → 65.63% | 44 → 8 | 6 → 0 | 9 → 23 |
| 16 | 8 → 12 | 31.142 → 57 | 35 → 69 | 35.94% → 64.06% | 29 → 12 | 8 → 0 | 8 → 20 |

These measurements support the restoration decision but do not prove enjoyment. For these specific introductions the previous replacement had larger open regions and fewer distinct route neighbors; Round 18 restores historically denser orthogonal layouts. The diagnostic is descriptive, not a directional quota or a human-quality score.

## Construction and tooling

The Round 18 diagnostic counts maximal uninterrupted same-compass diagonal runs separately from diagonal unit segments and Euclidean length. The provisional candidate ceilings use the larger grid dimension: 2 sections through 6×6, 4 through 8×8, 8 through 12×12, 12 through 16×16, and 16 through 20×20. The measure is an authoring guidepost and is not retroactively applied as a validity condition to archived or approved boards.

The weave diagnostic reports close segment neighbor pairs, bend-associated contacts, repeated contacts at separate locations, simple orthogonal U-pockets, nested path samples, connected neighbor components, and isolated routes. Its limitations are recorded in the JSON output. It does not equate proximity, pocket detection, or route complexity with a satisfying puzzle.

Two bounded orthogonal device-first packing searches did not produce candidates for Levels 12 and 16 within the attempt budget. The Level 14 search produced a complete 10-arrow candidate and passed mathematical checks, but its diagnostics showed fewer neighbor pairs and contacts than the restored 12-arrow layout (16 pairs/69 close contacts versus 23/119). It was retained offline rather than promoted. The attempts are recorded in `docs/round18-candidates/`.

This round did **not** complete fresh hand-hybrid compositions for Levels 12–16 or a campaign-wide rebuild. The production changes are narrowly scoped restorations. A new route-construction system has not yet been demonstrated at campaign scale.

## Validation and compatibility

- Full `validateCuratedLevels` catalog gate passed for all twenty entries.
- Levels 12, 14, and 16 passed exact reachable-state enumeration with respectively 68, 103, and 286 explored states; each complete witness was replayed through the mechanic simulator.
- Level 12 witness replay includes two head-first absorptions.
- Level 14 preserves the count-3 countdown interaction.
- Level 16 witness traverses portal endpoint P and endpoint Q.
- The full campaign audit and per-level proof/replay summaries are in [the final quality record](round18-final-quality.json) and [campaign status](round18-campaign-status.json).
- All twenty stable IDs remain in place. Levels 5–10 are byte-for-byte unchanged at the geometry level.
- Ten Mechanics Lab and six Design Lab definitions match their archived fingerprints.
- Save schema v5 and completion-credit semantics remain unchanged.
- No gameplay or movement code changed. QA remains paused and production synchronization remains disabled.

### Release checks

- Complete automated suite: **283 tests passed across 37 files**.
- TypeScript: `npm run typecheck` passed.
- Five production flag builds passed: all temporary features disabled; all enabled; Mechanics Lab independently disabled; Design Lab independently disabled; and labs requested with Level Select disabled.
- Artifact checks confirmed the public build contains twenty permanent levels and all permanent mechanics while excluding the selector and both temporary labs.
- Full `npm audit --audit-level=low`: **zero vulnerabilities**.
- The live pre-release baseline was checked from cache-busted `deployment.json`: source `cd075c70cdfa4a564598928c73a6ae6865ca4d57`, workflow [47389633356](https://github.com/mirpkered/arrow-adventure/actions/runs/47389633356).
- The exact complete campaign proofs and witness replays are recorded in the final-quality JSON. Proofs used static blocker-DAG validation for Levels 1–11, exact reachable-state enumeration for Levels 12, 14, and 16, and complete monotonic-mechanics certificates for the remaining mechanic boards.
- Static SVG previews were generated from the frozen baseline and final definitions. They were not directly inspected in this environment, and no physical-device testing is claimed.

## Campaign disposition

| Levels | Round 18 disposition | Status |
|---|---|---|
| 1–4 | Retained after prior introductory review; no Round 18 replacement | Unchanged |
| 5–10 | Preserved as previously approved reference definitions | Unchanged |
| 11 | Existing 20×20 / 75-arrow board retained; one bounded orthogonal hybrid search failed | Unchanged; reconstruction unresolved |
| 12 | Restored denser archived 7×7 / 10-arrow composition | Changed; awaits physical review |
| 13 | Existing 10×10 / 20-arrow board retained; Round 17D sparse variants remain rejected | Unchanged; fresh reconstruction unresolved |
| 14 | Restored denser archived 8×8 / 12-arrow composition | Changed; awaits physical review |
| 15 | Existing 12×12 / 30-arrow board retained after the available candidate was judged weaker | Unchanged; fresh reconstruction unresolved |
| 16 | Restored denser archived 8×8 / 12-arrow composition | Changed; awaits physical review |
| 17–20 | Existing definitions retained; Level 17's approved portal locations remain untouched | Unchanged; fresh reconstruction unresolved |

Only Levels 12, 14, and 16 have new active definitions in this release. The campaign-wide replacement objective is incomplete. No physical approval is claimed for the restored layouts.

The bounded Level 11 attempt used a new unconstrained orthogonal route-growth configuration without the three fixed backbones that failed in Round 17D. It made no candidate. The attempt took 25.6 seconds on desktop Node; that is an offline authoring measurement, not mobile performance. The previously successful 75-arrow board reports 82% cell coverage, 189 close-neighbor pairs, and one connected neighbor component, so it remains a defensible fallback while a better authored alternative is developed.

## Physical review

Please review only the changed puzzle content:

1. **Level 12:** Does the compact route field read as a tangle around the black hole? Are the two absorption opportunities understandable?
2. **Level 14:** Does the count-3 blocker and its obstructed route read clearly within the denser board? Does the route become an understandable opportunity after the countdown clears?
3. **Level 16:** Are the portal endpoints understandable, and does the denser composition make portal traversal feel connected to the puzzle?

No new gameplay behavior is included, so the previously approved collision, movement, portal, black-hole, progression, zoom, and pan checks do not need repeating.

## Remaining work

The campaign-wide Round 18 goal remains incomplete. Levels 1–11, 13, 15, and 17–20 were not reconstructed in this pass. The bounded orthogonal route packer failed to place the requested sets for Levels 12 and 16; no claim is made that it scales. No physical approval is claimed for the restored Level 12, 14, or 16 definitions. Future work should use manually authored route backbones and locally validated gap filling, beginning with the remaining mechanic introductions and combined-mechanic boards.
