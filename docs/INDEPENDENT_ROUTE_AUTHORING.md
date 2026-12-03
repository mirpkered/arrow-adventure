# Independent Route Authoring

This document records the independent winding-route method physically approved on all six Round 16B Design Lab experiments and adopted as Arrow Adventure's preferred campaign authoring direction in Round 17. Round 17A adds a further goal: pack useful routes more closely while preserving the approved irregular silhouettes and mobile readability. It supplements, rather than replaces, the true-grid, collision, visual-clearance, and complete-solvability requirements in [Level Authoring](LEVEL_AUTHORING.md).

## Composition workflow

1. Choose a board footprint and the intended experience.
2. For mechanic puzzles, reserve device locations and approach/emergence corridors before route composition is finished.
3. Construct several distinct winding routes as individual arrows. Do not create a Hamiltonian board route and cut it into pieces.
4. Place medium hooks and short routes into useful recesses and neighboring spaces.
5. Orient routes to make meaningful, cross-region blocking relationships while retaining legal choices.
6. Refine promising regions locally; reject any edit that fails geometry, visual clearance, or the complete applicable proof.
7. Replay the final witness, analyze sampled legal policies, render the frozen board, inspect it, and freeze the exact definition.

Begin with several individual arrow identities and shapes. Do not start from one board-filling route and partition it. Distinct longer routes establish bends and recesses; medium and shorter routes are then authored into useful spaces between them. Use local extension to improve promising areas instead of imposing uniform occupancy. Density remains secondary to the winding, interlocking style that the developer approved physically.

Round 16B uses deterministic offline candidate and refinement tools in `scripts/authoring/round16b-*.mjs`. `round16b-design-candidates.mjs` builds independent route sets, `round16b-extend-composition.mjs` tests local additions against an existing board, and the device-placement scripts search valid countdown, portal, and combined-mechanic arrangements. `freeze-round16b-design-lab.mjs` writes the selected definitions to `src/game/designLab/content.json`. `render-round16b-design-lab.mjs` creates static views and audit records; `summarize-round16b-design-lab.mjs` extracts frozen final metrics.

The six approved boards use a generated-and-curated hybrid. Nested Tangle and Interlocking Maze were selected from seeded independent-route candidates. Branching Tangle adds locally refined routes to a seeded base. Locked Tangle reserved two separated countdown positions, then refined the route field. Portal Tangle combines a seeded route field, a separated reciprocal pair, and local additions. The Ultimate Knot reserves the combined devices while extending a 16×16 route field. Round 17 applied hybrid independent-route composition to campaign Levels 5–9; Round 17A locally condensed Levels 6–9 and rebuilt Level 10 from independent winding backbones plus local hooks after the earlier large-board search failed. No runtime generation is used.

## Design review dimensions

Review visual and logical tangling independently.

Visual review asks whether recognizable hooks and winding routes fit among other arrows, whether long and short paths share multiple regions, whether directions and turn patterns vary, and whether the whole board reads as one composition. Paths may approach but never intersect or violate the approved clearance rules.

Logical review asks whether blockers connect routes across regions, whether some removals unlock more than one opportunity, whether multiple removal choices remain available, and whether the legal opportunities move around the board. A large dependency depth or a high proximity count is not inherently desirable.

The quality audit's contact, coverage, route-shape, dependency, device, and deterministic-trajectory measures are screening evidence. Policy traces are samples, not exhaustive state exploration or a human difficulty model. The exact/static-DAG/monotonic proof remains a separate release gate. Always inspect the actual renderer output and retain the earlier definition if the candidate is weaker or unclear.

## Mechanic planning

* **Countdowns:** reserve distinct meaningful crossings during composition; record which route each obstructs and when removal count reaches zero. A count should unlock a route, not decorate an unused corner.
* **Portals:** use at most one reciprocal pair; reserve safe arrival geometry; prefer separated endpoints; validate repeated routes from each side and every exercised direction in the actual simulator.
* **Black holes:** reserve head-first approach routes, ensure collision ordering, use holes as actual destinations, and confirm successful absorption advances active countdowns exactly once.

For every final change, regenerate all analysis and previews from the frozen geometry. Do not reuse old geometry or solvability results after editing a path or device. New experiments use stable IDs and fingerprints and remain isolated from `CURATED_LEVELS` and campaign persistence.

## Round 17A: condensed independent routes

“Condense” means adding or refining authored paths in useful gaps. Do not change grid spacing, collision width, stroke width, board scale, or the hit-test radius to simulate density. First inspect local unused intersections and empty regions; then test a short hook, a route extension, or a medium winding route against the actual renderer and simulator. A route must contribute to visual cohesion or meaningful dependencies. Device approach and portal emergence clearances are reserved space, not failed packing.

The approved Level 5 composition remains unchanged. Levels 6–9 received bounded local additions to their approved geometry; Level 10 was rebuilt with fifteen independent winding backbones and eighteen local hooks after a former long-route search failed. The final Level 10 has fewer arrows and less raw occupancy than the Hamiltonian-slice baseline, but more independent route families and sampled order disagreement. Levels 1–4 and 11–20 were retained in this milestone. Candidate outcomes and tradeoffs are in [Round 17A](ROUND_17A_CONDENSED_TANGLES.md) and [candidate decisions](round17a-candidate-decisions.json).
