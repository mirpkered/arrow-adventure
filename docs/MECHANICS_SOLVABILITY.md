# Solvability guarantees for campaign mechanics

Round 16 uses two different complete proofs for mechanic-enabled campaign puzzles. Neither method reports a guessed state count, and neither is used for gates, switches, mutable routes, or obstacle-creating mechanics.

## Exact reachable-state audit

Campaign mechanic puzzles with at most 16 arrows use `assertLabSolvable`. A state records the remaining arrow IDs; the successful-removal rank determines countdown values. For each reachable state the audit records every successful exit or absorption transition, visits each canonical state once, and checks that every reachable nonterminal state can reach the empty board. It rejects reachable deadlocks and a truncated search. Portal traversals are part of the deterministic simulator result; a blocked attempt is not a puzzle-state transition.

Levels 12, 14, and 16 use exact enumeration. Together they visited 457 reachable states and 1,353 successful transitions in the final Round 16 audit report: Level 12 had 68 states and 161 transitions, Level 14 had 103 states and 241 transitions, and Level 16 had 286 states and 951 transitions. Level 12 introduces black holes, Level 14 introduces countdown blockers, and Level 16 introduces the reciprocal portal pair.

## Monotonic-mechanics certificate

Larger mechanic boards use `certifyMonotonicMechanics`, identified in reports as `monotonic-mechanics-certificate`. This is a proof from a complete, simulator-replayed removal witness, not an exhaustive reachable-state enumeration.

For the approved Round 16 mechanic set, every arrow has a fixed authored path. The simulator deterministically extends that path into a material route: it evaluates the first hole or portal reached along the exit ray, teleports through the one reciprocal pair without changing compass direction, rejects repeated portal re-entry, and either reaches a board exit or one hole. The route does not depend on which other arrows remain. The removed-arrow set and successful-removal count affect only whether a remaining arrow or active countdown blocker collides with that route.

The proof assumptions are:

1. Each successful action removes exactly one whole arrow, whether by exiting or by absorption.
2. Other remaining arrows and active countdown blockers are the only removable solid obstacles.
3. Holes and a single reciprocal portal pair remain static; their placement and the arrow's material route do not change.
4. Countdown values decrease with each successful removal and never increase.
5. Route validation rejects self-contact, unsafe portal emergence, invalid exits, and nonterminating portal loops before publication.
6. Every step in the frozen witness succeeds through the same `simulateLabMove` and `transitionLab` used by gameplay.

Let the verified witness be `w1, w2, …, wn`. In any reachable state, choose the earliest witness arrow `wk` that remains. Every earlier witness arrow has already been removed; any additional removals can only remove more arrow obstacles and advance countdowns further. Therefore the current state contains a subset of the arrow obstacles and no more active countdown obstruction than the witness state immediately before `wk`. Because its fixed route succeeded there, it succeeds now. Removing it preserves the argument. By induction, every reachable state can complete, regardless of which legal successful action the player chose to reach it.

This establishes a complete all-reachable-state solvability guarantee under the listed rules. It does not claim to enumerate subsets. If a mechanic changes a route, creates an obstacle, toggles a device, or otherwise violates monotonicity, the certificate is invalid and that level must use a different complete state model or remain unpublished.

## Existing methods remain distinct

- Levels 1–6 and the Round 16 mechanic introductions at 12, 14, and 16 retain exact reachable-state audits under their respective models.
- Arrow-only Levels 7–11 retain the complete static blocker-DAG proof. The DAG proof is not substituted for the stateful-mechanics proof.
- Mechanic-enabled Levels 13, 15, and 17–20 use the monotonic certificate and a frozen witness.
- The ten isolated Mechanics Lab experiments retain their exact state-aware audit.

The Round 16 cross-validation suite compares the monotonic proof against exact enumeration on small fixtures covering countdowns, multiple countdowns, cardinal and diagonal portal routes, holes, portal-assisted absorption, combined routes, impossible routes, portal loops, and self-collision rejection. Those fixture results support the proof assumptions but do not replace level-specific validation.
