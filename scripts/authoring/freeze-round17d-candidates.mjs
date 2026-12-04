import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const catalogPath = 'src/game/adventure-catalog.json';
const archiveDir = 'docs/archive/round-17d-before-campaign-completion';
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const pathHash = (arrow) => hash(arrow.path);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

mkdirSync(archiveDir, { recursive: true });
const archivedCatalogPath = `${archiveDir}/adventure-catalog.json`;
if (!existsSync(archivedCatalogPath)) copyFileSync(catalogPath, archivedCatalogPath);
const catalog = readJson(archivedCatalogPath);
const before = structuredClone(catalog.levels);
for (const number of [12, 13, 14, 15, 16]) {
  const levelArchive = `${archiveDir}/level-${String(number).padStart(2, '0')}.json`;
  if (!existsSync(levelArchive)) writeFileSync(levelArchive, `${JSON.stringify(before[number - 1], null, 2)}\n`);
}

const inputs = {
  12: 'docs/round17d-candidates/level-12/level-12-manual-hybrid.json',
  14: 'docs/round17d-candidates/level-14/device-first-weave.json',
  16: 'docs/round17d-candidates/level-16/device-first-weave.json',
};
const methods = {
  12: 'Manually authored black-hole backbone followed by independently packed local routes.',
  14: 'Countdown position and route reserved first; a witness-preserving multi-region route field was packed around it.',
  16: 'Reciprocal portal pair and portal-seeking backbone fixed first; a witness-preserving multi-region route field was packed around it.',
};
const changed = [];
for (const [numberText, inputPath] of Object.entries(inputs)) {
  const number = Number(numberText);
  const report = readJson(inputPath);
  const candidate = report.definition;
  const prior = before[number - 1];
  if (!candidate || candidate.id !== prior.id || candidate.number !== number || candidate.contentVersion !== prior.contentVersion + 1) throw new Error(`Level ${number} candidate identity or version is invalid`);
  if (candidate.title !== prior.title || candidate.chapterId !== prior.chapterId) throw new Error(`Level ${number} candidate changed stable campaign presentation`);
  if (number === 14) candidate.mechanicIntroduction = 'Numbered blocks disappear after enough arrows are cleared. A blocked arrow turns red, but hitting the number costs no heart.';
  catalog.levels[number - 1] = candidate;
  const priorArrows = new Map(prior.puzzle.arrows.map((arrow) => [arrow.id, arrow]));
  const currentIds = new Set(candidate.puzzle.arrows.map(({ id }) => id));
  const previousIds = new Set(prior.puzzle.arrows.map(({ id }) => id));
  changed.push({
    level: number, id: candidate.id, title: candidate.title,
    source: inputPath, constructionMethod: methods[number],
    grid: [candidate.puzzle.width, candidate.puzzle.height], arrowsBefore: prior.puzzle.arrows.length, arrowsAfter: candidate.puzzle.arrows.length,
    contentVersionBefore: prior.contentVersion, contentVersionAfter: candidate.contentVersion,
    previousGeometryFingerprint: hash(prior.puzzle), finalGeometryFingerprint: hash(candidate.puzzle),
    previousCatalogContentFingerprint: hash({ id: prior.id, catalogVersion: prior.catalogVersion, contentVersion: prior.contentVersion, puzzle: prior.puzzle, devices: prior.devices, mechanicIntroduction: prior.mechanicIntroduction }),
    finalCatalogContentFingerprint: hash({ id: candidate.id, catalogVersion: candidate.catalogVersion, contentVersion: candidate.contentVersion, puzzle: candidate.puzzle, devices: candidate.devices, mechanicIntroduction: candidate.mechanicIntroduction }),
    devicesBefore: prior.devices ?? [], devicesAfter: candidate.devices ?? [],
    proofMethod: candidate.puzzle.arrows.length <= 16 ? 'exact-reachable-state-enumeration-and-monotonic-witness-replay' : 'complete-monotonic-mechanics-certificate',
    witness: candidate.mechanicWitness,
    changedRoutes: {
      unchanged: candidate.puzzle.arrows.filter((arrow) => priorArrows.has(arrow.id) && pathHash(priorArrows.get(arrow.id)) === pathHash(arrow)).map(({ id }) => id),
      modified: candidate.puzzle.arrows.filter((arrow) => priorArrows.has(arrow.id) && pathHash(priorArrows.get(arrow.id)) !== pathHash(arrow)).map(({ id }) => id),
      added: candidate.puzzle.arrows.filter(({ id }) => !previousIds.has(id)).map(({ id }) => id),
      removed: prior.puzzle.arrows.filter(({ id }) => !currentIds.has(id)).map(({ id }) => id),
    },
    authoringQuality: report.quality,
    authoringProof: report.proof ?? report.certificate,
  });
}

