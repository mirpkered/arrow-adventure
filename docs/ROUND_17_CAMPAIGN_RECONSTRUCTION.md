# Round 17 — Campaign Reconstruction and Countdown Blocker Correction

> **Historical behavior note:** this report describes the original Round 17 blocker feedback, which did not add red feedback after a countdown collision. Round 17A supersedes that policy: countdown-blocked arrows now turn red without losing a heart. See [Round 17A countdown feedback](ROUND_17A_COUNTDOWN_FEEDBACK.md).

## Outcome

Round 17 delivered two independently recoverable changes. The countdown-blocker collision correction was deployed first at source `761454228c41e6302d4545b34dc048ed5c183811`. Campaign reconstruction is partially released from `round-17/campaign-reconstruction`: Levels 5–9 have new, completely validated independent-route definitions; Levels 1–4 and 10–20 are retained unchanged. This is a partial reconstruction, not completion of the twenty-level campaign overhaul. The revised catalog is live for physical review.

All twenty level identities and order remain in the catalog. The five revised entries keep their IDs, numbers, titles, dimensions, mechanic sequence, and completion-credit compatibility. Their `contentVersion` values were incremented. Prior definitions are preserved in `docs/archive/round-17/`. Save schema v5 is unchanged.

## Countdown-blocker behavior

Countdown devices are now classified separately from remaining-arrow collisions in the shared mechanics movement result. On contact with an active countdown blocker, the arrow follows the swept path to the collision boundary and reverses. It loses no heart, receives no new red mark, does not clear a pre-existing red mark, and does not change any countdown or successful-removal state. A restrained device-number emphasis and short feedback identify the restriction. A positive counter continues to block; only a completed successful exit or absorption decrements counters. Restart restores original counts and three hearts.

The earliest collision along movement decides the result, including after portal traversal. If an arrow collision occurs before a blocker, normal arrow-collision feedback remains: one heart and red feedback. A blocker encountered first is non-penalizing. Simultaneous sampled-frame contacts retain the existing explicit arrow-priority policy. The same controller policy is used in campaign play, Mechanics Lab, and Design Lab. Tutorial text now states that touching a numbered block does not cost a heart. The correction does not change which successful removals are legal.

Regression coverage is in `tests/countdown-collision.test.ts` and browser/gameplay coverage. It includes one-heart attempts, repeated blocker contact, already-red arrows, no counter change on failure, arrow-before-blocker ordering, blocker-before-arrow ordering, post-portal outcomes, completed removals, restart, and canceled animation handling. Round 16B Design Lab and Mechanics Lab puzzle definitions are unchanged.

## Construction approach and accepted work

Round 16B’s six experiments received the developer’s physical “Better” assessment and are now the authoring reference. The five accepted campaign candidates use independent winding route families with hybrid local refinements; they do not slice a board-filling route into arrow fragments. Candidate geometry and counts were frozen in the catalog and previous definitions archived. The accepted boards trade route coverage and arrow count for the independently shaped, less lane-like route silhouettes. Metrics did not uniformly improve, and they are not a substitute for playtesting.

