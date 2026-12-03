import { arrowHeadTriangle, arrowsCollide, findSelfBodyClearanceIssue, findSelfHeadClearanceIssue, pathBounds, pathBoundsMayCollide, pointToPolylineDistance, segmentDistance } from '../geometry';
import { exitDirection, validateLevel } from '../rules';
import { resolveSimultaneousContacts } from '../collisionPolicy';
import type { Arrow, BlockedMoveCollision, Point } from '../types';
import { DEVICE_RADIUS, SAMPLE_STEP, type LabLevel, type LabState, type LabMove, type RouteSegment } from './types';

const length = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const plus = (a: Point, d: Point, n: number) => ({ x: a.x + d.x * n, y: a.y + d.y * n });
const same = (a: Point, b: Point) => length(a, b) < 1e-7;
const validatedLevelKeys = new Set<string>();
const monotonicCertificateCache = new Map<string, MonotonicMechanicsCertificate>();
function add(segments: RouteSegment[], a: Point, b: Point): void {
  const start = segments.at(-1)?.end ?? 0;
  if (length(a, b) > 1e-9) segments.push({ a, b, start, end: start + length(a, b) });
}

/** Zero-length portal jumps are omitted so a rendered body never bridges the endpoints. */
export function labFrame(move: LabMove, travel: number): Point[][] {
  const low = travel; const high = Math.min(move.bodyLength + travel, move.routeLength); const parts: Point[][] = [];
  for (const segment of move.segments) {
    const from = Math.max(low, segment.start); const to = Math.min(high, segment.end);
    if (to - from < 1e-8) continue;
    const interpolate = (distance: number) => plus(segment.a, { x: (segment.b.x - segment.a.x) / (segment.end - segment.start), y: (segment.b.y - segment.a.y) / (segment.end - segment.start) }, distance - segment.start);
    const a = interpolate(from); const b = interpolate(to); const last = parts.at(-1);
    if (last && same(last.at(-1)!, a)) {
      const previous = last.at(-2)!; const end = last.at(-1)!;
      if (Math.abs((end.x - previous.x) * (b.y - end.y) - (end.y - previous.y) * (b.x - end.x)) < 1e-9) last[last.length - 1] = b;
      else last.push(b);
    } else parts.push([a, b]);
  }
  return parts;
}

function squareContact(points: Point[], at: Point, head: boolean): boolean {
  const r = DEVICE_RADIUS; const corners = [{ x: at.x-r, y: at.y-r }, { x: at.x+r, y: at.y-r }, { x: at.x+r, y: at.y+r }, { x: at.x-r, y: at.y+r }];
  const inside = (point: Point) => Math.abs(point.x-at.x) <= r + .09 + SAMPLE_STEP && Math.abs(point.y-at.y) <= r + .09 + SAMPLE_STEP;
  if (points.some(inside)) return true;
  for (let i=1;i<points.length;i++) for (let j=0;j<4;j++) if (segmentDistance({ a: points[i-1], b: points[i] }, { a: corners[j], b: corners[(j+1)%4] }) <= .09 + SAMPLE_STEP) return true;
  return head && arrowHeadTriangle(points, undefined, 0).some(inside);
}

function validState(level: LabLevel, state: LabState): void {
  if (new Set(state.remaining).size !== state.remaining.length || state.remaining.some((id) => !level.puzzle.arrows.some((arrow) => arrow.id === id))) throw new Error('Inconsistent lab state');
}

