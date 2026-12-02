# Round 15: Mechanics Lab

> **Historical implementation record.** Its original permanent-blocker, gate, switch, and twelve-experiment design was superseded by the developer's Round 15A review. The active prelaunch lab is documented in [Round 15A — Mechanics Refinement](ROUND_15A_MECHANICS_REFINEMENT.md); this file remains to preserve the original implementation decisions and validation history.

## Baseline and recovery

Starting main and live source: `178ab720c609acc191ad06ef17c6926542dc6508`. Branch: `round-15/mechanics-lab`. Checkpoint: `checkpoint/round-15-before-mechanics`. Production-only releases remain active; QA is paused and ENABLE_TEMPORARY_PRODUCTION_SYNC is false. Adventure Mode remains eleven unchanged frozen puzzles. Schema v5 and the settings key are unchanged.

## Access and isolation

Select Level has an Adventure Mode list and a Mechanics Lab entry. The lab opens its own ephemeral controller and separate catalog. It has no storage dependency and cannot grant campaign credit or change Continue. Restart reconstructs all arrows, three hearts, red marks and switch states. Pause and Settings preserve memory. Settings changes remain deliberate normal player preferences. Reload returns to the ordinary title screen. There is no lab persistence or QA badge.

Both VITE_ENABLE_PRELAUNCH_LEVEL_SELECT and VITE_ENABLE_MECHANICS_LAB must be true. The production workflow enables both. Disable the latter to remove the lab; disable both before public launch. Public-launch checks reject experimental catalog markers. The lab code is a lazy chunk; disabled builds omit it entirely.

## Model and movement

Typed stable-ID devices occupy integer intersections on a spacing-1 true grid. Lab v1 authoring supports orthogonal routes and cardinal gates; the ordinary campaign retains eight-direction support. Device centers require at least 0.65-cell stationary route clearance. Obstacles render as 0.56-cell squares. Fixed collision uses a conservative expanded square and the full swept body/head. Hole and portal rings have 0.4-cell radius. A head center reaching a hole or endpoint triggers it; body-only contact does not.

The pure simulator constructs a distance-parametrized material route from the authored tail through its exit ray. Portal jumps have zero material length and no drawable connecting segment. A moving body is a clipped interval on that route, split into separate visible polylines at every jump. The real head is drawn only on the final piece; the tail on the first. A hole stops the head and consumes the shrinking interval until nothing remains. Return animation runs backward on the identical route. Successful activation returns the original arrow and latches the linked gate open only when the action finishes. A canceled animation token never commits its result.

Collision samples use 0.025-cell increments with a conservative buffer. The last safe distance is used for blocked movement. Every body piece is checked against remaining arrows, solids and disallowed gates; disconnected pieces are checked for self-contact. Gate permission is evaluated from the actual traversing segment direction. Devices render in the same SVG/world frame as arrows and the shared BoardViewport. Input uses nearest-path selection and the existing action gate. Every failed accepted attempt costs one heart and keeps the arrow red until removal. Activation costs no heart.

Portals preserve direction, support bidirectional and multiple pairs, suppress immediate exit re-entry, and reject repeated entrance IDs or more than 16 traversals. Partner definitions must be reciprocal. An obstructed destination rejects the attempt at its last safe frame, possibly at the entrance when there is no safe emergence space. Portal seams currently receive a conservative head envelope even on the entrance body fragment. This can reject close layouts that look physically possible; authoring does not suppress those rejections. Rotated portals are unsupported. The v1 switch opens a gate permanently; gate rotation and toggles are deferred.

## Exact state validation

A state contains remaining arrow IDs and activated switch IDs. Gate openness derives from initial data and linked latches. Failed actions do not mutate it. Successful transitions remove one arrow or latch one previously inactive switch. State rank strictly advances toward fewer arrows/more latches, so successful-action cycles cannot occur in v1.

Exact breadth-first search canonicalizes both ID lists, enumerates all reachable successful actions, records witnesses and reverse-reachability from terminal wins, and reports every reachable state that cannot finish. The explicit 10,000-state cap throws; a capped result never passes. Portal nontermination also fails authoring. This is separate from the campaign DAG certificate. See the exact audit report with action-specific witnesses in the preview directory.

A blocker-only puzzle has a fundamental constraint: an arrow whose sole exit permanently hits a solid can never be removed. Exact validation rejects it. The obstacle tutorials route around solids and require clearing crossing arrows; they cannot contain a mandatory permanently trapped arrow as a harmless trial. Rejection and heart feedback for such routes are regression-tested. Combinations can provide other routes and destinations.

## Content and evidence

Twelve experiments use 6x6 through 10x10 boards and 3-4 arrows each. They are small behavior fixtures rather than polished campaign puzzles. The final combined experiment requires a three-arrow clearing chain plus switch activation before its portal-to-hole route. Tutorials remain in the status area and are recalled through How It Works in Pause.

Generate previews and exact reports with `node scripts/render-mechanics-lab.mjs`. Full-board, 390x844, device diagnostics, overview, absorption, portal and switch frames use the same renderer and motion-frame functions as play. They are static SVGs, not Safari captures, and have not been directly visually inspected here. Physical iPhone testing is still required for frame pacing, touch competition, portal readability, device recognition and reduced motion.

## Release gates

Run npm test, npm run typecheck, enabled and disabled production builds, verify-production-build, verify-prelaunch-level-select, verify-mechanics-lab-build, and git diff --check. Existing campaign geometry fingerprints, exact audits, DAG certificates and v5 fresh-start behavior remain covered. Additional tests cover state transitions, event ordering, portal collision/loop rejection, all-state completion, restart cancellation, hearts, red feedback, settings return and campaign isolation.

Live source and workflow are recorded in production deployment.json after the production-only Pages job. No QA release is required or enabled. Recover through the checkpoint source using a history-preserving release; never force-push main.
## Validation record

Local regression: 184 tests across 27 files passed. The 32 focused mechanic/UI tests also passed after the exit-simulation optimization. TypeScript, both production feature-flag variants, an independently disabled-lab/enabled-selector build, artifact isolation, and whitespace checks passed. The entire campaign JSON fingerprint is pinned at `1cbb0f57be9a7872df86076c25016a6b9584c916ae30b209a372c62b2b2429d4`.

The twelve frozen puzzles exhaustively cover 89 states and 117 successful transitions, with twelve terminal wins and zero reachable deadlocks. No audit was truncated. The recorded local Node/Vite audits take roughly 34-165 ms each; all initial move checks for one board take roughly 11-41 ms in the same run. These are CPU/environment-specific authoring timings, not mobile frame-rate measurements. Measured authored head/tail surface clearance is at least 1.969 cells and device-to-route centerline clearance at least 1 cell. Portal seams use the documented conservative envelope during all moving-frame checks.

This is an integrated prelaunch lab release. The behavior experiments are ready for developer playtesting, not approved Adventure Mode content. Direct visual inspection and physical iPhone testing remain outstanding. Static SVG previews provide exact simulator/render evidence for that review.
