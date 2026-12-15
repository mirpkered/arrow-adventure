# Arrow Adventure Puzzle Quality Standard

This document adds design diagnostics alongside the existing geometry and complete-solvability release gates. A certificate proves that a puzzle can be completed under the documented rules; it does not establish that the puzzle is visually tangled, varied, fair, or enjoyable.

## Two independent dimensions

**Visual tangling** describes how routes occupy and relate to the shared board: winding paths beside shorter hooks, routes distributed through multiple regions, bend-neighborhood contacts, mixed route lengths, and readable use of the footprint. Actual crossings, self-contact, doubled paths, and ambiguous heads are defects, not tangling.

**Logical tangling** describes how removals change opportunities: arrows blocked by more than one other arrow, one removal freeing several routes, dependencies connecting spatial regions, and multiple legal choices whose effects appear in different parts of the board. A deep dependency chain alone is not a quality target.

The developer physically reviewed all six Round 16B Design Lab experiments and rated each Better than its campaign comparison. Round 17 therefore adopts independent winding routes as the preferred composition direction. This is a design standard, not a numeric score: it favors individually shaped long routes, hooks, and shorter paths fitted around them while still requiring collision safety, complete solvability, and human review. A lower arrow count or route coverage may be an acceptable tradeoff, but it must be reported openly.

Round 17B establishes a space-first refinement: the available footprint and neighboring routes choose the useful route shape. Horizontal, vertical, diagonal, straight, hooked, and winding paths are all legitimate; no directional or turn quotas apply. A route's contribution depends on how it occupies usable space and relates to neighboring arrows, not its direction or turn count. Report segment count separately from Euclidean route length, since diagonal distance can increase length without filling a gap. Levels 6–7 are physically approved condensed references; the new Levels 8–10 candidates are pending physical review. The measurements below can compare candidates, but they do not replace full-board visual judgment.

Round 17C adds a separate dead-space review phase. Measure full-grid coverage and connected empty areas consistently, identify openings adjacent to route families and bends, then test local additions or extensions. Preserve intentional negative space and distinguish stationary device cells from dynamic exit corridors. Increasing route length or occupancy is not sufficient evidence by itself; compare complete board coherence, readability, dependencies, and the final human-play experience. Round 17C's Levels 8–10 have modest, completely validated changes and remain pending physical review; Level 17's portal separation changed while its routes remain frozen. See [Dead-Space Reconciliation](DEAD_SPACE_RECONCILIATION.md) for metric definitions and limits.

## Offline audit measures

`src/game/authoring/puzzleQuality.ts` reports route dimensions, route-length bands, turn and segment-direction distributions, sampled cell and intersection coverage, regions covered, arrow-head/tail positions by region, close segment contacts, interleaved pairs, unique neighboring arrows, and direction concentration.

The interleaved-pair/contact measures are proximity proxies: a pair of long parallel routes can score as neighbors without visually wrapping or crossing around one another. Read them with bend-associated contacts, route-direction uniformity, route span, and the rendered puzzle. The parallel-route regression fixture intentionally has three interleaved-pair contacts but zero bend-associated contacts.

Dependency edges are written `blockedArrow → blockingArrow`: the left arrow needs the right arrow removed first. The report includes edge counts, fan-in, fan-out, multiply blocked arrows, arrows that unlock multiple routes, connected components, topological depth, and cross-region links. Countdown devices are analyzed separately because their obstacles are not static arrow-to-arrow dependencies.

Seven deterministic, legal-play policies are sampled: uppermost, leftmost, nearest the previous removal, exit-direction sweep, seeded random, unlock-most, and region-change. Each records the number of legal choices at each step, forced moves and longest forced run, newly legal arrows and their regions, and the removed-arrow sequence. These trajectories are samples, not an enumeration of all reachable states. Exact enumeration or a complete certificate remains a separate field.

`removalOrderDiversity` reports normalized pairwise Kendall disagreement among those sampled sequences. Zero means the recorded policies produced the same relative order; one means the compared orders are fully reversed. This is a compact measure of policy disagreement, not a human-interest or difficulty score. The Round 16A baseline is available in [round16a-baseline-quality.json](round16a-baseline-quality.json).

Device diagnostics report normalized positions, row/column concentration, collinear triples, portal use by arrow and entry direction, head-first absorption opportunities, and arrow routes obstructed by countdown devices. Potential use after all arrows are removed is not counted as authored involvement: campaign-level interaction reports are paired with complete witness records.

## Candidate comparison

Use the measures as a multi-dimensional comparison, not a pass score. Compare candidates on:

1. Visual cohesion and use of board regions.
2. Route-length, turn, and direction variety.
3. Distinct route neighbors and interleaving per arrow.
4. Multi-blocker and multi-unlock structure, dependency components, and cross-region links.
5. Choice counts, forced-move runs, newly legal opportunities, and differences between deterministic policies.
6. Device involvement and spatial distribution.
7. Readability, geometry, complete solvability, and observed play quality.

No dimension substitutes for another. Normalize counts by arrows, available pairs, or board footprint when comparing different sizes. Do not reward arrow count by itself. A low forced-move rate can mean useful choices or an unstructured puzzle; a high choice count can also trivialize a level. Human review decides whether a measured tradeoff improves the experience.