| Level | ID | Grid | Arrows before → after | Version | Proof for replacement | Decision |
|---:|---|---:|---:|---:|---|---|
| 1 | `first-flight-001` | 5×5 | 5 → 5 | 2 → 2 | Exact reachable-state audit | Retained |
| 2 | `first-flight-002` | 6×6 | 8 → 8 | 2 → 2 | Exact reachable-state audit | Retained |
| 3 | `first-flight-003` | 7×7 | 10 → 10 | 3 → 3 | Exact reachable-state audit | Retained |
| 4 | `first-flight-004` | 7×8 | 12 → 12 | 2 → 2 | Exact reachable-state audit | Retained |
| 5 | `first-flight-005` | 8×8 | 15 → 14 | 2 → 3 | Exact reachable-state enumeration and DAG | Revised |
| 6 | `first-flight-006` | 10×10 | 20 → 18 | 1 → 2 | Exact reachable-state enumeration and DAG | Revised |
| 7 | `first-flight-007` | 12×12 | 30 → 20 | 2 → 3 | Exact reachable-state enumeration and DAG | Revised |
| 8 | `first-flight-008` | 14×14 | 40 → 25 | 1 → 2 | Complete static blocker-DAG certificate | Revised |
| 9 | `first-flight-009` | 16×16 | 50 → 30 | 1 → 2 | Complete static blocker-DAG certificate | Revised |
| 10 | `first-flight-010` | 18×18 | 62 → 62 | 1 → 1 | Existing static blocker-DAG certificate | Retained |
| 11 | `first-flight-011` | 20×20 | 75 → 75 | 1 → 1 | Existing static blocker-DAG certificate | Retained |
| 12 | `first-flight-012` | 7×7 | 10 → 10 | 1 → 1 | Existing exact mechanic-state audit | Retained |
| 13 | `first-flight-013` | 10×10 | 20 → 20 | 1 → 1 | Existing complete monotonic-mechanics certificate | Retained |
| 14 | `first-flight-014` | 8×8 | 12 → 12 | 1 → 1 | Existing exact mechanic-state audit | Retained |
| 15 | `first-flight-015` | 12×12 | 30 → 30 | 1 → 1 | Existing complete monotonic-mechanics certificate | Retained |
| 16 | `first-flight-016` | 8×8 | 12 → 12 | 1 → 1 | Existing exact mechanic-state audit | Retained |
| 17 | `first-flight-017` | 12×12 | 30 → 30 | 1 → 1 | Existing complete monotonic-mechanics certificate | Retained |
| 18 | `first-flight-018` | 14×14 | 40 → 40 | 1 → 1 | Existing complete monotonic-mechanics certificate | Retained |
| 19 | `first-flight-019` | 16×16 | 50 → 50 | 1 → 1 | Existing complete monotonic-mechanics certificate | Retained |
| 20 | `first-flight-020` | 20×20 | 70 → 70 | 2 → 2 | Existing complete monotonic-mechanics certificate | Retained |

The list’s proof column names the applicable complete method. For retained levels, the definitions and their previously validated certificates did not change. Levels 5–7 have 84/199, 1,305/5,398, and 344/1,016 exact reachable states/transitions respectively. Levels 8 and 9 have complete DAG certificates with 52 and 73 blocker edges, six and seven initial legal moves, and simulator-replayed witnesses of 25 and 30 removals. These are graph certificates, not exhaustive state counts.

### Before/after comparison for revised levels

Measurements below come from seven deterministic legal-play policy samples, except geometric and blocker-graph measures, which are computed from the authored definitions. Sample disagreement and forced runs are diagnostics only; they do not establish human enjoyment or difficulty.

| Level | Total path length | Distinct neighbor pairs | Blocker links / DAG depth | Initial legal moves | Sampled order disagreement | Longest sampled forced run |
|---:|---:|---:|---:|---:|---:|---:|
| 5 old → new | 66 → 56.941 | 29 → 31 | 28/8 → 29/5 | 3 → 5 | .1460 → .1591 | 4 → 5 |
| 6 old → new | 101 → 66.698 | 44 → 40 | 31/4 → 33/4 | 5 → 4 | .3253 → .2527 | 4 → 3 |
| 7 old → new | 139 → 87.083 | 69 → 49 | 62/6 → 43/10 | 4 → 4 | .3229 → .1509 | 3 → 5 |
| 8 old → new | 185 → 125.539 | 100 → 58 | 95/10 → 52/6 | 9 → 6 | .2282 → .2686 | 5 → 4 |
| 9 old → new | 239 → 135.782 | 125 → 71 | 104/15 → 73/7 | 13 → 7 | .2422 → .2108 | 6 → 2 |

Additional shape comparisons (route bands use the analyzer’s fixed short ≤4, medium >4–14, long >14 path-unit cutoffs):

