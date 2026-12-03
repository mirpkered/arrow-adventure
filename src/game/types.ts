export type Point = { x: number; y: number };

/**
 * Per-puzzle visible grid and path-local transform. `spacing` is the distance
 * between displayed intersections; `pathOffset` maps authored path vertices
 * into that board coordinate frame. Omitted specs keep the legacy half-unit grid.
 */
export type GridSpecification = {
  spacing: number;
  origin: Point;
  pathOffset: number;
  includeOuterBoundary: boolean;
};

export type Arrow = {
  id: string;
  /** Board-grid vertices ordered from tail to arrowhead; each step is one board unit. */
  path: Point[];
};

/** Permanent campaign devices share the already-playtested Mechanics Lab rules. */
export type PuzzleDevice =
  | { id: string; kind: 'countdown'; at: Point; initialCount: number }
  | { id: string; kind: 'hole'; at: Point }
  | { id: string; kind: 'portal'; at: Point; partner: string };

/** The physical cause of an unsuccessful swept movement, classified by the simulator. */
export type BlockedMoveCollision =
  | { kind: 'arrow'; id: string }
  | { kind: 'countdown'; id: string }
  | { kind: 'portal-loop'; id: string }
  | { kind: 'boundary'; id: 'boundary' };

export type Level = {
  number: number;
  width: number;
  height: number;
  arrows: Arrow[];
  grid?: GridSpecification;
};

export type CuratedLevel = {
  id: string;
  number: number;
  catalogVersion: string;
  contentVersion: number;
  chapterId: string;
  title: string;
  difficulty: 'intro' | 'easy' | 'easy-medium' | 'medium' | 'medium-hard' | 'hard';
  designNote: string;
  composition: 'abstract' | 'silhouette';
  /** One or more simple polygons in path-local board coordinates; authored, never inferred from arrow bounds. */
  footprint: Point[][];
  /** Optional deterministic offline candidate seed; runtime uses only frozen paths. */
  authoringSeed?: number;
  puzzle: Level;
  /** Optional campaign mechanics; absent on the frozen arrow-only Levels 1–11. */
  devices?: PuzzleDevice[];
  /** Short mechanic explanation shown in the gameplay prompt and pause sheet. */
  mechanicIntroduction?: string;
  /** Offline-authored complete simulator witness used by the monotonic proof. */
  mechanicWitness?: string[];
};

export type MoveResult =
  | { ok: true; frames: Point[][]; travelDistance: number }
  | { ok: false; blockedBy: string; collision: BlockedMoveCollision; travelDistance: number };