/** Deterministic simulator. `removedOverride` is only used by validation to inspect a blocker stage. */
export function simulateLabMove(level: LabLevel, state: LabState, id: string, removedOverride?: number): LabMove {
  validState(level, state);
  const arrow = level.puzzle.arrows.find((entry) => entry.id === id && state.remaining.includes(id));
  if (!arrow) throw new Error('Arrow is not remaining: ' + id);
  const removed = removedOverride ?? level.puzzle.arrows.length - state.remaining.length;
  if (!Number.isInteger(removed) || removed < 0 || removed > level.puzzle.arrows.length) throw new Error('Invalid successful-removal stage');
  const segments: RouteSegment[] = [];
  for (let i=1;i<arrow.path.length;i++) add(segments, arrow.path[i-1], arrow.path[i]);
  const bodyLength = segments.at(-1)!.end; const exit = exitDirection(arrow); const magnitude = Math.hypot(exit.x, exit.y);
  const direction = { x: exit.x/magnitude, y: exit.y/magnitude };
  let at = arrow.path.at(-1)!; let ignored = ''; let kind: LabMove['kind'] = 'exit'; let plannedCollision:LabMove['collision']; const portals: string[] = [];
  const bound = Math.hypot(level.puzzle.width, level.puzzle.height) + bodyLength + 2;
  for (let hop=0;;hop++) {
    if (hop > 16) throw new Error('Portal traversal limit: nonterminal route');
    const targets = level.devices.filter((device) => (device.kind === 'hole' || device.kind === 'portal') && device.id !== ignored)
      .map((device) => ({ device, t: (device.at.x-at.x)*direction.x + (device.at.y-at.y)*direction.y }))
      .filter(({ device, t }) => t > 1e-7 && t <= bound && Math.abs((device.at.x-at.x)*direction.y - (device.at.y-at.y)*direction.x) < 1e-7)
      .sort((a,b) => a.t-b.t || a.device.id.localeCompare(b.device.id));
    const target = targets[0];
    if (!target) { add(segments, at, plus(at, direction, bound)); break; }
    // A same-direction reciprocal pair can send the head straight back into the
    // portal it already used. Stop at that re-entry instead of simulating an
    // infinite loop or drawing a teleport jump through the board.
    if(target.device.kind==='portal'&&portals.includes(target.device.id)) { kind='blocked'; plannedCollision={kind:'portal-loop',id:`portal-loop:${target.device.id}`}; break; }
    add(segments, at, target.device.at);
    if (target.device.kind === 'hole') { kind = 'absorbed'; break; }
    if(target.device.kind!=='portal')throw new Error('Unsupported route device '+target.device.kind);
    const portal=target.device;
    portals.push(portal.id);
    const partner = level.devices.find((device) => device.id === portal.partner);
    if (!partner || partner.kind !== 'portal') throw new Error('Missing portal partner');
    at = partner.at; ignored = partner.id;
  }
  const routeLength = segments.at(-1)!.end; const move: LabMove = { kind, distance: routeLength, routeLength, bodyLength, segments, portals, collision: plannedCollision, blockedBy: plannedCollision?.id };
  const others = level.puzzle.arrows.filter((entry) => state.remaining.includes(entry.id) && entry.id !== id);
  const otherBounds = new Map(others.map((other) => [other.id, pathBounds(other.path)]));
  for (let travel=0;travel<=move.distance+SAMPLE_STEP;travel+=SAMPLE_STEP) {
    const t=Math.min(travel,move.distance); const parts=labFrame(move,t);
    let arrowCollision:Extract<BlockedMoveCollision,{kind:'arrow'}>|undefined;
    let countdownCollision:Extract<BlockedMoveCollision,{kind:'countdown'}>|undefined;
    for (let i=0;i<parts.length;i++) {
      const points=parts[i]; const moving:Arrow={id,path:points};
      const movingBounds = pathBounds(points);
      const arrowBlocker=others.find((other)=>pathBoundsMayCollide(movingBounds,otherBounds.get(other.id)!,SAMPLE_STEP)&&arrowsCollide(moving,other,SAMPLE_STEP,0));
      if (arrowBlocker && !arrowCollision) arrowCollision={kind:'arrow',id:arrowBlocker.id};
      if (arrowCollision) break;
      if (findSelfBodyClearanceIssue(points,SAMPLE_STEP,0) || findSelfHeadClearanceIssue(points,SAMPLE_STEP,0)) throw new Error('Moving self-contact: '+id);
      for (let j=0;j<i;j++) if (arrowsCollide(moving,{id:'self-part',path:parts[j]},SAMPLE_STEP,0)) throw new Error('Portal body self-contact: '+id);
      for (const device of level.devices) {
        if (device.kind==='countdown' && device.initialCount-removed>0 && squareContact(points,device.at,i===parts.length-1) && !countdownCollision) countdownCollision={kind:'countdown',id:device.id};
      }
    }
    // Contacts within the same sampled movement frame are simultaneous; the
    // explicit tie policy favors an ordinary arrow collision. Earlier frames
    // always win, so a blocker met first still has its no-heart outcome.
    const collision=resolveSimultaneousContacts(arrowCollision,countdownCollision);
    if (collision) return { ...move, kind:'blocked', distance:Math.max(0,t-SAMPLE_STEP), collision, blockedBy:collision.id };
    if (kind==='exit' && parts.length) {
      const all=parts.flat(); const width=level.puzzle.width; const height=level.puzzle.height;
      if (all.every((point)=>point.x>width+.5)||all.every((point)=>point.x<-.5)||all.every((point)=>point.y>height+.5)||all.every((point)=>point.y<-.5)) return { ...move, distance:t };
    }
  }
  return move;
}