| Level | Arrows | Route bands: short / medium / long | Turns | Proximity-based interleaved pairs |
|---:|---:|---:|---:|---:|
| 5 old → new | 15 → 14 | 7/8/0 → 9/5/0 | 50 → 32 | 11 → 6 |
| 6 old → new | 20 → 18 | 8/12/0 → 11/7/0 | 73 → 38 | 17 → 10 |
| 7 old → new | 30 → 20 | 14/16/0 → 11/9/0 | 101 → 52 | 24 → 7 |
| 8 old → new | 40 → 25 | 17/23/0 → 11/14/0 | 138 → 76 | 36 → 7 |
| 9 old → new | 50 → 30 | 22/28/0 → 15/15/0 | 178 → 77 | 42 → 8 |

All revised boards have fewer arrows and less total path length. Route-length bands, turns, spatial coverage, individual policy traces, and device metrics are preserved in the detailed comparison JSON files. Increased whitespace is an acknowledged design tradeoff, especially for Levels 7–9. The reduced forced runs for Levels 6, 8, and 9 are encouraging diagnostics; Level 5 and 7 have longer observed runs, and Level 6/7 order-disagreement samples are lower. The accepted set should be judged as a visual-style reconstruction for developer playtesting, not a universal improvement on every dimension.

## Quality audit and visual evidence

`docs/round17-baseline-quality.json` captures all twenty original levels at source `cdb47f0ac1928eb174b7766b6df63f6e6acfa4bc`; `docs/round17-final-quality.json` captures the branch catalog after reconstruction. Each includes seven deterministic legal-play traces per level plus a complete applicable solvability result and witness. Baseline audit runtime was 226,414 ms; final audit runtime was 209,518 ms on this local Node environment. This is offline authoring time, not mobile runtime.

While checking the report, the authoring quality analyzer was corrected to use the Adventure Mode simulator for ordinary arrow-only campaign dependencies and sampled legal moves. A regression test now checks its graph against the campaign blocker audit on Levels 7 and 9 and verifies sampled traces remove every arrow. Mechanic-enabled samples continue using the shared mechanic simulator.

Static SVG assets are under [`previews/round-17-campaign-reconstruction`](previews/round-17-campaign-reconstruction/). The current and baseline contact sheets are [`campaign-current-contact-sheet.svg`](previews/round-17-campaign-reconstruction/campaign-current-contact-sheet.svg) and [`campaign-before-contact-sheet.svg`](previews/round-17-campaign-reconstruction/campaign-before-contact-sheet.svg). Per-level comparisons and ID diagrams are linked from [`preview-index.json`](previews/round-17-campaign-reconstruction/preview-index.json). Level 9’s full-board and 390×844 side-by-side comparison was directly inspected in a browser earlier in this work; it showed irregular independent route silhouettes replacing regular sliced rows, with reduced path coverage and readable phone-scale spacing. Other SVGs were generated by the same static renderer but were not directly visually inspected in this pass because local browser access was unavailable. No new campaign layout has received physical iPhone approval.

## Revisions, fingerprints, and archives

The candidate decision record contains each revised level’s prior and replacement puzzle fingerprints, prior and replacement catalog-content fingerprints, content versions, source candidate, rationale, validation result, and archive path: [`round17-candidate-decisions.json`](round17-candidate-decisions.json). Individual current-vs-previous metric reports are `round17-level-05-comparison.json` through `round17-level-09-comparison.json`. The original twenty-level catalog and per-level frozen definitions are under [`archive/round-17`](archive/round-17/).

The five replacement puzzle fingerprints (SHA-256 of the puzzle definitions) are:

| Level | Previous puzzle fingerprint | Replacement puzzle fingerprint |
|---:|---|---|
| 5 | `0889f74c4ebe063b8d864607e518ea6141fd3ca6227c32cb494e1b8f61e87381` | `feb9d145cfe08f0727d658e237bf1967c01f08f5d550c9038e91d14ab86d911d` |
| 6 | `45c271cfd0f4ee3e06861df354beae8268563ea74985da621231a5428761447e` | `2af56fb9031f790407ea8998e3a5ec398103aa0ec1826b0308fe679b7eceeb0a` |
| 7 | `9f200a0053c18a3c5a623bf2ed89f91597465dff3028495b3b8b29ee5298c5da` | `13f699441330bb080dcff0223acfdd65ad4165c55bd19c0e22d03e137d7c6608` |
| 8 | `1dd5053b4150f4a3737c28ca3532af84c0072e97394f072f0f1b75a0cf6970d8` | `03404d344cb8b287cd0ef1265acd849b4b0b571f7e2b585e081fe58c91311fbf` |
| 9 | `3dcaabc3e960b6f81a48f4c279daed071e1c862656b83245f1753fa9e78a655c` | `2331241fec22f84987e3bf0213f3b0bc1f355e3aa77362791bcbbd9fb7230ffd` |

