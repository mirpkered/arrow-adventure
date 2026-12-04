# Dead-Space Reconciliation

Dead-space reconciliation is a final composition review, not an occupancy maximization pass. It asks whether a conspicuous unused region can make a useful contribution without sacrificing readable arrow shapes, safe clearances, mechanic access, meaningful choices, or the established independent-route style.

## Review process

1. Measure the frozen board on the full cell and intersection grids.
2. Inspect connected empty regions, their bounds, whether they touch the boundary, and which route families and bends border them.
3. Separate the cell occupied by a device from dynamic arrow exit rays. A stationary device cell is reported as reserved; a ray is a potential travel corridor that may become available after earlier removals, not permanent empty space.
4. Consider local route extension, a hook, a short or long straight arrow, a diagonal, a mixed route, or a small local reconstruction. No shape or direction gets a default bonus.
5. Screen proposals with local geometry and dependency analysis; reject collisions, self-contact, clearance failures, invalid exits, and dependency cycles.
6. Run the complete authoritative geometry and solvability validation on the final whole board and replay its full witness through the gameplay simulator.
7. Render the complete board and phone-scale preview, then review the overall composition. A higher occupancy score alone cannot accept a candidate.

## Current diagnostic

`scripts/authoring/round17c-dead-space-audit.mjs` emits the occupancy report and cell maps for each frozen campaign entry. Its consistent denominator is the complete visible grid. It reports occupied and usable intersections, occupied cells, coverage, empty connected components and their sizes, boundary/interior status, adjacent arrows and bends, route exit rays, and potential local-refinement opportunities. A recoverable-opportunity flag is a prompt for human inspection, not a required fill target.

Occupied-cell coverage uses centerline sampling at eight samples per unit segment; intersection occupancy is separately computed. The reports also contain total route units and discrete segment counts so diagonal Euclidean length cannot masquerade as improved area coverage. Device cells are listed separately and excluded only from usable-cell coverage; there is no broad clearance halo hidden from the denominator. Device approach/emergence and black-hole clearances still receive authoritative geometry validation.

## Reproducible local tools

* `src/game/authoring/spaceFirstQuality.ts` describes spatial occupancy and neighboring contributions without a direction or turn-count preference.
* `src/game/authoring/localRouteRefinement.ts` proposes deterministic bounded straight and hook tail extensions.
* `src/game/authoring/incrementalBlockerGraph.ts` can cheaply screen insertion/replacement candidates by updating only graph edges incident to changed routes. Use it only when unchanged routes and the graph assumptions match; invalidate results after any relevant geometry/orientation change.
* `scripts/authoring/round17c-dead-space-refinement.mjs` explores a bounded route-addition queue.
* `scripts/authoring/round17c-local-tail-extension-search.mjs` tests bounded local extensions.
* `scripts/authoring/round17c-freeze-dead-space.mjs` reintegrates the selected candidates and performs whole-catalog validation, complete proof generation, and witness replay. Incremental screens never replace this final proof.

All generation is deterministic and offline. The app does not construct or alter levels at runtime.

## Round 17C outcome and limits

Levels 8–10 each gained two local routes and one small hook extension. The precise before/after record is in [the Round 17C report](ROUND_17C_DEAD_SPACE_RECONCILIATION.md) and [candidate decisions](round17c-candidate-decisions.json). These are modest, validated refinements; all three remain pending the developer's incremental physical review. The connected empty-area maximum decreased by 3, 1, and 4 intersections respectively, but Level 9 and Level 10 still contain substantial open components. These figures should not be presented as eliminating all perceived dead space.

Level 17's portal Q was moved to improve endpoint separation without changing any arrow route. A complete mechanic certificate and complete witness replay pass. Attempts to redistribute devices on Levels 18–20 instead deadlocked under complete proof; those existing boards remain unchanged.

The audit is not a vision model. Cell connectivity does not know whether a void reads as intentional negative space, whether paths visually wrap, whether a head is easy to tap, or whether added dependencies make play less enjoyable. Use it to locate review opportunities, then inspect renderer output and use incremental physical feedback.
