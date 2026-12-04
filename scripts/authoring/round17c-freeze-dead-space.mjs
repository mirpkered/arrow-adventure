import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const catalogPath = 'src/game/adventure-catalog.json';
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
const existingArchivePath = 'docs/archive/round-17c-before-dead-space/adventure-catalog.json';
const baselineCatalog = existsSync(existingArchivePath) ? JSON.parse(readFileSync(existingArchivePath, 'utf8')) : catalog;
const chosen = new Map([
  [8, 'docs/round17c-candidates/level-08-tail-extension.json'],
  [9, 'docs/round17c-candidates/level-09-tail-extension.json'],
  [10, 'docs/round17c-candidates/level-10-tail-extension.json'],
]);
const candidateDocs = new Map([...chosen].map(([number, path]) => [number, JSON.parse(readFileSync(path, 'utf8'))]));
const deviceSearchPath = 'docs/round17c-candidates/mechanics/device-position-search.json';
const deviceSearch = JSON.parse(readFileSync(deviceSearchPath, 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const sha = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const oldByNumber = new Map(catalog.levels.map((entry) => [entry.number, entry]));
const baselineByNumber = new Map(baselineCatalog.levels.map((entry) => [entry.number, entry]));
const replacements = new Map();
const arrowDiffs = {};

for (const [number, document] of candidateDocs) {
  const current = oldByNumber.get(number);
  const baseline = baselineByNumber.get(number);
  const candidate = document.candidateEntry;
  if (!document.accepted || document.fullCatalogValidation !== true || !document.solvability?.completeGuarantee) {
    throw new Error(`Level ${number} candidate lacks its bounded-screen acceptance, full-catalog validation, or complete certificate.`);
  }
  if (sha(baseline) !== sha(document.sourceCatalogEntry)) throw new Error(`Level ${number} source candidate is stale relative to the recovery baseline.`);
  candidate.authoringSeed ??= number === 8 ? 1718132 : number === 10 ? 1710101 : 1719142;
  if (sha(current) !== sha(baseline) && sha(current) !== sha(candidate)) throw new Error(`Level ${number} active entry differs from both the starting and selected candidate definitions.`);
  if (candidate.id !== baseline.id || candidate.number !== baseline.number || candidate.chapterId !== baseline.chapterId || candidate.title !== baseline.title) {
    throw new Error(`Level ${number} candidate changed a stable campaign identity field.`);
  }
  if (candidate.contentVersion !== baseline.contentVersion + 1) throw new Error(`Level ${number} candidate must advance content version exactly once.`);
  if (sha(candidate.puzzle.grid) !== sha(baseline.puzzle.grid) || candidate.puzzle.width !== baseline.puzzle.width || candidate.puzzle.height !== baseline.puzzle.height) {
    throw new Error(`Level ${number} candidate changed the visible grid specification.`);
  }
  if (sha(candidate.footprint) !== sha(baseline.footprint) || (candidate.devices?.length ?? 0) !== (baseline.devices?.length ?? 0)) {
    throw new Error(`Level ${number} local route refinement unexpectedly changed footprint or device configuration.`);
  }
  const oldArrows = new Map(baseline.puzzle.arrows.map((arrow) => [arrow.id, arrow]));
  const newArrows = new Map(candidate.puzzle.arrows.map((arrow) => [arrow.id, arrow]));
  const unchanged = [...oldArrows].filter(([id, arrow]) => sha(arrow.path) === sha(newArrows.get(id)?.path)).map(([id]) => id);
  const modified = [...oldArrows].filter(([id, arrow]) => newArrows.has(id) && sha(arrow.path) !== sha(newArrows.get(id).path)).map(([id]) => id);
  const removed = [...oldArrows.keys()].filter((id) => !newArrows.has(id));
  const added = [...newArrows.keys()].filter((id) => !oldArrows.has(id));
  if (removed.length || modified.length !== 1 || modified[0] !== document.construction.modifiedArrowId || added.length !== 2) {
    throw new Error(`Level ${number} did not preserve the expected local edit shape: ${JSON.stringify({ unchanged: unchanged.length, modified, removed, added })}`);
  }
  replacements.set(number, clone(candidate));
  arrowDiffs[number] = { unchanged, modified, added, removed };
}

const portalDecision = deviceSearch.entries.find((entry) => entry.number === 17 && entry.decision === 'validated-placement-improves-spatial-distribution');
if (portalDecision) {
  const current = oldByNumber.get(17);
  const baseline = baselineByNumber.get(17);
  if (baseline.id !== portalDecision.id || baseline.contentVersion !== portalDecision.sourceContentVersion) throw new Error('Level 17 device candidate is stale.');
  if (sha(baseline.puzzle) !== portalDecision.geometryFingerprint) throw new Error('Level 17 device candidate does not match recovery-baseline arrow geometry.');
  const replacement = clone(baseline);
  replacement.devices = clone(portalDecision.devices);
  replacement.contentVersion = portalDecision.candidateContentVersion;
  replacement.mechanicWitness = portalDecision.proof.witness.map(({ arrowId }) => arrowId);
  if (replacement.devices.length !== 2 || replacement.devices.some((device) => device.kind !== 'portal')) throw new Error('Level 17 must retain exactly one reciprocal portal pair.');
  replacements.set(17, replacement);
  arrowDiffs[17] = { unchanged: baseline.puzzle.arrows.map(({ id }) => id), modified: [], added: [], removed: [], deviceOnly: true };
}

const merged = clone(catalog);
merged.levels = merged.levels.map((entry) => replacements.get(entry.number) ?? entry);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalogModule, audit, rules, mechanics] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
    server.ssrLoadModule('/src/game/rules.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/engine.ts'),
  ]);
  const validationStarted = performance.now();
  catalogModule.validateCuratedLevels(merged.levels);
  const fullCampaignValidationMs = Math.round(performance.now() - validationStarted);
  const proofs = {};
  for (const [number, entry] of replacements) {
    rules.validateLevel(entry.puzzle);
    if (entry.devices?.length) {
      const lab = { id: entry.id, title: entry.title, group: 'Campaign', purpose: entry.designNote, puzzle: entry.puzzle, devices: entry.devices };
      const certificate = mechanics.certifyMonotonicMechanics(lab, entry.mechanicWitness);
      proofs[number] = { method: 'complete-monotonic-mechanics-certificate-and-simulator-replay', completeGuarantee: true, witnessLength: entry.mechanicWitness.length, deviceCount: entry.devices.length, certificate };
      continue;
    }
    const proof = audit.auditBlockerGraph(entry.puzzle);
    if (!proof.completeGuarantee || proof.removalSequence.length !== entry.puzzle.arrows.length) throw new Error(`Level ${number} failed a fresh complete blocker-DAG certificate.`);
    const remaining = [...entry.puzzle.arrows];
    for (const id of proof.removalSequence) {
      const arrow = remaining.find((item) => item.id === id);
      if (!arrow) throw new Error(`Level ${number} witness refers to missing arrow ${id}.`);
      const move = rules.simulateMove(arrow, remaining.filter((item) => item.id !== id), entry.puzzle.width, entry.puzzle.height, entry.puzzle.grid);
      if (!move.ok) throw new Error(`Level ${number} complete witness failed simulator replay at ${id}.`);
      remaining.splice(remaining.indexOf(arrow), 1);
    }
    if (remaining.length) throw new Error(`Level ${number} witness left arrows in play.`);
    const metrics = rules.analyzeLevel(entry.puzzle);
    proofs[number] = { method: 'complete-static-blocker-DAG-with-complete-simulator-witness-replay', completeGuarantee: true, witnessLength: proof.removalSequence.length, initialLegalMoves: proof.initialLegalMoves.length, blockerEdges: proof.blockerEdges, dependencyDepth: metrics.dependencyDepth, removalSequence: proof.removalSequence };
  }

  const archiveDirectory = 'docs/archive/round-17c-before-dead-space';
  mkdirSync(archiveDirectory, { recursive: true });
  if (!existsSync(existingArchivePath)) writeFileSync(existingArchivePath, `${JSON.stringify(catalog, null, 2)}\n`);
  for (const number of [...chosen.keys(), ...(portalDecision ? [17] : [])]) {
    const baselineEntryPath = `${archiveDirectory}/level-${String(number).padStart(2, '0')}.json`;
    if (!existsSync(baselineEntryPath)) writeFileSync(baselineEntryPath, `${JSON.stringify(baselineByNumber.get(number), null, 2)}\n`);
  }
  writeFileSync(catalogPath, `${JSON.stringify(merged, null, 2)}\n`);

  const decisions = {
    schema: 'round17c-candidate-decisions-v1',
    sourceRevision: '47ca43cb314271bc3b289bff36cb2c15dd698037',
    finalCampaignValidation: { passed: true, levelCount: merged.levels.length, durationMs: fullCampaignValidationMs },
    acceptedLevels: [...replacements].map(([number, entry]) => {
      const source = baselineByNumber.get(number);
      const doc = candidateDocs.get(number);
      if (!doc) return {
        number, id: entry.id, title: entry.title,
        status: 'frozen-candidate-awaiting-incremental-physical-review',
        candidatePath: deviceSearchPath,
        construction: 'device-first spatial relocation; arrow paths unchanged',
        previous: { contentVersion: source.contentVersion, geometryFingerprint: sha(source.puzzle), catalogContentFingerprint: sha(source) },
        final: { contentVersion: entry.contentVersion, geometryFingerprint: sha(entry.puzzle), catalogContentFingerprint: sha(entry), arrowCount: entry.puzzle.arrows.length },
        arrowChanges: arrowDiffs[number],
        deviceDistribution: portalDecision,
        solvability: proofs[number],
        directStaticRendererInspection: false,
        physicalReview: 'not yet performed',
      };
      return {
        number,
        id: entry.id,
        title: entry.title,
        status: 'frozen-candidate-awaiting-incremental-physical-review',
        candidatePath: chosen.get(number),
        construction: doc.construction,
        authoringSeed: entry.authoringSeed,
        previous: { contentVersion: source.contentVersion, geometryFingerprint: sha(source.puzzle), catalogContentFingerprint: sha(source) },
        final: { contentVersion: entry.contentVersion, geometryFingerprint: sha(entry.puzzle), catalogContentFingerprint: sha(entry), arrowCount: entry.puzzle.arrows.length },
        arrowChanges: arrowDiffs[number],
        before: doc.before,
        after: doc.final,
        dependencies: doc.dependencyDiagnostics,
        solvability: proofs[number],
        directStaticRendererInspection: true,
        physicalReview: 'not yet performed',
      };
    }),
    retainedApprovedLevels: [5, 6, 7],
    sourceIntegrity: { identitiesAndFootprintsPreserved: true, activeLabDefinitionsNotEdited: true, saveSchemaUnchanged: true },
    limitations: [
      'Occupancy and gap heuristics support review but do not establish human puzzle quality.',
      'Newly frozen compositions await incremental physical review.',
      'Levels 1–4 and 11 were reviewed and retained; levels 12–20 still require additional authoring review.',
    ],
  };
  writeFileSync('docs/round17c-candidate-decisions.json', `${JSON.stringify(decisions, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify({ accepted: [...replacements.keys()], arrowChanges: Object.fromEntries(Object.entries(arrowDiffs).map(([number, diff]) => [number, { unchanged: diff.unchanged.length, modified: diff.modified, added: diff.added }])), proofs: Object.fromEntries(Object.entries(proofs).map(([number, proof]) => [number, { length: proof.witnessLength, edges: proof.blockerEdges, initialMoves: proof.initialLegalMoves, depth: proof.dependencyDepth }])), fullCampaignValidationMs }, null, 2)}\n`);
} finally {
  await server.close();
}
