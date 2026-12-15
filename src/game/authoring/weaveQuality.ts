import { segmentDistance } from '../geometry';
import type { Level, Point } from '../types';

type Segment = { a: Point; b: Point; index: number; midpoint: Point };
type Contact = { leftSegment: number; rightSegment: number; midpoint: Point; bendAssociated: boolean };

/**
 * Descriptive spatial diagnostics for authoring. These measures do not claim
 * to predict enjoyment and are kept separate from solvability and release gates.
 */
export function analyzeWeaveRelationships(level: Pick<Level, 'arrows'>, contactDistance = 1.05) {
  const arrows = level.arrows;
  const segments = new Map(arrows.map((arrow) => [arrow.id, toSegments(arrow.path)]));
  const bendSegments = new Map(arrows.map((arrow) => [arrow.id, bendAdjacentSegmentIndices(arrow.path)]));
  const neighborsByArrow = new Map(arrows.map(({ id }) => [id, new Set<string>()]));
  const nestedWithin = new Map(arrows.map(({ id }) => [id, new Set<string>()]));
  const nestedHosts = new Map(arrows.map(({ id }) => [id, new Set<string>()]));
  const pairReports: Array<{ arrows: [string, string]; contactCount: number; bendAssociatedContacts: number; repeatedAtSeparateLocations: boolean }> = [];
  let contactCount = 0;
  let bendAssociatedContactCount = 0;

  for (let leftIndex = 0; leftIndex < arrows.length; leftIndex += 1) {
    const left = arrows[leftIndex];
    for (let rightIndex = leftIndex + 1; rightIndex < arrows.length; rightIndex += 1) {
      const right = arrows[rightIndex];
      const contacts: Contact[] = [];
      for (const a of segments.get(left.id) ?? []) for (const b of segments.get(right.id) ?? []) {
        if (segmentDistance({ a: a.a, b: a.b }, { a: b.a, b: b.b }) > contactDistance) continue;
        contacts.push({
          leftSegment: a.index,
          rightSegment: b.index,
          midpoint: midpoint(a.midpoint, b.midpoint),
          bendAssociated: bendSegments.get(left.id)!.has(a.index) || bendSegments.get(right.id)!.has(b.index),
        });
      }
      if (!contacts.length) continue;
      neighborsByArrow.get(left.id)!.add(right.id);
      neighborsByArrow.get(right.id)!.add(left.id);
      contactCount += contacts.length;
      const bendContacts = contacts.filter(({ bendAssociated }) => bendAssociated).length;
      bendAssociatedContactCount += bendContacts;
      pairReports.push({
        arrows: [left.id, right.id],
        contactCount: contacts.length,
        bendAssociatedContacts: bendContacts,
        repeatedAtSeparateLocations: hasSpatiallySeparatedContacts(contacts),
      });
    }
  }

  const concavePockets = arrows.flatMap((host) => orthogonalUPockets(host.id, host.path)).map((pocket) => {
    const nestedArrowIds = arrows.filter((inner) => inner.id !== pocket.arrowId && routeSamplesInside(inner.path, pocket.bounds)).map(({ id }) => id).sort();
    for (const innerId of nestedArrowIds) {
      nestedWithin.get(innerId)!.add(pocket.arrowId);
      nestedHosts.get(pocket.arrowId)!.add(innerId);
    }
    return { ...pocket, nestedArrowIds };
  });
  const components = neighborComponents(arrows.map(({ id }) => id), neighborsByArrow);
  const perArrow = Object.fromEntries(arrows.map(({ id }) => [id, {
    uniqueNeighborCount: neighborsByArrow.get(id)!.size,
    nestedWithinArrowIds: [...nestedWithin.get(id)!].sort(),
    arrowsNestedInside: [...nestedHosts.get(id)!].sort(),
  }]));
  const repeatedNeighborPairs = pairReports.filter(({ repeatedAtSeparateLocations }) => repeatedAtSeparateLocations).length;
  const nestedArrowPairs = new Set(concavePockets.flatMap(({ arrowId, nestedArrowIds }) => nestedArrowIds.map((innerId) => `${arrowId}|${innerId}`))).size;
  return {
    method: 'segment-distance neighbor pairs plus orthogonal U-pocket containment; descriptive only',
    contactDistance,
    uniqueNeighborPairs: pairReports.length,
    nearSegmentContactCount: contactCount,
    bendAssociatedContactCount,
    neighborPairsWithBendContacts: pairReports.filter(({ bendAssociatedContacts }) => bendAssociatedContacts > 0).length,
    repeatedNeighborPairs,
    orthogonalUPocketCount: concavePockets.length,
    nestedArrowPairs,
    geometricNeighborComponents: components,
    isolatedArrowIds: [...neighborsByArrow].filter(([, neighbors]) => neighbors.size === 0).map(([id]) => id).sort(),
    perArrow,
    pairReports,
    concavePockets,
    limitations: [
      'Proximity does not prove that two routes visually weave around each other.',
      'U-pocket containment detects only simple orthogonal three-sided pockets, not every hook or winding enclosure.',
      'No aggregate score is interpreted as human enjoyment or design acceptance.',
    ],
  };
}