## Attempted work not accepted

Levels 1 and 2 were screened with independent-route packing, but the generated candidates failed packing. Levels 3 and 4 were not changed. A Level 10 independent-route search with a 25-route family and five seeds ran for more than five minutes without producing a candidate and was stopped; Level 10 therefore remains intact. No replacement was established for Levels 10–20. No optional density experiment was promoted. This avoids claiming progress from a failed search or forcing weaker geometry into the catalog.

## Compatibility and release status

The campaign remains twenty contiguous levels. Levels 1–4 and 10–20 have the exact same catalog-content fingerprints as the starting baseline. The ten Mechanics Lab and six physically approved Design Lab puzzle definitions are unchanged. Save schema v5, fresh-start Continue, completion credits, and test-session isolation are unchanged. Permanent mechanics remain available without temporary lab features. QA remains paused, and temporary QA-to-production synchronization remains disabled.

The blocker correction is live from `761454228c41e6302d4545b34dc048ed5c183811`. The campaign reconstruction code commit `ecc2a3b9bf796aa85b92888b4d7bdbf87ae42bf0` was promoted with [production workflow 47199189057](https://github.com/mirpkered/arrow-adventure/actions/runs/47199189057), which passed the full test, TypeScript, five feature-flag build, artifact-isolation, deploy, and live-verification jobs. The workflow’s live verifier reported the expected source SHA, HTTP 200 page, and nine successful asset checks. The deployed prelaunch variant enables Level Select, Mechanics Lab, and Design Lab; public-launch variants exclude both labs and selector controls. QA remains paused and QA-to-production synchronization remains disabled. The correction checkpoint is `checkpoint/round-17-countdown-correction`; the starting recovery checkpoint is `checkpoint/round-17-before-campaign-reconstruction`; the reconstruction candidate is preserved at `checkpoint/round-17-campaign-reconstruction`.

## Validation and physical review

`npm test` passes all 242 tests in 33 files, and `npm run typecheck` passes. All five production flag combinations built and passed their artifact checks: prelaunch with both labs; each lab disabled independently; both labs disabled; and both lab flags requested while Level Select is disabled. Every variant retains the twenty-level permanent mechanic campaign, and all bundles exclude QA-only modules. `git diff --cached --check` passed. The five revised boards have valid integer-grid geometry and complete proof/witness results; the full-catalog audit rejects any incomplete result. Candidate generation and complete quality audits run offline; they add no puzzle-generation work at app startup.

### iPhone review order

1. In Level 14, attempt the arrow blocked by the numbered obstacle with three hearts and then one heart; check that neither attempt costs a heart or adds red feedback, and that the counter remains unchanged.
2. Trigger an ordinary arrow collision and confirm exactly one heart and red feedback remain.
3. In a portal experiment or campaign portal board, compare emergence into an active countdown blocker with emergence into a remaining arrow.
4. If an arrow is already red, hit a countdown blocker and confirm its prior red mark remains.
5. Play Levels 5–9 naturally, comparing route clarity, winding shape, removal order, touch precision, zoomed-out readability, and regional opportunities with the six approved Design Lab boards. Do not use the full solution witness unless needed.
6. Check short arrows, pinch zoom, pan/reset, pause/restart, theme, and continuation through the revised levels.

The new campaign boards have not been physically tested by the developer. Human review should focus on whether the lower route density preserves the approved independent-route feel and whether the redesigned large boards still feel substantial.
