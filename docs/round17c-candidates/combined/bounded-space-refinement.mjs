import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const directory = 'docs/round17c-candidates/combined';
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [authoring, space, geometry, rules, incremental, engine, quality, catalog] = await Promise.all([
    server.ssrLoadModule('/src/game/authoring/spaceFirstAuthoring.ts'),
    server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
    server.ssrLoadModule('/src/game/geometry.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/authoring/incrementalBlockerGraph.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/catalog.ts'),
  ]);
  const results = [];
  for (const number of [18, 19, 20]) {
    const file = `${directory}/level-${number}.json`;
    const record = JSON.parse(readFileSync(file, 'utf8'));
    const lab = record.level;
    const base = { ...lab.puzzle, arrows: lab.puzzle.arrows.map((arrow) => ({ ...arrow, path: arrow.path.map((point) => ({ ...point })) })) };
    const before = space.analyzeSpaceFirstComposition(base, lab.devices);
    const baseGraph = rules.buildExitBlockers(base);
    const baseProof = engine.certifyMonotonicMechanics(lab);
    const seed = 173100 + number;
    const proposals = authoring.proposeSpaceFirstRoutes(base.width, base.height, seed, 500, Math.min(8, Math.max(base.width, base.height)));
    const ranked = [];
    const routeId = `c${number}-extra-01`;
    for (const proposal of proposals) {
      const arrow = { id: routeId, path: proposal.path };
      try { rules.validateArrow(arrow, base.width, base.height, base.number, base.grid); } catch { continue; }
      if (base.arrows.some((other) => geometry.arrowsCollide(arrow, other, 0, base.grid?.pathOffset))) continue;
      if (lab.devices.some(({ at }) => geometry.pointToPolylineDistance(at, arrow.path, 0) < .65)) continue;
      if (!rules.simulateMove(arrow, [], base.width, base.height, base.grid).ok) continue;
      const neighbors = new Set();
      for (const other of base.arrows) for (let left = 1; left < arrow.path.length; left++) for (let right = 1; right < other.path.length; right++) {
        if (geometry.segmentDistance({ a: arrow.path[left-1], b: arrow.path[left] }, { a: other.path[right-1], b: other.path[right] }) <= 1.5) neighbors.add(other.id);
      }
      if (neighbors.size < 2) continue;
      const trialPuzzle = { ...base, arrows: [...base.arrows, arrow] };
      const after = space.analyzeSpaceFirstComposition(trialPuzzle, lab.devices);
      if (after.occupiedCells <= before.occupiedCells || after.largestEmptyComponent >= before.largestEmptyComponent && after.usableCellCoverage <= before.usableCellCoverage) continue;
      const screen = incremental.screenStaticArrowAddition(base, arrow, baseGraph);
      if (!screen.valid || screen.blockerEdges < [...baseGraph.values()].reduce((n, set) => n + set.size, 0) + 1) continue;
      const score = space.scoreSpaceFirstContribution(before, after, neighbors.size);
      ranked.push({ arrow, family: proposal.family, neighbors: [...neighbors].sort(), after, screen, score });
    }
    ranked.sort((a, b) => b.score-a.score || b.after.usableCellCoverage-a.after.usableCellCoverage || a.family.localeCompare(b.family) || a.arrow.path.map(({x,y})=>`${x}:${y}`).join('|').localeCompare(b.arrow.path.map(({x,y})=>`${x}:${y}`).join('|')));

    let accepted;
    let fullCertificatesTried = 0;
    for (const candidate of ranked.slice(0, 22)) {
      for (const orientedPath of [candidate.arrow.path, [...candidate.arrow.path].reverse()]) {
        const arrow = { ...candidate.arrow, path: orientedPath };
        const nextLab = { ...lab, puzzle: { ...base, arrows: [...base.arrows, arrow] } };
        try {
          engine.validateLab(nextLab);
          const proof = engine.certifyMonotonicMechanics(nextLab);
          fullCertificatesTried++;
          if (!proof.completeGuarantee || proof.witness.length !== nextLab.puzzle.arrows.length) continue;
          const portalAbsorptions = proof.witness.filter((step) => step.outcome === 'absorbed' && step.portals.length);
          if (number >= 19 && !portalAbsorptions.length) continue;
          if (number === 18 && !proof.absorptionArrows.length) continue;
          const checkStages = proof.witness.map(({ arrowId }) => arrowId);
          const countdownEvidence = nextLab.devices.filter((device) => device.kind === 'countdown').map((device) => {
            const arrowsBlocked = new Map();
            for (let removed = 0; removed < device.initialCount; removed++) {
              const cleared = new Set(checkStages.slice(0, removed));
              const state = { remaining: nextLab.puzzle.arrows.map(({ id }) => id).filter((id) => !cleared.has(id)) };
              for (const id of state.remaining) {
                const move = engine.simulateLabMove(nextLab, state, id);
                if (move.kind === 'blocked' && move.blockedBy === device.id) arrowsBlocked.set(id, removed);
              }
            }
            const cleared = new Set(checkStages.slice(0, device.initialCount));
            const afterState = { remaining: nextLab.puzzle.arrows.map(({ id }) => id).filter((id) => !cleared.has(id)) };
            const newlyLegal = [...arrowsBlocked.keys()].filter((id) => afterState.remaining.includes(id) && engine.simulateLabMove(nextLab, afterState, id).kind !== 'blocked');
            return { id: device.id, initialCount: device.initialCount, blockedBeforeExpiry: [...arrowsBlocked.keys()], newlyLegalAfterExpiry: newlyLegal };
          });
          if (countdownEvidence.some((evidence) => !evidence.blockedBeforeExpiry.length || !evidence.newlyLegalAfterExpiry.length)) continue;
          const after = space.analyzeSpaceFirstComposition(nextLab.puzzle, nextLab.devices);
          const currentCampaign = catalog.CURATED_LEVELS.find((entry) => entry.number === number);
          const w=nextLab.puzzle.width, h=nextLab.puzzle.height;
          const campaignEntry = { ...currentCampaign, contentVersion: currentCampaign.contentVersion + 1,
            designNote: `Round 17C isolated local space-refinement candidate from ${record.source}; one new ${candidate.family} route was screened for occupancy, gaps, neighbors, mechanics, and complete witness.`,
            footprint: [[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}]],
            puzzle: nextLab.puzzle, devices: nextLab.devices, mechanicWitness: proof.witness.map(({arrowId})=>arrowId) };
          catalog.validateCuratedLevels(catalog.CURATED_LEVELS.map((entry)=>entry.number===number?campaignEntry:entry));
          accepted = { arrow, family: candidate.family, neighbors: candidate.neighbors, incrementalScreen: { method: 'incremental-static-blocker-DAG-screen', complete: true, blockerEdges: candidate.screen.blockerEdges, witnessLength: candidate.screen.removalSequence.length }, proof, countdownEvidence, portalAbsorptions, after, campaignContentVersion: campaignEntry.contentVersion };
          break;
        } catch { /* full mechanic proof or campaign gate rejects this local insertion */ }
      }
      if (accepted) break;
    }
    record.refinementAttempt = { seed, proposals: proposals.length, viableAfterGeometryAndGapFilter: ranked.length, fullCertificatesTried, accepted: Boolean(accepted), policy: '500 deterministic proposals; ranked with spaceFirstQuality; static incremental blocker-DAG screen; at most 22 candidates × 2 orientations receive full mechanic proof and full catalog validation.' };
    if (accepted) {
      record.level.puzzle.arrows.push(accepted.arrow);
      record.level.puzzle.arrows.sort((a,b)=>a.id.localeCompare(b.id));
      record.proof = accepted.proof;
      record.metrics = accepted.after;
      record.fingerprint = createHash('sha256').update(JSON.stringify({ id: record.level.id, number, puzzle: record.level.puzzle, devices: record.level.devices })).digest('hex');
      record.verifiedFingerprint = record.fingerprint;
      record.refinement = { addedArrow: accepted.arrow, family: accepted.family, neighborArrowIds: accepted.neighbors, method: accepted.incrementalScreen.method, incrementalScreen: accepted.incrementalScreen, proofMethod: 'complete-monotonic-mechanics-certificate', proofWitness: accepted.proof.witness, countdownStageEvidence: accepted.countdownEvidence, portalAbsorptions: accepted.portalAbsorptions, before, after: accepted.after, gain: { routeLength: +(accepted.after.totalRouteLength - before.totalRouteLength).toFixed(3), occupiedCells: accepted.after.occupiedCells - before.occupiedCells, usableCoverage: +(accepted.after.usableCellCoverage - before.usableCellCoverage).toFixed(4), largestEmptyComponent: accepted.after.largestEmptyComponent - before.largestEmptyComponent }, fullCampaignCatalogGate: true, candidateContentVersion: accepted.campaignContentVersion };
      results.push({ number, status: 'one local route accepted', seed, proposals: proposals.length, viable: ranked.length, fullCertificatesTried, arrow: accepted.arrow, family: accepted.family, neighbors: accepted.neighbors.length, gain: record.refinement.gain, newFingerprint: record.fingerprint, proofWitnessLength: accepted.proof.witness.length, portalAbsorptions: accepted.portalAbsorptions, countdownEvidence: accepted.countdownEvidence, catalogGate: true });
    } else {
      results.push({ number, status: 'baseline retained; no candidate passed all complete mechanic/campaign gates', seed, proposals: proposals.length, viable: ranked.length, fullCertificatesTried, unchangedFingerprint: record.fingerprint, baselineProofWitnessLength: baseProof.witness.length });
    }
    writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`);
  }
  writeFileSync(`${directory}/refinement-results.json`, `${JSON.stringify({ schema: 'round17c-bounded-combined-refinement-v1', results }, null, 2)}\n`);
  console.log(JSON.stringify(results, null, 2));
} finally { await server.close(); }
