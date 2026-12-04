import { arrowsCollide } from '../geometry';
import { buildExitBlockers, movementMayCollideWithArrow, simulateMove, validateArrow } from '../rules';
import type { Arrow, Level } from '../types';

export type IncrementalDagScreen =
  | { valid: false; reason: string }
  | { valid: true; blockerEdges: number; initialMoves: string[]; removalSequence: string[]; blockers: Map<string, Set<string>> };

/**
 * Quickly screens one ordinary arrow addition against a previously certified
 * static blocker graph. Only the new arrow's N bidirectional relationships
 * require simulation; all old relationships remain valid because their routes
 * and the grid are unchanged. The returned DAG is still only a screening
 * result: callers must run full catalog validation and the authoritative
 * blocker-DAG audit on the final frozen level.
 */
export function screenStaticArrowAddition(level: Level, arrow: Arrow, existingBlockers = buildExitBlockers(level)): IncrementalDagScreen {
  if (level.arrows.some(({ id }) => id === arrow.id)) return { valid: false, reason: `duplicate arrow ID ${arrow.id}` };
  return screenReplacement(level, arrow, existingBlockers, false);
}

/** Rechecks only the changed route's incident edges for a local reroute/extension. */
export function screenStaticArrowReplacement(level: Level, arrow: Arrow, existingBlockers = buildExitBlockers(level)): IncrementalDagScreen {
  if (!level.arrows.some(({ id }) => id === arrow.id)) return { valid: false, reason: `unknown arrow ID ${arrow.id}` };
  return screenReplacement(level, arrow, existingBlockers, true);
}

function screenReplacement(level: Level, arrow: Arrow, existingBlockers: Map<string, Set<string>>, replacing: boolean): IncrementalDagScreen {
  try { validateArrow(arrow, level.width, level.height, level.number, level.grid); }
  catch (error) { return { valid: false, reason: error instanceof Error ? error.message : 'invalid route geometry' }; }

  const pathOffset = level.grid?.pathOffset;
  for (const other of level.arrows) {
    if (replacing && other.id === arrow.id) continue;
    if (arrowsCollide(arrow, other, 0, pathOffset)) return { valid: false, reason: `static collision with ${other.id}` };
  }

  const blockers = new Map<string, Set<string>>([
    ...[...existingBlockers].filter(([id]) => !replacing || id !== arrow.id).map(([id, blockedBy]) => [id, new Set([...blockedBy].filter((other) => !replacing || other !== arrow.id))] as const),
    [arrow.id, new Set<string>()],
  ]);
  for (const other of level.arrows) {
    if (replacing && other.id === arrow.id) continue;
    if (movementMayCollideWithArrow(arrow, other, level.width, level.height, level.grid)
      && !simulateMove(arrow, [other], level.width, level.height, level.grid).ok) {
      blockers.get(arrow.id)!.add(other.id);
    }
    if (movementMayCollideWithArrow(other, arrow, level.width, level.height, level.grid)
      && !simulateMove(other, [arrow], level.width, level.height, level.grid).ok) {
      blockers.get(other.id)!.add(arrow.id);
    }
  }

  const remaining = new Set(blockers.keys());
  const initialMoves = [...remaining].filter((id) => [...blockers.get(id)!].every((other) => !remaining.has(other)));
  const removalSequence: string[] = [];
  while (remaining.size) {
    const next = [...remaining].find((id) => [...blockers.get(id)!].every((other) => !remaining.has(other)));
    if (!next) return { valid: false, reason: 'incremental dependency graph contains a cycle' };
    removalSequence.push(next);
    remaining.delete(next);
  }
  return {
    valid: true,
    blockerEdges: [...blockers.values()].reduce((sum, set) => sum + set.size, 0),
    initialMoves,
    removalSequence,
    blockers,
  };
}
