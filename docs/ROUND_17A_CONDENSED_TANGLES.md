# Round 17A — Condensed Tangles and Continued Campaign Reconstruction

## Outcome

Round 17A implemented the approved countdown feedback policy and created a partial, recoverable campaign refinement. The active campaign has twenty levels. Levels 6–9 received bounded route additions to the physically approved Round 17 layouts; Level 10 was reconstructed as an independent-route puzzle. Level 5 remains the approved Round 17 version, and Levels 1–4 and 11–20 remain unchanged. This is not a completed twenty-level reconstruction. The five current Level 6–10 layouts have not yet received physical iPhone review.

The countdown feedback correction is already live from source `95f4cd80dff429aecd7caeb62eb66353d282553e` (workflow [47206105238](https://github.com/mirpkered/arrow-adventure/actions/runs/47206105238)). Campaign refinements in this report are a separate validated promotion milestone.

## Countdown collision behavior

The shared simulator classifies the first swept collision as either an ordinary remaining arrow or an active countdown device. The shared controller uses that typed reason to apply red feedback and heart loss separately:

| First collision | Red feedback | Heart cost |
| --- | --- | ---: |
| Remaining arrow | Yes | 1 |
| Countdown blocker | Yes | 0 |
| Remaining arrow after portal emergence | Yes | 1 |
| Countdown blocker after portal emergence | Yes | 0 |

Both failures stop at the swept collision boundary and return the arrow to its original position. A blocker attempt leaves the blocker count, other countdowns, remaining arrows, and progression unchanged. It preserves an existing red mark. Successful removals still decrement each active countdown once; only a successful exit or absorption is a removal. Restart restores three hearts, original counts, and clear red state. The shared rule applies to campaign play, Mechanics Lab, and Design Lab. The campaign tutorial receives the generic explanation from the shared mechanic-level presentation: blocked routes turn arrows red, and numbered blocks do not cost hearts.

The Round 17A regression suite covers the collision policy, red persistence, collision ordering, portal emergence, one-heart behavior, countdown integrity, and campaign/lab controller paths in `tests/countdown-collision.test.ts` and `tests/fresh-start-ui.test.ts`.

## Accepted route refinements

The physically approved Round 17 definition is the comparison baseline. Route units are measured as Euclidean path length. Occupied intersections and sampled cell coverage are separate measurements. Sampled legal-play metrics come from deterministic policies and are not exhaustive play or a human difficulty model.

| Level | Arrows | Route units | Occupied intersections | Sampled cell coverage | Openings | Dependency links / analyzer depth | Sampled order disagreement |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 6 before → after | 18 → 19 | 66.698 → 70.113 (+5.1%) | 76 → 80 | .78 → .81 | 4 → 4 | 33 / 5 → 38 / 4 | .2527 → .2946 |
| 7 before → after | 20 → 23 | 87.083 → 105.569 (+21.2%) | 93 → 112 | .6667 → .7708 | 4 → 4 | 43 / 11 → 52 / 10 | .1509 → .1363 |
| 8 before → after | 25 → 26 | 125.539 → 135.782 (+8.2%) | 129 → 139 | .6888 → .7245 | 6 → 6 | 52 / 7 → 54 / 6 | .2686 → .2324 |
| 9 before → after | 30 → 33 | 135.782 → 161.338 (+18.8%) | 143 → 167 | .5938 → .6641 | 7 → 5 | 73 / 7 → 88 / 8 | .2076 → .1876 |
| 10 before → after | 62 → 33 | 299.000 → 223.037 (−25.4%) | 361 → 220 | 1.0000 → .7284 | 5 → 7 | 237 / 43 → 103 / 16 | .0449 → .1227 |

The Level 6–9 variants locally add hooks or winding routes to the approved independent-route boards. They increase path coverage without returning to the former lane-like grids. Level 7 retains four openings and the same longest sampled forced run, though its sampled forced-move rate rises (.236 → .267). Level 8 also has a tradeoff: forced-move rate .103 → .137 and longest run 4 → 5. Level 9 decreases openings from seven to five; sampled forced-move rate changes .110 → .126 and longest run 2 → 4. These are visible interaction costs of the tighter layouts and require human review.

Level 10 is not a density increase. Its former 18×18/62-arrow Hamiltonian-slice composition occupied every intersection and had a long dependency chain. The replacement uses fifteen independently authored winding backbones plus eighteen locally added hooks. It has seven opening actions instead of five and a shorter DAG depth, while the sampled policy disagreement rises. The replacement occupies fewer intersections and uses fewer route units. It was selected for distinct route silhouettes and phone-scale readability, not because it matches the old raw-coverage score. It still needs physical review for appropriate challenge and board substance.

The quality comparisons are screening evidence rather than enjoyment claims. The dependency depth above is the quality-audit's removal-wave diagnostic; it is separate from the DAG auditor's topological rank. See [baseline density](round17a-baseline-density.json), [final 20-level audit](round17a-final-density.json), and [candidate decisions](round17a-candidate-decisions.json). The full audit took 187.755 seconds locally and used seven deterministic legal-policy samples per level; it did not enumerate those trajectories.

## Active campaign and revision fingerprints

Puzzle fingerprints are SHA-256 of the serialized puzzle definition. Versions and fingerprints for unchanged levels match the approved `b337ddead62c8a5b7558836e3e03d6b9ab8360b7` campaign baseline. Levels 6–10 deliberately increment their content versions while retaining stable campaign IDs and numbers.

| Level | Stable ID | Title | Grid | Arrows | Version | Puzzle fingerprint | Round 17A status / proof |
| ---: | --- | --- | ---: | ---: | ---: | --- | --- |
| 1 | `first-flight-001` | First Steps | 5×5 | 5 | 2 | `37cbe680ff4584bb62ce00e0b339cccfcba84b684e2067e9c785f9cc3f2d9faa` | Unchanged; exact state audit |
| 2 | `first-flight-002` | Close Quarters | 6×6 | 8 | 2 | `9d1363d47f6ab4fe8f3ac389037123f94491934739fe5c23af31bbcad6b0515e` | Unchanged; exact state audit |
| 3 | `first-flight-003` | Winding Paths | 7×7 | 10 | 3 | `fbdf1b1a9a9d0c4bf770fa3c4d998ebdcc82524a2290588b4f45375963361dd1` | Unchanged; exact state audit |
| 4 | `first-flight-004` | The Weave | 7×8 | 12 | 2 | `80ecd915ed11398c641c227aa20ccab6a72d633a3cfa0d6cc45af5fda796a66d` | Unchanged; exact state audit |
| 5 | `first-flight-005` | First Challenge | 8×8 | 14 | 3 | `feb9d145cfe08f0727d658e237bf1967c01f08f5d550c9038e91d14ab86d911d` | Approved Round 17 layout retained; exact state audit |
| 6 | `first-flight-006` | Larger Weave | 10×10 | 19 | 3 | `3c9d31aacd0655d56ab83ecdd8a81e7b123c762650b8f85bfc691be1f95f26c6` | Condensed local hook; exact 1,323-state/5,449-transition audit plus complete DAG proof |
| 7 | `first-flight-007` | The Deep Weave | 12×12 | 23 | 4 | `44f7b5a85a4d99d1ce148fcff0ca9c633c23514016cf45c920213269bdb16d07` | Three winding hooks; complete static blocker-DAG proof and witness replay |
| 8 | `first-flight-008` | Grand Weave | 14×14 | 26 | 3 | `f1447daf749d4d3c64872d3ac4959004aa9a9718c9ce0c55261fb479f212a7a2` | One winding recess route; complete static blocker-DAG proof and witness replay |
| 9 | `first-flight-009` | The Vast Weave | 16×16 | 33 | 3 | `89e5ecdcc6b6d9d294800fe98f60ed7cb8b502bded96904929385831a461b48e` | Three local winding routes; complete static blocker-DAG proof and witness replay |
| 10 | `first-flight-010` | The Great Tangle | 18×18 | 33 | 2 | `e51355adc0ed9c229a46583e6b0423c70ef35c3b83cd223c11c94bc26f3df4f8` | Fifteen backbones plus eighteen hooks; complete static blocker-DAG proof and witness replay |
| 11 | `first-flight-011` | The Labyrinth | 20×20 | 75 | 1 | `c0a0d090a1080b538e29fa5eafcf1dab7f8c906c680c34cf0c8bf920abda4036` | Unchanged; static blocker-DAG proof |
| 12 | `first-flight-012` | Into the Void | 7×7 | 10 | 1 | `203e0666acbbf2752f6503e79f87031a0be3e2e4c49384c5bc5d0a88a5bd975f` | Unchanged; exact mechanic state audit |
| 13 | `first-flight-013` | The Hungry Weave | 10×10 | 20 | 1 | `2613cd5f884da1cf15bc6b22bacbca5df482e9171279f43225bbece9d25b9d85` | Unchanged; complete monotonic mechanics certificate |
| 14 | `first-flight-014` | Against the Count | 8×8 | 12 | 1 | `287c72d4846934a6908c73b4eca12e4825205035b4a54f49f8f3be2bf66a4891` | Unchanged; exact mechanic state audit |
| 15 | `first-flight-015` | Locked Paths | 12×12 | 30 | 1 | `0452567708fe593f4574ed1919612f9d82ac434fa86827ccd804c26ed79efd3f` | Unchanged; complete monotonic mechanics certificate |
| 16 | `first-flight-016` | The Other Side | 8×8 | 12 | 1 | `e9073376e9564b0f3bf6eab9f0e3a1f1026a223d2d71d265e6a4f1724b427493` | Unchanged; exact mechanic state audit |
| 17 | `first-flight-017` | Crossroads | 12×12 | 30 | 1 | `e68c9e8c7fb1a0a0d5f21f2bef021fd3e58c2ad70906fbbc5df3f73b33548433` | Unchanged; complete monotonic mechanics certificate |
| 18 | `first-flight-018` | The Gathering | 14×14 | 40 | 1 | `e0a6b5976d9b0d6efa586f308cafcd9132d4a5d9b367725bafe0a94b2728f933` | Unchanged; complete monotonic mechanics certificate |
| 19 | `first-flight-019` | Through the Void | 16×16 | 50 | 1 | `6f00f3e8770a16ed4a0b59bf5de41d5ee6bd361bab62949071e45fa79d6b1336` | Unchanged; complete monotonic mechanics certificate |
| 20 | `first-flight-020` | The Grand Escape | 20×20 | 70 | 2 | `c2a2915407848a994ff0305ccd16496f342186473828e21c6b8f2df954fe3c51` | Unchanged; complete monotonic mechanics certificate |

Levels 1–20 remain contiguous and retain their IDs. The ten Mechanics Lab and six original Design Lab puzzle definitions are not changed. The generated archive in `docs/archive/round-17a-approved-baseline/` holds the full baseline catalog and all twenty individual previous definitions; candidate sources and failed/partial attempts are separately recorded in `docs/archive/round-17a-candidates/`.

## Visual references

The SVGs are static renderer output, not browser screenshots or physical-device evidence. The full-board and 390×844 comparisons for Levels 6–10 were generated from frozen definitions. Candidate comparisons and the 20-level contact sheets were directly inspected in a browser during this pass; no physical iPhone test was made.

* [Preview index](previews/round-17a-condensed-tangles/final/preview-index.json)
* [Previous campaign contact sheet](previews/round-17a-condensed-tangles/final/campaign-before-contact-sheet.svg)
* [Current campaign contact sheet](previews/round-17a-condensed-tangles/final/campaign-current-contact-sheet.svg)
* [Changed levels contact sheet](previews/round-17a-condensed-tangles/final/revised-levels-contact-sheet.svg)
* [Level 6 before/after: full](previews/round-17a-condensed-tangles/level-06-seed1716/level-06-before-after.svg) · [390×844](previews/round-17a-condensed-tangles/level-06-seed1716/level-06-before-after-phone-390x844.svg) · [arrow IDs](previews/round-17a-condensed-tangles/level-06-seed1716/level-06-candidate-arrow-ids.svg)
* [Level 7 before/after: full](previews/round-17a-condensed-tangles/level-07-seed1711/level-07-before-after.svg) · [390×844](previews/round-17a-condensed-tangles/level-07-seed1711/level-07-before-after-phone-390x844.svg) · [arrow IDs](previews/round-17a-condensed-tangles/level-07-seed1711/level-07-candidate-arrow-ids.svg)
* [Level 8 before/after: full](previews/round-17a-condensed-tangles/level-08-seed1718/level-08-before-after.svg) · [390×844](previews/round-17a-condensed-tangles/level-08-seed1718/level-08-before-after-phone-390x844.svg) · [arrow IDs](previews/round-17a-condensed-tangles/level-08-seed1718/level-08-candidate-arrow-ids.svg)
* [Level 9 before/after: full](previews/round-17a-condensed-tangles/level-09-seed1721/level-09-before-after.svg) · [390×844](previews/round-17a-condensed-tangles/level-09-seed1721/level-09-before-after-phone-390x844.svg) · [arrow IDs](previews/round-17a-condensed-tangles/level-09-seed1721/level-09-candidate-arrow-ids.svg)
* [Level 10 before/after: full](previews/round-17a-condensed-tangles/level-10-seed-173014/level-10-before-after.svg) · [390×844](previews/round-17a-condensed-tangles/level-10-seed-173014/level-10-before-after-phone-390x844.svg) · [arrow IDs](previews/round-17a-condensed-tangles/level-10-seed-173014/level-10-candidate-arrow-ids.svg)

## Validation, compatibility, and performance

* **Regression:** 243 tests pass across 33 files. TypeScript passes. The full campaign authoring audit covers all 20 levels; changed levels receive fresh geometry checks, a complete static blocker-DAG certificate, and simulator replay. Level 6 additionally has exact reachable-state enumeration.
* **Feature flags:** all five supported combinations passed production builds and artifact checks. Permanent campaign mechanics remain available in all variants; the all-disabled build excludes Level Select, both lab collections, and QA-only modules.
* **Persistence:** schema v5 and completion identities are unchanged. Level revisions increment content versions but retain stable IDs, so existing completion credit remains; unfinished levels start with the current definition. No board state is persisted.
* **Labs and QA:** all ten Mechanics Lab and six approved Design Lab definitions retain their baseline fingerprints. QA remains paused and temporary QA-to-production synchronization remains disabled.
* **Security:** `npm audit --json` reports zero vulnerabilities (0 informational, low, moderate, high, or critical).
* **Performance:** the 20-level offline quality audit took 187.755 seconds on the local Windows authoring environment. A single cold benchmark pass measured Level 8 geometry validation/certificate-and-replay/one move at 68.86/624.08/55.21 ms; Level 9 at 43.81/562.73/31.02 ms; Level 10 at 78.51/1,339.02/37.80 ms; and Level 11 (unchanged) at 143.65/3,646.93/2.18 ms. The one-move samples are noisy cold measurements, not p95 values. No new runtime analysis or gameplay-engine change was introduced. These are local Node measurements, not iPhone benchmarks.

The local viewport suite covers 320×568, 390×844, 430×932, and 1280×800 fit/interaction bounds. This pass generated and inspected static 390×844 comparisons for changed levels. It did not complete a live browser playthrough of each revised board. Mobile Safari play and touch selection remain for developer review.

## Physical iPhone review guide

1. Verify a countdown-blocked arrow turns red without losing a heart, first with three hearts and then with one. Repeat the attempt and check the countdown stays fixed.
2. Hit an ordinary arrow and confirm it still turns red and costs one heart. If already red, hit a numbered blocker and verify the red mark stays.
3. In a portal-enabled level, compare blocker-first and arrow-first contacts after emergence; only an arrow-first collision should cost a heart.
4. Confirm a blocker disappears only after enough successful exits or absorptions, and a previously red arrow remains in the board until tapped and removed.
5. Play Levels 6–9 against the six approved Design Lab references. Judge whether the new hooks close useful gaps, whether the independent routes still read clearly, and whether the extra forced sequences affect the feel.
6. Play Level 10 without using the witness. Evaluate whether the 18×18 board feels substantial despite its lower arrow count, whether the different backbones create a more tangled composition, and whether seven opening options are satisfying.
7. Check 320×568 fit, zoomed-out readability, short-arrow targeting, pinch zoom, pan/reset, pause/resume, restart, theme changes, and completion progression.

Do not treat the new campaign geometry as physically approved until that review is complete.

## Remaining work

Levels 1–4 and 11–20 have not been reconstructed in Round 17A; Level 5 was deliberately retained. The Level 10 architecture is promising but has lower raw occupancy than the previous board and requires human challenge review. Levels 7–9 show modest sampled forced-sequence regressions. Further large-board construction should use bounded hybrid composition and local refinement rather than retrying the failed whole-board route packing indefinitely. The next milestone should collect iPhone feedback on Levels 6–10 and then continue with Levels 1–4 or a carefully planned Level 11 candidate; do not increase the campaign beyond twenty levels.
