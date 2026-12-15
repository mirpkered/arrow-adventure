import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const output = 'docs/round18-final-quality.json';
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const hash = (value) => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
mkdirSync('docs', { recursive: true });
try {
  const [catalog, rules, stateAudit, mechanics, mechanicTypes, quality, space, diagonal, weave, density, labs, design] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/rules.ts'), server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'), server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'), server.ssrLoadModule('/src/game/authoring/spaceFirstQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/diagonalGuidepost.ts'), server.ssrLoadModule('/src/game/authoring/weaveQuality.ts'),
    server.ssrLoadModule('/src/game/density.ts'), server.ssrLoadModule('/src/game/mechanicsLab/catalog.ts'), server.ssrLoadModule('/src/game/designLab/catalog.ts'),
  ]);
  const entries = catalog.CURATED_LEVELS;
  catalog.validateCuratedLevels(entries);
  const levels = [];
  for (const entry of entries) {
    const puzzle = entry.puzzle;
    const lab = { id: entry.id, title: entry.title, group: 'Round 18 final audit', purpose: entry.mechanicIntroduction ?? entry.designNote, puzzle, devices: entry.devices ?? [] };
    const levelReport = {
      number: entry.number, id: entry.id, title: entry.title, contentVersion: entry.contentVersion,
      grid: [puzzle.width, puzzle.height], arrowCount: puzzle.arrows.length, mechanics: entry.devices ?? [],
      fingerprints: { geometry: hash(puzzle), catalogContent: hash(catalog.catalogContentSignature(entry)) },
      diagonalUsage: diagonal.analyzeDiagonalUsage(puzzle),
      routeMetrics: quality.routeMetrics(puzzle),
      spaceUse: space.analyzeSpaceFirstComposition(puzzle),
      footprint: density.measureFootprintDensity(entry),
      spatialRelationships: weave.analyzeWeaveRelationships(puzzle),
      movementMetrics: rules.analyzeLevel(puzzle),
    };
    if (!(entry.devices?.length)) {
      const graph = stateAudit.auditBlockerGraph(puzzle);
      if (!graph.completeGuarantee || graph.removalSequence.length !== puzzle.arrows.length) throw new Error(`Level ${entry.number}: static blocker-DAG proof incomplete`);
      const replay = [];
      const byId = new Map(puzzle.arrows.map((arrow) => [arrow.id, arrow]));
      for (let i = 0; i < graph.removalSequence.length; i += 1) {
        const id = graph.removalSequence[i];
        const arrow = byId.get(id);
        const obstacles = graph.removalSequence.slice(i + 1).map((remaining) => byId.get(remaining));
        const result = rules.simulateMove(arrow, obstacles, puzzle.width, puzzle.height, puzzle.grid);
        if (!result.ok) throw new Error(`Level ${entry.number}: blocker-DAG witness replay blocked at ${id}`);
        replay.push(id);
      }
      levelReport.proof = { method: 'complete static blocker-DAG', completeGuarantee: graph.completeGuarantee, removalCount: graph.removalSequence.length, dependencyCycles: graph.dependencyCycles, witnessReplay: replay.length === puzzle.arrows.length };
    } else if (puzzle.arrows.length <= catalog.MAX_EXACT_MECHANICS_CAMPAIGN_ARROWS) {
      const exact = mechanics.assertLabSolvable(lab);
      let state = mechanicTypes.initialLabState(lab);
      const replay = [];
      for (const detail of exact.witness) {
        const id = detail.split(': ', 1)[0];
        const move = mechanics.simulateLabMove(lab, state, id);
        if (move.kind === 'blocked') throw new Error(`Level ${entry.number}: exact witness replay blocked at ${id}`);
        replay.push({ id, outcome: move.kind, portals: move.portals ?? [] });
        state = mechanics.transitionLab(state, id, move);
      }
      if (state.remaining.length) throw new Error(`Level ${entry.number}: exact witness did not clear board`);
      levelReport.proof = { method: 'exact reachable-state enumeration', exact: exact.exact, states: exact.states, transitions: exact.transitions, initialActions: exact.initialActions, terminalStates: exact.terminalStates, deadlocks: exact.deadlocks, witnessReplay: replay };
    } else {
      const cert = mechanics.certifyMonotonicMechanics(lab, entry.mechanicWitness);
      let state = mechanicTypes.initialLabState(lab);
      const replay = [];
      for (const step of cert.witness) {
        const move = mechanics.simulateLabMove(lab, state, step.arrowId);
        if (move.kind === 'blocked') throw new Error(`Level ${entry.number}: monotonic witness replay blocked at ${step.arrowId}`);
        replay.push({ arrowId: step.arrowId, outcome: move.kind, portals: move.portals ?? [] });
        state = mechanics.transitionLab(state, step.arrowId, move);
      }
      if (state.remaining.length) throw new Error(`Level ${entry.number}: monotonic witness did not clear board`);
      levelReport.proof = { method: cert.method, completeGuarantee: cert.completeGuarantee, assumptions: cert.assumptions, witness: replay, countdownUnlocks: cert.countdownUnlocks, portalInteractions: cert.portalInteractions, absorptionArrows: cert.absorptionArrows };
    }
    levels.push(levelReport);
  }
  const mechanicsArchive = JSON.parse(readFileSync('docs/archive/round-18-original-campaign/mechanics-lab-content.json', 'utf8'));
  const designArchive = JSON.parse(readFileSync('docs/archive/round-18-original-campaign/design-lab-content.json', 'utf8'));
  const archivedCampaign = JSON.parse(readFileSync('docs/archive/round-18-original-campaign/adventure-catalog.json', 'utf8'));
  const compatibility = {
    campaignCount: entries.length,
    stableIdsPreserved: entries.every((entry, index) => entry.id === archivedCampaign.levels[index].id),
    changedLevels: entries.filter((entry, index) => hash(entry.puzzle) !== hash(archivedCampaign.levels[index].puzzle)).map(({ number, id }) => ({ number, id })),
    approvedLevels5Through10Unchanged: entries.slice(4, 10).every((entry, index) => hash(entry.puzzle) === hash(archivedCampaign.levels[index + 4].puzzle)),
    mechanicsLabCount: labs.LAB_LEVELS.length,
    mechanicsLabFingerprintUnchanged: hash(labs.LAB_LEVELS) === hash(mechanicsArchive),
    designLabCount: design.DESIGN_LEVELS.length,
    designLabFingerprintUnchanged: hash(design.DESIGN_LEVELS) === hash(designArchive),
    saveSchemaVersion: 5,
  };
  const result = { schema: 'round18-final-campaign-audit-v1', source: 'active frozen catalog; full catalog gate plus per-level proof and witness replay', compatibility, levels };
  writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`);
  writeFileSync('docs/round18-campaign-status.json', `${JSON.stringify({ compatibility, levels: levels.map(({ number, id, title, contentVersion, grid, arrowCount, mechanics: deviceList, proof, fingerprints, diagonalUsage }) => ({ number, id, title, contentVersion, grid, arrowCount, mechanics: deviceList, proofMethod: proof.method, proofComplete: proof.completeGuarantee ?? proof.exact ?? true, fingerprints, diagonalSections: diagonalUsage.sectionCount, diagonalAllowance: diagonalUsage.allowance })) }, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ compatibility, levels: levels.length, changedLevels: compatibility.changedLevels, proofs: levels.map(({ number, proof }) => ({ number, method: proof.method, passed: proof.completeGuarantee ?? proof.exact ?? true })) }, null, 2)}\n`);
} finally { await server.close(); }
