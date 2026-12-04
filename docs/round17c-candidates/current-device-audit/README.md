# Round 17C fixed-route device relocation audit

This audit considered **device movement only** for the active campaign geometry of Levels 18–20. The arrow paths and orientations were frozen. No candidate passed all mechanic-interaction and complete-solvability checks, so no device relocation is proposed for integration. The active catalog and campaign fingerprints were not edited by this audit.

## Baseline

The existing three levels each pass their complete monotonic-mechanics certificate and full witness replay:

| Level | Grid / arrows | Current device spread | Baseline proof / opening choices | Witness interactions |
|---|---|---|---|---|
| 18 — The Gathering | 14×14 / 40 | All four devices are collinear; maximum device separation 3 cells; two quadrants | 40/40 witness; 9 initial legal moves | Both countdowns obstruct routes and later unlock them; 3 successful absorptions. |
| 19 — Through the Void | 16×16 / 50 | Portal P, portal Q, and hole share one boundary column in one quadrant; maximum separation 2 cells | 50/50 witness; 9 initial legal moves | Both portal endpoints are used; the hole absorbs 6 arrows, including 5 portal-assisted absorptions. |
| 20 — The Grand Escape | 20×20 / 70 | All six devices share one row; maximum separation 6 cells; two quadrants | 70/70 witness; 8 initial legal moves | Existing complete witness has 2 absorptions and the active countdown/portal layout. |

Exact active device positions, full baseline witness outcomes, and route fingerprints are in each level JSON.

## Bounded relocation search

The search enumerated device-clear interior intersections on the frozen route geometry, then narrowed them to exit-ray sites that can actually block, absorb, or accept portal entries. It required spatial distribution across multiple board quadrants, separated device positions, meaningful countdown obstruction and unlock, successful use of each hole, portal use through both endpoints, and portal-assisted absorption where a portal and hole are combined. Candidates then had to pass `validateLab`, the complete monotonic-mechanics certificate, explicit simulator witness replay, and the full in-memory `validateCuratedLevels` campaign gate.

### Level 18

There are only 14 device-clear interior intersections and 3 clear exit-ray intersections. Each of the two countdown roles and two hole roles can use only those same three sites, clustered around the current left-side corridor. No distributed device combination could be formed, so no complete-candidate proof or catalog gate was attempted.

### Level 19

The search found 30 separated portal-pair placements and 12 portal-emergence-aware hole bundles. A bounded search produced four distributed portal-plus-hole configurations; all four monotonic certificates deadlocked with 8–11 arrows remaining. A separate set of 19 complete certificates for other separated pair/hole candidates used both portal endpoints and produced absorptions, but none produced a portal-assisted absorption. No candidate reached the catalog gate.

### Level 20

The search found 15 device-clear exit-ray sites per countdown and hole role, 31 distributed portal-pair positions, and 746 sampled combinations spanning three quadrants. All 30 full monotonic certificate attempts failed to find a legal continuation after approximately 32 removals, with 38 arrows still remaining. No candidate reached the mechanic or catalog gate.

These outcomes indicate that the current arrow exits and swept routes constrain the useful device rays. Moving the devices independently can create a more distributed map, but the complete route system then deadlocks. A future attempt should revise route geometry together with device placement rather than move devices alone.

## Artifacts

- [Level 18 baseline and device-site audit](./level-18.json)
- [Level 19 baseline and rejected placement evidence](./level-19.json)
- [Level 20 baseline and rejected placement evidence](./level-20.json)
- [Cross-level search summary](./summary.json)
- [Deterministic search script](./search-device-relocations.mjs)

The audit changed no route geometry, lab definitions, campaign content, or production files. No candidate was accepted, so no new content version or production fingerprint is proposed.