function toSegments(path: Point[]): Segment[] {
  return path.slice(1).map((b, index) => {
    const a = path[index];
    return { a, b, index, midpoint: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  });
}

function bendAdjacentSegmentIndices(path: Point[]): Set<number> {
  const result = new Set<number>();
  for (let vertex = 1; vertex < path.length - 1; vertex += 1) {
    const incoming = direction(path[vertex - 1], path[vertex]);
    const outgoing = direction(path[vertex], path[vertex + 1]);
    if (incoming.x === outgoing.x && incoming.y === outgoing.y) continue;
    result.add(vertex - 1);
    result.add(vertex);
  }
  return result;
}

function orthogonalUPockets(arrowId: string, path: Point[]) {
  const result: Array<{ arrowId: string; orientation: 'horizontal' | 'vertical'; bounds: { minX: number; maxX: number; minY: number; maxY: number } }> = [];
  for (let index = 0; index + 3 < path.length; index += 1) {
    const [a, b, c, d] = path.slice(index, index + 4);
    const ab = direction(a, b), bc = direction(b, c), cd = direction(c, d);
    const horizontal = ab.y === 0 && bc.x === 0 && cd.y === 0 && ab.x !== cd.x && a.x === d.x;
    const vertical = ab.x === 0 && bc.y === 0 && cd.x === 0 && ab.y !== cd.y && a.y === d.y;
    if (horizontal && b.x !== a.x && c.y !== b.y) result.push({
      arrowId, orientation: 'horizontal', bounds: { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minY: Math.min(b.y, c.y), maxY: Math.max(b.y, c.y) },
    });
    if (vertical && b.y !== a.y && c.x !== b.x) result.push({
      arrowId, orientation: 'vertical', bounds: { minX: Math.min(b.x, c.x), maxX: Math.max(b.x, c.x), minY: Math.min(a.y, b.y), maxY: Math.max(a.y, b.y) },
    });
  }
  return result;
}

function routeSamplesInside(path: Point[], bounds: { minX: number; maxX: number; minY: number; maxY: number }): boolean {
  for (let index = 1; index < path.length; index += 1) {
    const a = path[index - 1], b = path[index];
    for (const t of [0.25, 0.5, 0.75]) {
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      if (x > bounds.minX && x < bounds.maxX && y > bounds.minY && y < bounds.maxY) return true;
    }
  }
  return false;
}

function hasSpatiallySeparatedContacts(contacts: Contact[]): boolean {
  for (let left = 0; left < contacts.length; left += 1) for (let right = left + 1; right < contacts.length; right += 1) {
    const a = contacts[left], b = contacts[right];
    if ((Math.abs(a.leftSegment - b.leftSegment) > 1 || Math.abs(a.rightSegment - b.rightSegment) > 1)
      && Math.hypot(a.midpoint.x - b.midpoint.x, a.midpoint.y - b.midpoint.y) >= 1.5) return true;
  }
  return false;
}

function neighborComponents(ids: string[], neighbors: Map<string, Set<string>>): string[][] {
  const remaining = new Set(ids);
  const components: string[][] = [];
  while (remaining.size) {
    const start = remaining.values().next().value as string;
    remaining.delete(start);
    const component = [start];
    for (let index = 0; index < component.length; index += 1) {
      for (const neighbor of neighbors.get(component[index]) ?? []) if (remaining.delete(neighbor)) component.push(neighbor);
    }
    components.push(component.sort());
  }
  return components.sort((a, b) => b.length - a.length);
}

function direction(a: Point, b: Point): Point { return { x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) }; }
function midpoint(a: Point, b: Point): Point { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