export function transitionLab(state: LabState, id: string, move: LabMove): LabState {
  if (move.kind==='blocked') return { remaining:[...state.remaining] };
  return { remaining:state.remaining.filter((entry)=>entry!==id) };
}

export function validateLab(level: LabLevel): void {
  const validationKey = JSON.stringify([level.puzzle, level.devices]);
  if (validatedLevelKeys.has(validationKey)) return;
  validateLevel(level.puzzle);
  if (level.puzzle.grid?.spacing!==1 || level.puzzle.grid.pathOffset!==0 || level.puzzle.grid.origin.x!==0 || level.puzzle.grid.origin.y!==0) throw new Error('Lab requires the true visible grid');
  for (const arrow of level.puzzle.arrows) for (let i=1;i<arrow.path.length;i++) {
    const dx=Math.abs(arrow.path[i].x-arrow.path[i-1].x); const dy=Math.abs(arrow.path[i].y-arrow.path[i-1].y);
    if (!((dx===0&&dy===1)||(dy===0&&dx===1)||(dx===1&&dy===1))) throw new Error(`Lab route ${arrow.id} must use unit orthogonal or 45-degree steps`);
  }
  const ids=new Set<string>(); const portals=level.devices.filter((device)=>device.kind==='portal');
  if (portals.length!==0&&portals.length!==2) throw new Error('A lab puzzle supports exactly one reciprocal portal pair');
  for (const device of level.devices) {
    if (ids.has(device.id)||level.puzzle.arrows.some((arrow)=>arrow.id===device.id)) throw new Error('Duplicate device id'); ids.add(device.id);
    if (!Number.isInteger(device.at.x)||!Number.isInteger(device.at.y)||device.at.x<0||device.at.y<0||device.at.x>level.puzzle.width||device.at.y>level.puzzle.height) throw new Error('Off-grid device');
    if (level.devices.some((other)=>other!==device&&length(other.at,device.at)<1)) throw new Error('Device overlap');
    if (level.puzzle.arrows.some((arrow)=>pointToPolylineDistance(device.at,arrow.path,0)<.65)) throw new Error('Device overlaps stationary arrow: '+device.id);
    if (device.kind==='countdown') {
      if (!Number.isSafeInteger(device.initialCount)||device.initialCount<=0) throw new Error(`Countdown ${device.id} must have a positive integer value`);
      if (device.initialCount>=level.puzzle.arrows.length) throw new Error(`Countdown ${device.id} cannot reach zero before the last remaining arrow`);
    }
    if (device.kind==='portal') {
      const other=level.devices.find((entry)=>entry.id===device.partner);
      if (!other||other.kind!=='portal'||other.partner!==device.id||other===device) throw new Error('Unpaired portal');
    }
  }
  for(const blocker of level.devices.filter((device)=>device.kind==='countdown')) {
    const isolated:LabLevel={...level,devices:level.devices.filter((device)=>device.id===blocker.id||device.kind==='hole'||device.kind==='portal')};
    const matters=level.puzzle.arrows.some((arrow)=>simulateLabMove(isolated,{remaining:[arrow.id]},arrow.id,0).blockedBy===blocker.id);
    if(!matters)throw new Error(`Countdown blocker ${blocker.id} does not obstruct any arrow route`);
  }
  if(portals.length===2) {
    const staticRoutes:LabLevel={...level,devices:level.devices.filter((device)=>device.kind!=='countdown')};
    for(const arrow of level.puzzle.arrows) {
      const route=simulateLabMove(staticRoutes,{remaining:[arrow.id]},arrow.id,0);
      if(route.blockedBy?.startsWith('portal-loop:'))throw new Error(`Nonterminating portal route for arrow ${arrow.id}: ${route.blockedBy}`);
    }
  }
  if (validatedLevelKeys.size >= 64) validatedLevelKeys.clear();
  validatedLevelKeys.add(validationKey);
}

