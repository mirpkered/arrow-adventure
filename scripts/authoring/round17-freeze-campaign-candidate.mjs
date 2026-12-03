import { createServer } from 'vite';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const [levelNumberText, candidatePath, rationale = 'Revised through the Round 17 independent-route composition workflow.', difficultyOverride] = process.argv.slice(2);
if (!levelNumberText || !candidatePath) throw new Error('Usage: node scripts/authoring/round17-freeze-campaign-candidate.mjs <level-number> <candidate.json> [rationale]');
const levelNumber = Number(levelNumberText);
if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > 20) throw new Error('Level number must be an integer from 1 through 20.');
const candidateSource = JSON.parse(readFileSync(candidatePath, 'utf8'));
const selectedRecord = candidateSource.records?.find((record) => record.puzzle);
const rawPuzzle = candidateSource.level ?? candidateSource.puzzle ?? candidateSource.accepted?.level?.puzzle ?? selectedRecord?.puzzle;
if (!rawPuzzle) throw new Error(`No puzzle found in ${candidatePath}`);

const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
try {
  const [catalog, stateAudit] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/stateAudit.ts'),
  ]);
  const path = './src/game/adventure-catalog.json';
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const index = data.levels.findIndex((entry) => entry.number === levelNumber);
  if (index < 0) throw new Error(`Level ${levelNumber} is missing from the current catalog.`);
  const previous = data.levels[index];
  if (difficultyOverride && !['intro', 'easy', 'easy-medium', 'medium', 'medium-hard', 'hard'].includes(difficultyOverride)) throw new Error(`Unsupported difficulty classification: ${difficultyOverride}`);
  if (rawPuzzle.width !== previous.puzzle.width || rawPuzzle.height !== previous.puzzle.height) throw new Error('This freeze helper preserves campaign grid dimensions; a dimension change needs a separately reviewed migration.');
  if ((candidateSource.devices?.length ?? 0) !== (previous.devices?.length ?? 0)) throw new Error('This freeze helper does not add or remove campaign mechanics; device changes need a separately reviewed candidate.');
  const prefix = previous.puzzle.arrows[0]?.id?.replace(/-\d+$/, '') ?? `r${levelNumber}`;
  const puzzle = {
    ...rawPuzzle,
    number: levelNumber,
    grid: rawPuzzle.grid ?? previous.puzzle.grid,
    arrows: rawPuzzle.arrows.map((arrow, arrowIndex) => ({
      ...arrow,
      id: `${prefix}-${String(arrowIndex + 1).padStart(2, '0')}`,
    })),
  };
  const candidate = {
    ...previous,
    contentVersion: previous.contentVersion + 1,
    authoringSeed: candidateSource.seed ?? candidateSource.sourceSeed ?? previous.authoringSeed,
    difficulty: difficultyOverride ?? previous.difficulty,
    designNote: rationale,
    puzzle,
    devices: candidateSource.devices ?? previous.devices,
  };
  const proposedLevels = [...data.levels]; proposedLevels[index] = candidate;
  catalog.validateCuratedLevels(proposedLevels);

  const oldPuzzleFingerprint = sha(JSON.stringify(previous.puzzle));
  const newPuzzleFingerprint = sha(JSON.stringify(candidate.puzzle));
  const oldContentFingerprint = sha(catalog.catalogContentSignature(previous));
  const newContentFingerprint = sha(catalog.catalogContentSignature(candidate));
  const archiveDirectory = process.env.ROUND17_ARCHIVE_DIR ?? 'docs/archive/round-17';
  const archivePath = `${archiveDirectory}/level-${String(levelNumber).padStart(2, '0')}-before-round17a.json`;
  mkdirSync(dirname(archivePath), { recursive: true });
  writeFileSync(archivePath, `${JSON.stringify(previous, null, 2)}\n`);
  data.levels = proposedLevels;
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);

  const record = {
    level: levelNumber, id: candidate.id, title: candidate.title,
    grid: [puzzle.width, puzzle.height], arrowsBefore: previous.puzzle.arrows.length, arrowsAfter: puzzle.arrows.length,
    contentVersionBefore: previous.contentVersion, contentVersionAfter: candidate.contentVersion,
    previousPuzzleFingerprint: oldPuzzleFingerprint, replacementPuzzleFingerprint: newPuzzleFingerprint,
    previousContentFingerprint: oldContentFingerprint, replacementContentFingerprint: newContentFingerprint,
    candidateSource: candidatePath, rationale,
    validation: { complete: true, method: puzzle.arrows.length <= stateAudit.MAX_EXACT_AUDIT_ARROWS ? 'catalog-gates-with-exact-reachable-state-audit-and-static-dag' : 'catalog-gates-with-static-blocker-dag', catalogEntries: proposedLevels.length },
    archive: archivePath,
  };
  const reportPath = process.env.ROUND17_DECISIONS_PATH ?? 'docs/round17-candidate-decisions.json';
  let report;
  try { report = JSON.parse(readFileSync(reportPath, 'utf8')); } catch { report = { schema: 'round17-candidate-decisions-v1', decisions: [] }; }
  report.decisions = [...(report.decisions ?? []), record];
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(record, null, 2));
} finally { await server.close(); }

function sha(value) { return createHash('sha256').update(value).digest('hex'); }
