# Independent Route Authoring

This document records the independent winding-route method physically approved on all six Round 16B Design Lab experiments and adopted as Arrow Adventure's preferred campaign authoring direction in Round 17. Round 17A adds a further goal: pack useful routes more closely while preserving the approved irregular silhouettes and mobile readability. It supplements, rather than replaces, the true-grid, collision, visual-clearance, and complete-solvability requirements in [Level Authoring](LEVEL_AUTHORING.md).

Round 17B adds the developer's clarification that space should lead route shape: maintain a natural overall balance without favoring horizontal, vertical, or diagonal geometry. Straight arrows are valid packing tools; diagonals remain fully supported. Do not set quotas for directions or turns, and do not mistake Euclidean diagonal length for occupied space. Evaluate usable intersections, cell coverage, connected empty regions, route neighbors and the actual rendered composition. Levels 5–7 are frozen physical references; the Round 17B replacements for Levels 8–10 await physical review.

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

The six approved boards use a generated-and-curated hybrid. Nested Tangle and Interlocking Maze were selected from seeded independent-route candidates. Branching Tangle adds locally refined routes to a seeded base. Locked Tangle reserved two separated countdown positions, then refined the route field. Portal Tangle combines a seeded route field, a separated reciprocal pair, and local additions. The Ultimate Knot reserves the combined devices while extending a 16×16 route field. Round 17 applied hybrid independent-route composition to campaign Levels 5–9. Round 17A's Level 10 reconstruction was physically rejected. Round 17B uses bounded space-first additions and orientation refinement for Levels 8–10; the candidates are mathematically validated but remain pending physical approval. No runtime generation is used.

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

## Round 17B: space first, balanced shapes

The authoring question is how an arrow serves its local space and the whole board. Do not set quotas for horizontal, vertical, or diagonal segments. A straight arrow is a useful component; a diagonal is also useful when it fits a gap or connects relationships. Independently wound routes remain the composition's backbone, with straight, hooked, medium, and short routes fitted into the available spaces. Direction distributions are descriptive only.

Round 17A's source review found two confirmed authoring biases: `multiRegionWeave.ts` proposed turns preferentially and added a turn-count bonus, and `round16b-extend-composition.mjs` added `routeTurns(path) * .45` to its local score. The orientation ranker also included exit-heading entropy in its sort score. Those preferences have been removed from the revised generators/rankers. The source did not directly award diagonal segments. That distinction matters: rejected levels had roughly 46–49% diagonal segment counts, but a direction ratio alone does not explain whether a board feels sparse or unbalanced.

Use `proposeSpaceFirstRoutes` to obtain bounded, deterministic straight, hooked, winding, and mixed-shape alternatives. Compare candidate insertions through `analyzeSpaceFirstComposition`: occupied intersections, cell coverage, connected empty regions, adjacent clear space, route lengths, segment-direction descriptions, and reserved device cells are reported separately. `scoreSpaceFirstContribution` uses usable cell coverage, gap reduction, and neighboring arrows; it does not score direction, turns, or raw dependency-link counts. A candidate must still create a meaningful relationship and pass full geometry validation and the complete applicable solvability audit. The tool is an offline proposal aid, not runtime generation or a substitute for whole-board visual review.

Round 17B formalizes **space first**: evaluate straight, hooked, winding, diagonal, and mixed routes by how they fit the remaining composition. Horizontal, vertical, and diagonal counts are descriptive; there are no quotas or preferred ratios. Round 16B's six physically approved experiments and Round 17's approved Levels 5–7 remain frozen references. The Round 17B previews and comparisons document the changed Levels 8–10; these static renders are awaiting physical review.

## Round 17C: reconcile meaningful empty regions

The developer's Round 17B review called Levels 8–10 similar overall but still a little sparse. This is a request for modest dead-space reconciliation, not rejection of their winding composition or a demand to remove all negative space. Round 17C uses a final gap pass: identify connected open regions adjacent to several route families or bends, consider a local extension/hook or a short route, and keep space that supports readability, device interaction, or safe movement. A device's stationary cell is reserved separately; an arrow's exit ray is dynamic and is not automatically treated as permanent empty space.

Round 17C preserves all unchanged arrows on Levels 8–10, modifies one route per level with a two-vertex hook extension, and adds two small arrows per level. All three receive complete blocker-DAG proof and witness replay. Coverage improves modestly and the largest empty component shrinks, but the candidates remain pending incremental physical review. Level 17's portal endpoint is also moved; its arrow geometry stays fixed. The campaign-wide disposition, fingerprints, maps, and retained-candidate evidence are in [Round 17C](ROUND_17C_DEAD_SPACE_RECONCILIATION.md) and `docs/round17c-candidate-decisions.json`.

The reusable offline occupancy and local-extension tools are described in [Dead-Space Reconciliation](DEAD_SPACE_RECONCILIATION.md). Use them as prompts and bounded screening, not as acceptance scores. Preserve the full-grid denominator and report cell coverage, intersection occupancy, segment count, and Euclidean route length separately. Final geometry, complete proof, witness replay, whole-board rendering, and developer play review remain distinct checks.

## Round 18: controlled diagonals and actual weaving

Diagonal sections are now measured as uninterrupted same-compass runs, independently of diagonal unit steps and Euclidean length. Provisional maximum sections for new candidates are 2 through 6×6, 4 through 8×8, 8 through 12×12, 12 through 16×16, and 16 through 20×20, selected by the larger dimension for rectangular boards. These are ceilings, never targets, and do not retroactively invalidate frozen content. A straight route or a no-diagonal candidate is valid when it best fits the available geometry.

The Round 18 weave report separates close contacts, bend-adjacent contacts, spatially separated repeat contacts, simple orthogonal pockets, and disconnected neighbor components. None proves human enjoyment. Round 18 restored the archived pre-17D Levels 12, 14, and 16 as denser historical alternatives after sparse replacements were rejected; it did not complete fresh composition for all mechanic levels. This provenance must stay explicit in future comparison records. See [Round 18](ROUND_18_CAMPAIGN_REBUILD.md) and its [baseline archive](archive/round-18-original-campaign/).