export type LabAudit = {
  exact:true; states:number; transitions:number; terminalStates:number; deadlocks:Array<{state:LabState;witness:string[]}>;
  initialActions:number; witness:string[]; cycles:0; countdownUnlocks:Array<{id:string;initial:number;afterSuccessfulRemovals:number}>;
  portalWitnesses:Array<{arrowId:string;portals:string[];direction:string}>; absorptionWitnesses:string[];
};

const MAX_EXACT_LAB_STATES = 100_000;
const auditCache=new Map<string,LabAudit>();
function popcount(value:bigint):number { let count=0; for(let bits=value;bits;bits&=bits-1n)count++; return count; }

/**
 * Complete reachable-state audit. The state graph is still enumerated exactly,
 * but legal transitions are accelerated by decomposing independent stationary
 * obstacles: pairwise arrow sweeps are static, while countdown blockers are
 * evaluated once for each successful-removal rank. A move is legal iff no
 * remaining arrow blocks it and no blocker active at that rank blocks it.
 * This is valid only because exits, holes, and portal routes are static and a
 * successful action removes exactly one whole arrow; future moving mechanics
 * must use a different audited transition model.
 */
export function auditLab(level:LabLevel,limit=MAX_EXACT_LAB_STATES):LabAudit {
  validateLab(level);
  const cacheKey=JSON.stringify([level.puzzle,level.devices,limit]);const cached=auditCache.get(cacheKey);
  if(cached)return {...cached,deadlocks:cached.deadlocks.map((entry)=>({state:{remaining:[...entry.state.remaining]},witness:[...entry.witness]})),witness:[...cached.witness],portalWitnesses:cached.portalWitnesses.map((entry)=>({...entry,portals:[...entry.portals]})),absorptionWitnesses:[...cached.absorptionWitnesses],countdownUnlocks:cached.countdownUnlocks.map((entry)=>({...entry}))};
  const arrows=level.puzzle.arrows; const n=arrows.length;
  if(n>30) throw new Error('Exact Mechanics Lab audit supports at most 30 arrows per puzzle');
  const noCountdown:LabLevel={...level,devices:level.devices.filter((device)=>device.kind!=='countdown')};
  const countdowns=level.devices.filter((device):device is Extract<LabLevel['devices'][number],{kind:'countdown'}>=>device.kind==='countdown');
  const baseMoves=arrows.map((arrow)=>simulateLabMove(noCountdown,{remaining:[arrow.id]},arrow.id,0));
  const arrowBlockers=arrows.map(()=>0n);const blockedCountdowns=arrows.map(()=>new Set<string>());
  // Use the same sampled material route, labFrame, and collision predicates as
  // gameplay, but sweep once per arrow and collect every static obstacle hit.
  // This replaces n separate simulator runs for each arrow and each countdown
  // stage without changing the exact state graph or collision rules.
  for(let i=0;i<n;i++) {
    const move=baseMoves[i];
    for(let travel=0;travel<=move.distance+SAMPLE_STEP;travel+=SAMPLE_STEP) {
      const t=Math.min(travel,move.distance);const parts=labFrame(move,t);
      for(let p=0;p<parts.length;p++) {
        const points=parts[p];const moving:Arrow={id:arrows[i].id,path:points};
        for(let j=0;j<n;j++)if(j!==i&&!(arrowBlockers[i]&(1n<<BigInt(j)))&&arrowsCollide(moving,arrows[j],SAMPLE_STEP,0))arrowBlockers[i]|=1n<<BigInt(j);
        for(const blocker of countdowns)if(!blockedCountdowns[i].has(blocker.id)&&squareContact(points,blocker.at,p===parts.length-1))blockedCountdowns[i].add(blocker.id);
      }
    }
  }
  const environmentLegal=Array.from({length:n},(_,rank)=>arrows.map((_,i)=>!countdowns.some((blocker)=>blocker.initialCount>rank&&blockedCountdowns[i].has(blocker.id))));
  const initialMask=(1n<<BigInt(n))-1n; const masks=[initialMask]; const indices=new Map<bigint,number>([[initialMask,0]]);
  const edges:number[][]=[]; const witnesses:string[][]=[[]]; let transitions=0;const portalEvidence=new Map<string,LabAudit['portalWitnesses'][number]>();const absorptionEvidence=new Set<string>();
  for(let i=0;i<masks.length;i++) {
    const remaining=masks[i]; const rank=n-popcount(remaining); const outgoing:number[]=[];
    for(let j=0;j<n;j++) {
      const bit=1n<<BigInt(j); if(!(remaining&bit)||!environmentLegal[rank][j]) continue;
      // A selected arrow never counts as an obstacle to its own movement.
      const blockers=arrowBlockers[j]& (remaining^bit); if(blockers!==0n) continue;
      const next=remaining^bit; let nextIndex=indices.get(next);
      if(nextIndex===undefined) {
        if(masks.length>=limit) throw new Error(`Exact lab state audit truncated at ${limit} states`);
        nextIndex=masks.length; indices.set(next,nextIndex); masks.push(next);
        const move=baseMoves[j];witnesses.push([...witnesses[i],`${arrows[j].id}: ${move.kind}${move.portals.length?' via '+move.portals.join('→'):''}`]);
      }
      const move=baseMoves[j];if(move.portals.length)portalEvidence.set(arrows[j].id,{arrowId:arrows[j].id,portals:[...move.portals],direction:directionName(exitDirection(arrows[j]))});if(move.kind==='absorbed')absorptionEvidence.add(arrows[j].id);
      outgoing.push(nextIndex); transitions++;
    }
    edges[i]=outgoing;
  }
  const order=masks.map((mask,index)=>({index,remaining:popcount(mask)})).sort((a,b)=>a.remaining-b.remaining); const canWin=new Set<number>();
  for(const entry of order) if(entry.remaining===0||edges[entry.index].some((next)=>canWin.has(next))) canWin.add(entry.index);
  const deadlocks=masks.flatMap((mask,index)=>mask!==0n&&!canWin.has(index)?[{state:{remaining:arrows.filter((_,i)=>(mask&(1n<<BigInt(i)))!==0n).map((arrow)=>arrow.id)},witness:witnesses[index]}]:[]);
  const witnessIndex=masks.findIndex((mask)=>mask===0n); const rankAtStart=level.devices.filter((device)=>device.kind==='countdown').map((device)=>({id:device.id,initial:device.initialCount,afterSuccessfulRemovals:device.initialCount}));
  const portalWitnesses:LabAudit['portalWitnesses']=[...portalEvidence.values()].sort((a,b)=>a.arrowId.localeCompare(b.arrowId)); const absorptionWitnesses=[...absorptionEvidence].sort();
  const result:LabAudit={exact:true,states:masks.length,transitions,terminalStates:witnessIndex<0?0:1,deadlocks,initialActions:edges[0].length,witness:witnessIndex<0?[]:witnesses[witnessIndex],cycles:0,countdownUnlocks:rankAtStart,portalWitnesses,absorptionWitnesses};
  if(deadlocks.length===0){if(auditCache.size>=20)auditCache.clear();auditCache.set(cacheKey,result);}
  return result;
}

