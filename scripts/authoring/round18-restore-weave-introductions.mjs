import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const old = JSON.parse(readFileSync('docs/archive/round-17d-before-campaign-completion/adventure-catalog.json', 'utf8'));
const catalogPath = 'src/game/adventure-catalog.json';
const currentJson = JSON.parse(readFileSync(catalogPath, 'utf8'));
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const hash = (value) => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
const outDir = 'docs/round18-candidates/restored-introductions';
mkdirSync(outDir, { recursive: true });
try {
  const [catalog, mechanics, mechanicTypes, diagonal, weave] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'), server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/types.ts'),
    server.ssrLoadModule('/src/game/authoring/diagonalGuidepost.ts'), server.ssrLoadModule('/src/game/authoring/weaveQuality.ts'),
  ]);
  const candidates = [12, 14, 16].map((number) => {
    const prior = currentJson.levels[number - 1];
    const restored = structuredClone(old.levels[number - 1]);
    restored.contentVersion = prior.contentVersion + 1;
    restored.designNote = `Round 18 controlled-diagonal correction: the sparse Round 17D composition was rejected in physical review, so the archived pre-17D compact orthogonal weave is restored as the stronger playable candidate. This is a historical geometry restoration, not a claim of fresh manual composition; its zero diagonal sections reflect the routes as authored.`;
    delete restored.mechanicWitness;
    return { number, prior, restored };
  });
  const replaced = currentJson.levels.map((entry) => candidates.find(({ number }) => number === entry.number)?.restored ?? entry);
  const integrated = { ...currentJson, levels: replaced };
  catalog.validateCuratedLevels(replaced);
  const reports = [];
  for (const { number, prior, restored } of candidates) {
    const lab = { id: restored.id, title: restored.title, group: 'Round 18', purpose: restored.designNote, puzzle: restored.puzzle, devices: restored.devices ?? [] };
    const exactMechanics = mechanics.assertLabSolvable(lab);
    restored.mechanicWitness = exactMechanics.witness.map((entry) => entry.split(': ', 1)[0]);
    let state = mechanicTypes.initialLabState(lab);
    const replay = [];
    for (const witnessEntry of exactMechanics.witness) {
      const arrowId = witnessEntry.split(': ', 1)[0];
      const move = mechanics.simulateLabMove(lab, state, arrowId);
      if (move.kind === 'blocked') throw new Error(`Level ${number} exact witness replay blocked at ${arrowId}`);
      replay.push({ arrowId, outcome: move.kind, portals: move.portals ?? [] });
      state = mechanics.transitionLab(state, arrowId, move);
    }
    if (state.remaining.length !== 0) throw new Error(`Level ${number} exact witness did not remove every arrow`);
    const diagonalUsage = diagonal.analyzeDiagonalUsage(restored.puzzle);
    if (!diagonalUsage.withinAllowance) throw new Error(`Level ${number} exceeds its provisional diagonal guidepost`);
    const report = {
      schema: 'round18-restored-introduction-candidate-v1', status: 'complete-campaign-validation-and-exact-mechanics-audit-passed; physical-review-pending',
      number, stableId: restored.id, title: restored.title, construction: 'restore exact archived pre-Round-17D composition after later physically rejected sparse rewrite; content version incremented',
      priorDefinition: prior, definition: restored,
      geometryFingerprint: hash(restored.puzzle), catalogContentFingerprint: hash(catalog.catalogContentSignature(restored)),
      proof: { method: 'exact reachable-state enumeration', exact: exactMechanics.exact, states: exactMechanics.states, transitions: exactMechanics.transitions, initialActions: exactMechanics.initialActions, deadlocks: exactMechanics.deadlocks, terminalStates: exactMechanics.terminalStates, witness: exactMechanics.witness, simulatorReplay: replay, completed: state.remaining.length === 0 },
      diagnostics: { diagonalUsage, weaveRelationships: weave.analyzeWeaveRelationships(restored.puzzle) },
      approvalStatus: 'new active definition awaits physical review; archived historical layout itself was not represented as Round 18 approval',
    };
    writeFileSync(`${outDir}/level-${String(number).padStart(2, '0')}.json`, `${JSON.stringify(report, null, 2)}\n`);
    reports.push({ number, stableId: restored.id, contentVersion: restored.contentVersion, arrows: restored.puzzle.arrows.length, geometryFingerprint: report.geometryFingerprint, catalogContentFingerprint: report.catalogContentFingerprint, diagonalSections: diagonalUsage.sectionCount, diagonalAllowance: diagonalUsage.allowance, neighborPairs: report.diagnostics.weaveRelationships.uniqueNeighborPairs, nearSegmentContacts: report.diagnostics.weaveRelationships.nearSegmentContactCount, exactStateCount: exactMechanics.states, proof: 'exact reachable-state enumeration', witnessReplayed: replay.length === restored.puzzle.arrows.length });
  }
  catalog.validateCuratedLevels(integrated.levels);
  writeFileSync(catalogPath, `${JSON.stringify(integrated, null, 2)}\n`);
  writeFileSync(`${outDir}/summary.json`, `${JSON.stringify({ sourceRevision: 'cd075c70cdfa4a564598928c73a6ae6865ca4d57', integratedCampaignLevels: reports, noGameplayOrPersistenceChanges: true }, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(reports, null, 2)}\n`);
} finally { await server.close(); }