if (before.slice(4, 10).some((entry, offset) => hash(entry.puzzle) !== hash(catalog.levels[offset + 4].puzzle))) throw new Error('Levels 5–10 must remain frozen');
if (before[16].devices.map(({ id, at }) => [id, at]).some(([id, at]) => JSON.stringify(catalog.levels[16].devices.find((device) => device.id === id)?.at) !== JSON.stringify(at))) throw new Error('Level 17 portal positions must remain frozen');
if (JSON.stringify(before.map(({ id, number }) => [id, number])) !== JSON.stringify(catalog.levels.map(({ id, number }) => [id, number]))) throw new Error('Stable campaign IDs or numbering changed');
writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
const rejected = [13, 15].map((number) => {
  const report = readJson(number === 13 ? 'docs/round17d-candidates/level-13/device-first-weave.json' : 'docs/round17d-candidates/level-15/device-first-weave.json');
  return { level: number, fingerprint: report.fingerprints.geometry, arrows: report.definition.puzzle.arrows.length, proof: report.proof.method, disposition: number === 13 ? 'not-promoted-after-visual-review' : 'not-promoted-after-visual-review', reason: number === 13 ? 'The 10×10 preview retained a 57-cell connected empty region and only 31% cell coverage.' : 'The 12×12 preview remained visually scattered with conspicuous empty space despite valid proof and 11 dependency edges.' };
});
writeFileSync('docs/round17d-candidate-decisions.json', `${JSON.stringify({ schema: 'round17d-candidate-decisions-v1', sourceRevision: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8', status: 'three-reconstructed-introductions-passed-full-campaign-validation-pending', changedLevels: changed, rejectedCandidates: rejected }, null, 2)}\n`);
writeFileSync('docs/round17d-baseline-quality.json', `${JSON.stringify({ schema: 'round17d-baseline-quality-v1', sourceRevision: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8', levels: before.map((entry) => ({ number: entry.number, id: entry.id, title: entry.title, grid: [entry.puzzle.width, entry.puzzle.height], arrows: entry.puzzle.arrows.length, contentVersion: entry.contentVersion, geometryFingerprint: hash(entry.puzzle) })) }, null, 2)}\n`);
writeFileSync('docs/round17d-campaign-status.json', `${JSON.stringify({ schema: 'round17d-campaign-status-v1', sourceRevision: '6aa2fa4043e9c8c46845bcb30720a5f911b2d6b8', status: 'three-mechanic-introductions-integrated; levels-11-13-15-and-17-20-remain-unreconstructed', levels: catalog.levels.map((entry) => ({ number: entry.number, id: entry.id, title: entry.title, grid: [entry.puzzle.width, entry.puzzle.height], arrows: entry.puzzle.arrows.length, contentVersion: entry.contentVersion, mechanicTypes: [...new Set((entry.devices ?? []).map(({ kind }) => kind))], geometryFingerprint: hash(entry.puzzle), changedThisRound: [12, 14, 16].includes(entry.number) })) }, null, 2)}\n`);
process.stdout.write(`${JSON.stringify({ archived: [12, 13, 14, 15, 16], changed: changed.map(({ level, arrowsBefore, arrowsAfter, previousGeometryFingerprint, finalGeometryFingerprint }) => ({ level, arrowsBefore, arrowsAfter, previousGeometryFingerprint, finalGeometryFingerprint })), rejected: rejected.map(({ level, reason }) => ({ level, reason })), campaignLevels: catalog.levels.length, frozenLevels5to10: true, level17PortalPositions: true }, null, 2)}\n`);