/** Release-gate helper: incomplete or deadlocking state graphs cannot certify a lab level. */
export function assertLabSolvable(level:LabLevel,limit=MAX_EXACT_LAB_STATES):LabAudit {
  const result=auditLab(level,limit);
  if(result.deadlocks.length) {
    const first=result.deadlocks[0];
    throw new Error(`Lab ${level.id} has ${result.deadlocks.length} reachable deadlock state(s); remaining arrows: ${first.state.remaining.join(', ')}; reaching sequence: ${first.witness.join(' → ')||'(initial board)'}`);
  }
  if(result.terminalStates!==1||result.witness.length!==level.puzzle.arrows.length)throw new Error(`Lab ${level.id} has no complete removal certificate`);
  return result;
}

export type MonotonicMechanicsCertificate = {
  method: 'monotonic-mechanics-certificate';
  completeGuarantee: true;
  arrowCount: number;
  initialLegalMoves: string[];
  witness: Array<{ arrowId: string; outcome: 'exit' | 'absorbed'; portals: string[]; removalsAfter: number }>;
  countdownUnlocks: Array<{ id: string; initial: number; afterSuccessfulRemovals: number }>;
  portalInteractions: Array<{ arrowId: string; portals: string[]; direction: string }>;
  absorptionArrows: string[];
  assumptions: readonly string[];
};

