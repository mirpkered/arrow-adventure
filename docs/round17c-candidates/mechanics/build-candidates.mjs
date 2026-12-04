import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, quality, engine, labTypes, geometry] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
  ]);
  const current = new Map(catalog.CURATED_LEVELS.map((e) => [e.number, e]));
  const labs = JSON.parse(readFileSync('src/game/designLab/content.json', 'utf8'));
  const labById = new Map(labs.map((e) => [e.id, e]));
  const selections = [
    [12, 'design-nested-tangle-001'],
    [13, 'design-interlocking-maze-001'],
    [14, 'design-nested-tangle-001'],
    [15, 'design-locked-tangle-001'],
    [16, 'design-interlocking-maze-001'],
    [17, 'design-branching-tangle-001'],
  ];
  const digest = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex');
  const convertBase = (n, sourceId) => {
    const old = current.get(n); const base = structuredClone(labById.get(sourceId));
    base.puzzle.number = n;
    base.puzzle.arrows = base.puzzle.arrows.map((a, i) => ({ ...a, id: `r${n}-${String(i + 1).padStart(2, '0')}` }));
    const arrows = base.puzzle.arrows;
    const remapDeviceIds = new Map(base.devices.map((d, i) => [d.id, d.kind === 'portal' ? (i === 0 ? 'P' : 'Q') : `${d.kind}-${i + 1}`]));
    const devices = base.devices.map((d) => ({ ...d, id: remapDeviceIds.get(d.id), ...(d.kind === 'portal' ? { partner: remapDeviceIds.get(d.partner) } : {}) }));
    return { id: old.id, number: n, catalogVersion: old.catalogVersion, contentVersion: old.contentVersion + 1,
      chapterId: old.chapterId, title: old.title, difficulty: old.difficulty,
      designNote: `Round 17C device-first candidate adapted from ${sourceId}; independently shaped route families are preserved and devices are placed as composition anchors.`,
      composition: 'abstract', footprint: [[{x:0,y:0},{x:base.puzzle.width,y:0},{x:base.puzzle.width,y:base.puzzle.height},{x:0,y:base.puzzle.height}]],
      authoringSeed: 17300 + n, puzzle: base.puzzle, devices, mechanicIntroduction: old.mechanicIntroduction };
  };
  const pointClear = (entry, p) => entry.puzzle.arrows.every((a) => geometry.pointToPolylineDistance(p, a.path, 0) >= .65);
  const cloneDevices = (entry, devices) => ({ id: entry.id, title: entry.title, group: 'Campaign Candidate', purpose: entry.mechanicIntroduction, puzzle: entry.puzzle, devices });
  const testProof = (entry) => {
    const lab = cloneDevices(entry, entry.devices ?? []);
    engine.validateLab(lab);
    const exact = entry.puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS;
    const audit = exact ? engine.assertLabSolvable(lab) : engine.certifyMonotonicMechanics(lab, entry.mechanicWitness);
    const witnessIds = exact ? audit.witness.map((s) => s.split(':',1)[0]) : audit.witness.map((s) => s.arrowId);
    let state = labTypes.initialLabState(lab); const replay = [];
    for (const id of witnessIds) {
      const move = engine.simulateLabMove(lab, state, id);
      if (move.kind === 'blocked') throw new Error(`Witness blocked at ${id}: ${move.collision?.kind}`);
      state = engine.transitionLab(state, id, move);
      replay.push({ arrowId: id, outcome: move.kind, portals: move.portals, removalsAfter: entry.puzzle.arrows.length - state.remaining.length });
    }
    if (state.remaining.length) throw new Error('Simulator witness replay incomplete');
    return { method: exact ? 'exact-reachable-state-enumeration' : 'complete-monotonic-mechanics-certificate', states: exact ? audit.states : undefined,
      transitions: exact ? audit.transitions : undefined, initialActions: exact ? audit.initialActions : audit.initialLegalMoves.length,
      witness: replay, absorbed: replay.filter((x) => x.outcome === 'absorbed').map((x) => x.arrowId), portalInteractions: replay.flatMap((x) => x.portals.map((p) => ({arrowId:x.arrowId, portal:p}))),
      countdownUnlocks: exact ? audit.countdownUnlocks : audit.countdownUnlocks };
  };
  const entries = [];
  for (const [n, sourceId] of selections) {
    const entry = convertBase(n, sourceId);
    // Device-first placements are searched around actual authored paths, and only retained after runtime proof/replay.
    if (n === 12 || n === 13) {
      const holeCount = n === 12 ? 1 : 2;
      const possible = [];
      for (let y=0;y<=entry.puzzle.height;y++) for (let x=0;x<=entry.puzzle.width;x++) {
        const at={x,y}; if(!pointClear(entry,at)) continue;
        const devices=[{id:'hole-1',kind:'hole',at}];
        const lab=cloneDevices(entry,devices);
        try { engine.validateLab(lab); } catch { continue; }
        const absorbers=entry.puzzle.arrows.filter((a)=>engine.simulateLabMove(lab,{remaining:[a.id]},a.id).kind==='absorbed').map((a)=>a.id);
        if(absorbers.length) possible.push({at,absorbers});
      }
      let found;
      const combinations = holeCount === 1 ? possible.map((a)=>[a]) : possible.flatMap((a,i)=>possible.slice(i+1).map((b)=>[a,b]));
      for (const combo of combinations) {
        const devices=combo.map((p,i)=>({id:`hole-${i+1}`,kind:'hole',at:p.at}));
        entry.devices=devices;
        try { const proof=testProof(entry); if(proof.absorbed.length >= (n===12?1:2)) { found=proof; break; } } catch {}
      }
      if (!found) throw new Error(`Level ${n}: unable to find a meaningful ${holeCount}-hole placement`);
      entry.mechanicWitness=found.witness.map((x)=>x.arrowId);
      entry._proof=found;
    }
    if (n === 14) {
      const candidates=[];
      for (let y=0;y<=entry.puzzle.height;y++) for(let x=0;x<=entry.puzzle.width;x++) {
        const at={x,y};if(!pointClear(entry,at))continue;
        const device={id:'count-4',kind:'countdown',at,initialCount:4};
        const lab=cloneDevices(entry,[device]);
        try { engine.validateLab(lab); } catch { continue; }
        const blocked=entry.puzzle.arrows.filter((a)=>engine.simulateLabMove(lab,{remaining:[a.id]},a.id,0).blockedBy===device.id).length;
        if(blocked)candidates.push({at,blocked});
      }
      let found;
      for(const c of candidates) {entry.devices=[{id:'count-4',kind:'countdown',at:c.at,initialCount:4}];try{found=testProof(entry);if(found.countdownUnlocks.length)break;}catch{} }
      if(!found)throw new Error('Level 14: no valid countdown placement');
      entry.mechanicWitness=found.witness.map((x)=>x.arrowId);entry._proof=found;
    }
    if (n === 15) {
      entry.devices = entry.devices.map((d)=>d.kind==='countdown'?{...d,initialCount:d.id==='countdown-1'?4:9}:d);
      const proof=testProof(entry);entry.mechanicWitness=proof.witness.map((x)=>x.arrowId);entry._proof=proof;
    }
    if (n === 16 || n === 17) {
      const eligible=[];
      for(const arrow of entry.puzzle.arrows) {
        const end=arrow.path.at(-1), prior=arrow.path.at(-2);const dx=Math.sign(end.x-prior.x),dy=Math.sign(end.y-prior.y);
        for(let k=1;k<=Math.max(entry.puzzle.width,entry.puzzle.height);k++) {
          const at={x:end.x+dx*k,y:end.y+dy*k};if(at.x<0||at.y<0||at.x>entry.puzzle.width||at.y>entry.puzzle.height)break;
          if(pointClear(entry,at))eligible.push({at,arrowId:arrow.id,k,dir:[dx,dy]});
        }
      }
      const pairs=[];
      for(let i=0;i<eligible.length;i++)for(let j=i+1;j<eligible.length;j++)if(Math.hypot(eligible[i].at.x-eligible[j].at.x,eligible[i].at.y-eligible[j].at.y)>2) pairs.push([eligible[i],eligible[j]]);
      // Prefer separated pairs with support from distinct arrows, then test full complete proof.
      pairs.sort((a,b)=>Number(b[0].arrowId!==b[1].arrowId)-Number(a[0].arrowId!==a[1].arrowId)||Math.hypot(b[0].at.x-b[1].at.x,b[0].at.y-b[1].at.y)-Math.hypot(a[0].at.x-a[1].at.x,a[0].at.y-a[1].at.y));
      let found;
      for(const [a,b] of pairs.slice(0,120)) {
        entry.devices=[{id:'P',kind:'portal',at:a.at,partner:'Q'},{id:'Q',kind:'portal',at:b.at,partner:'P'}];
        try { const proof=testProof(entry); if(proof.portalInteractions.length >= (n===16?1:2)) {found=proof;entry._portalSupport=[a,b];break;} } catch {}
      }
      if(!found)throw new Error(`Level ${n}: no verified portal pair found from ${pairs.length} candidates`);
      entry.mechanicWitness=found.witness.map((x)=>x.arrowId);entry._proof=found;
    }
    const lab=quality.asQualityLab(entry);const route=quality.routeMetrics(entry.puzzle);const deps=quality.analyzeDependencies(lab);
    const proof=entry._proof ?? testProof(entry);
    const definition={...entry};delete definition._proof;delete definition._portalSupport;
    const result={id:entry.id,title:entry.title,number:n,contentVersion:entry.contentVersion,sourceDesign:sourceId,method:'hybrid candidate: frozen independent-route reference with device positions searched against the actual authored geometry',
      grid:{width:entry.puzzle.width,height:entry.puzzle.height},arrowCount:entry.puzzle.arrows.length,devices:entry.devices,
      geometry:{routeUnits:route.totalRouteLength,totalSegments:route.segmentCount,occupiedIntersections:route.occupiedIntersections,intersectionCoverage:route.intersectionCoverage,cellCoverage:route.cellCoverage,largestEmptyComponent:route.spaceUse.largestEmptyComponent,routeLengths:route.routeLengths,directionSegments:route.segmentDirections,straightArrows:entry.puzzle.arrows.filter(a=>a.path.length===2).length},
      dependencies:{edges:deps.edgeCount,depth:deps.dependencyDepth,arrowsWithMultipleBlockers:deps.arrowsWithMultipleBlockers,arrowsUnlockingMultiple:deps.arrowsUnlockingMultiple},
      proof,geometryFingerprint:digest(entry.puzzle),contentFingerprint:digest({id:entry.id,catalogVersion:entry.catalogVersion,contentVersion:entry.contentVersion,puzzle:entry.puzzle,devices:entry.devices,mechanicIntroduction:entry.mechanicIntroduction}),definition};
    entries.push(result);
    console.log(JSON.stringify({number:n,devices:entry.devices,arrows:entry.puzzle.arrows.length,proof:proof.method,initialActions:proof.initialActions,absorbed:proof.absorbed,portalInteractions:proof.portalInteractions.length, routeUnits:route.totalRouteLength, coverage:route.spaceUse.usableCellCoverage}));
  }
  writeFileSync('docs/round17c-candidates/mechanics/candidates.json',JSON.stringify({baselineSha:'47ca43cb314271bc3b289bff36cb2c15dd698037',schema:'round17c-mechanics-candidate-v1',entries},null,2)+'\n');
} catch (e) { console.error(e.stack ?? String(e)); process.exitCode=1; } finally { await server.close(); }