The offline candidate runner also records separate visual, logical, sampled-sequence, and mechanic-distribution screening values using normalized inputs. Their hand-selected weights only help sort a bounded candidate batch for inspection. They are not calibrated against player preference and are never a release gate; the candidate report records the source scores and separately labels which candidates were rendered and reviewed.

## Authoring methods and limits

The Round 16 campaign generator uses a grid-forest route partition for Levels 12–19 and one Hamiltonian route sliced into pieces for Level 20. Its acyclic orientation step favors valid removal orders; device placement follows route generation by searching exit rays. This makes a valid candidate reproducible, but it also couples route shapes and placements to a spanning-path template and can concentrate mechanics along convenient rays.

Round 16A adds optional route-scale profiles, an independent-route packing experiment, fixed-route orientation search, device-layout search, and a repeatable quality audit. These are offline tools only. A generated candidate is rejected unless geometry and a complete applicable solvability method pass. It still requires actual renderer comparison and human review. The multi-region packer is currently demonstrated only on a small fixture; it has not produced a campaign-scale replacement. Orientation and device relocation searches have not yielded a stronger Level 15, 17, or 20 candidate. These experiments do not justify changing frozen campaign content.

## Interpretation safeguards

* Route proximity is not proof of meaningful interweaving.
* Dependency links are pairwise obstruction relationships, not a full measure of player reasoning.
* A graph certificate proves completion under monotonic rules, not difficulty or variety.
* Seven deterministic legal plays do not establish exhaustive choice behavior.
* Device spread can be decorative unless the devices affect the actual witnessed play.
* Static SVGs help compare geometry and fit; they are not Safari screenshots or physical-device evidence.

Keep baseline and final reports with their source fingerprints and commit provenance. If no candidate clearly improves the complete puzzle, retain the frozen version.

Round 17 adds a reproducible twenty-level quality audit in `round17-baseline-quality.json` and `round17-final-quality.json`; its physical approval covered Levels 5–9. Round 17A preserves that approved geometry, makes a bounded density pass on Levels 6–9, and independently reconstructs Level 10. It keeps Level 5 and Levels 1–4 and 11–20 unchanged. The new audit records path coverage, occupied intersections, route lengths, neighboring relationships, dependency structure, sampled legal sequences, and proof method. These remain different kinds of evidence: the Level 10 rebuild reduces raw occupancy to gain route-shape variety, while Levels 7 and 9 trade a small increase in forced sequences for closer packing. No metric alone determines acceptance. See [Round 17A](ROUND_17A_CONDENSED_TANGLES.md), its [baseline](round17a-baseline-density.json), [final audit](round17a-final-density.json), and [candidate decisions](round17a-candidate-decisions.json).

## Round 17B: space-use measures and direction neutrality

Physical review rated Round 17A Levels 8 and 9 too sparse and Level 10 worse, and clarified that the desired correction is a natural balance of directions, not a preference for orthogonal paths. The composition standard is space first: straight, hooked, winding, and diagonal routes are evaluated by how they occupy usable space and relate to surrounding paths. Direction and turn counts remain descriptive. No ratio is a release gate.

`analyzeSpaceFirstComposition` adds segment count, directional segment counts, straight-route count, intersection occupancy, subsegment cell coverage, empty-cell connected-component sizes, adjacent empty-cell coverage, large-gap area, maximum enclosed empty component, and device-reserved intersections/cells. Route length and intersection occupancy remain distinct from cell-space use. The cell raster samples within each unit segment so an endpoint does not inflate coverage and equal horizontal, vertical, and diagonal runs are measured symmetrically. These are geometric proxies; device clearance, visual stroke relationships, and rendered readability still need human inspection.

Round 18 adds `analyzeDiagonalUsage` and `analyzeWeaveRelationships`. The diagonal report distinguishes sections, arrows using diagonals, unit segments, Euclidean length, and longest section. New-content ceilings use maximum visible-grid dimension: 2 sections through 6, 4 through 8, 8 through 12, 12 through 16, and 16 through 20. These ceilings are provisional authoring discipline, not an aggregate quality target. Weave diagnostics report route-neighbor contacts, simple U pockets, nesting samples, and connected components; proximity cannot certify visual weaving and no quality metric substitutes for full-board inspection.

The authoring sort score `scoreSpaceFirstContribution` considers usable cell-coverage change, reduction in the largest empty component, adjacency of remaining open cells to routes, and distinct neighboring arrows. It receives no direction, turn, or raw dependency-count values; candidates still need meaningful route relationships, full geometry validation, and the applicable complete proof before catalog promotion. Bounded proposals include straight, hook, winding, and mixed families, with headings and turn offsets sampled symmetrically. There are no directional quotas. See [Round 17B](ROUND_17B_BALANCED_SPACE_FILLING.md) and its baseline/final audits.

Round 18 restores archived orthogonal geometry for Levels 12, 14, and 16 after the later sparse versions were rejected. The restorations improve measured occupancy and contact relationships, but they remain historical layouts awaiting a new physical review; they are not fresh Round 18 hand-authored compositions. The complete record distinguishes proof, static preview, physical approval, and authoring provenance.