/**
 * Complete-state guarantee for the approved removal-only mechanics (holes,
 * one reciprocal portal pair, and countdown blockers). It constructs and
 * replays a full witness with the runtime simulator, then proves monotonicity:
 * every successful action removes one arrow; arrow removal only deletes swept
 * obstacles; countdowns only expire; and device routes/terminal outcomes are
 * static. Thus, for any reachable nonempty state, its earliest still-present
 * witness arrow has no more blockers and no less countdown progress than when
 * that arrow succeeded in the witness. Repeating yields completion. This is a
 * proof, not an exhaustive state enumeration, and must not be used for mutable
 * routes, switches, gates, or mechanics that add obstacles.
 */
export function certifyMonotonicMechanics(level: LabLevel, proposedWitness?: readonly string[]): MonotonicMechanicsCertificate {
  validateLab(level);
  const cacheKey = JSON.stringify([level.puzzle, level.devices, proposedWitness ?? null]);
  const cached = monotonicCertificateCache.get(cacheKey);
  if (cached) return { ...cached, initialLegalMoves: [...cached.initialLegalMoves], witness: cached.witness.map((entry) => ({ ...entry, portals: [...entry.portals] })), countdownUnlocks: cached.countdownUnlocks.map((entry) => ({ ...entry })), portalInteractions: cached.portalInteractions.map((entry) => ({ ...entry, portals: [...entry.portals] })), absorptionArrows: [...cached.absorptionArrows], assumptions: [...cached.assumptions] };
  const ids = level.puzzle.arrows.map(({ id }) => id);
  const initial: LabState = { remaining: [...ids] };
  if (proposedWitness && (proposedWitness.length !== ids.length || new Set(proposedWitness).size !== ids.length || ids.some((id) => !proposedWitness.includes(id)))) {
    throw new Error('Monotonic certificate witness must contain every arrow exactly once');
  }
  let state: LabState = initial;
  const witness: MonotonicMechanicsCertificate['witness'] = [];
  const initialLegalMoves: string[] = [];
  for (const id of ids) if (simulateLabMove(level, initial, id).kind !== 'blocked') initialLegalMoves.push(id);
  const portalInteractions = new Map<string, MonotonicMechanicsCertificate['portalInteractions'][number]>();
  const absorptionArrows = new Set<string>();
  while (state.remaining.length) {
    const prescribedId = proposedWitness?.[witness.length];
    const candidateIds = prescribedId ? [prescribedId] : [...state.remaining].sort();
    let selected: { id: string; move: LabMove } | undefined;
    for (const id of candidateIds) {
      if (!state.remaining.includes(id)) throw new Error(`Monotonic witness repeats a removed arrow: ${id}`);
      const move = simulateLabMove(level, state, id);
      if (move.kind !== 'blocked') { selected = { id, move }; break; }
      if (prescribedId) throw new Error(`Monotonic witness arrow ${id} is blocked by ${move.blockedBy ?? 'an obstacle'}`);
    }
    if (!selected) throw new Error(`Monotonic certificate found no legal continuation; remaining: ${state.remaining.join(', ')}`);
    const next = transitionLab(state, selected.id, selected.move);
    if (next.remaining.length !== state.remaining.length - 1 || next.remaining.includes(selected.id)) throw new Error(`Invalid removal transition for ${selected.id}`);
    if (selected.move.portals.length) portalInteractions.set(selected.id, { arrowId: selected.id, portals: [...selected.move.portals], direction: directionName(exitDirection(level.puzzle.arrows.find(({ id }) => id === selected.id)!)) });
    if (selected.move.kind === 'absorbed') absorptionArrows.add(selected.id);
    witness.push({ arrowId: selected.id, outcome: selected.move.kind === 'absorbed' ? 'absorbed' : 'exit', portals: [...selected.move.portals], removalsAfter: ids.length - next.remaining.length });
    state = next;
  }
  if (!initialLegalMoves.length || witness.length !== ids.length) throw new Error('Monotonic certificate did not produce a full completion witness');
  const countdownUnlocks = level.devices.flatMap((device) => device.kind === 'countdown'
    ? [{ id: device.id, initial: device.initialCount, afterSuccessfulRemovals: device.initialCount }]
    : []);
  const result: MonotonicMechanicsCertificate = {
    method: 'monotonic-mechanics-certificate', completeGuarantee: true, arrowCount: ids.length,
    initialLegalMoves, witness, countdownUnlocks,
    portalInteractions: [...portalInteractions.values()].sort((a, b) => a.arrowId.localeCompare(b.arrowId)),
    absorptionArrows: [...absorptionArrows].sort(),
    assumptions: [
      'Each successful action removes exactly one complete arrow.',
      'Remaining arrows and active countdown blockers are the only removable solid obstacles.',
      'Arrow routes, holes, and reciprocal portal endpoints are static and deterministic.',
      'Removing arrows cannot redirect travel or introduce an obstacle; countdown values only decrease.',
      'Every witness step was replayed through simulateLabMove and transitionLab.',
      'The simulator constructs each arrow route from frozen puzzle geometry and static device definitions before checking removable obstacles.',
    ],
  };
  if (monotonicCertificateCache.size >= 32) monotonicCertificateCache.clear();
  monotonicCertificateCache.set(cacheKey, result);
  return { ...result, initialLegalMoves: [...result.initialLegalMoves], witness: result.witness.map((entry) => ({ ...entry, portals: [...entry.portals] })), countdownUnlocks: result.countdownUnlocks.map((entry) => ({ ...entry })), portalInteractions: result.portalInteractions.map((entry) => ({ ...entry, portals: [...entry.portals] })), absorptionArrows: [...result.absorptionArrows], assumptions: [...result.assumptions] };
}

function directionName(direction:Point):string {
  const x=Math.sign(direction.x),y=Math.sign(direction.y);
  const names:Record<string,string>={'1,0':'east','-1,0':'west','0,-1':'north','0,1':'south','1,-1':'northeast','-1,-1':'northwest','1,1':'southeast','-1,1':'southwest'};
  const result=names[`${x},${y}`]; if(!result) throw new Error('Invalid portal direction'); return result;
}
