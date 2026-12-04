import { readFileSync, writeFileSync } from 'node:fs';

const quality = JSON.parse(readFileSync('docs/round17c-final-quality.json', 'utf8'));
const proof = JSON.parse(readFileSync('docs/round17c-campaign-quality.json', 'utf8'));
const previous = JSON.parse(readFileSync('docs/round17c-baseline-quality.json', 'utf8'));
const decisions = JSON.parse(readFileSync('docs/round17c-candidate-decisions.json', 'utf8'));
const decisionByNumber = new Map(decisions.acceptedLevels.map((entry) => [entry.number, entry]));
const baselineByNumber = new Map(previous.levels.map((entry) => [entry.number, entry]));
const proofByNumber = new Map(proof.levels.map((entry) => [entry.level, entry]));

const statusFor = (number) => {
  if ([5, 6, 7].includes(number)) return { disposition: 'approved-frozen-unchanged', physicalReview: 'approved in Round 17 / Round 17A', reason: 'Physically approved style and density reference; protected by fingerprint regression.' };
  if ([8, 9, 10, 17].includes(number)) return { disposition: 'refined-awaiting-incremental-physical-review', physicalReview: 'pending for Round 17C geometry change', reason: number === 17 ? 'Portal endpoint Q relocated; arrow geometry unchanged.' : 'Two compact routes added and one local hook extension applied.' };
  if ([1, 2, 3, 4].includes(number)) return { disposition: 'reviewed-retained', physicalReview: 'no new physical review', reason: 'Existing introductory definition retained after geometry, proof, metric, and render review; a simpler Level 1 study was weaker.' };
  if (number === 11) return { disposition: 'reviewed-retained-reconstruction-unresolved', physicalReview: 'no new physical review', reason: 'Existing complete board retained after two bounded independent-route constructions failed; candidate attempts and design concern are recorded.' };
  return { disposition: 'reviewed-retained-no-proven-improvement', physicalReview: 'no new physical review', reason: 'Existing complete puzzle retained; tested replacements were weaker or device-placement candidates failed complete proof.' };
};

const levels = quality.levels.map((entry) => {
  const proofEntry = proofByNumber.get(entry.number);
  const old = baselineByNumber.get(entry.number);
  const decision = decisionByNumber.get(entry.number);
  if (!proofEntry?.solvability?.complete) throw new Error(`Missing complete proof result for level ${entry.number}`);
  return {
    number: entry.number,
    id: entry.id,
    title: entry.title,
    grid: entry.grid,
    arrowCount: entry.metrics.arrowCount,
    contentVersion: entry.contentVersion,
    fingerprint: entry.fingerprint,
    mechanics: entry.mechanics,
    completeSolvability: proofEntry.solvability,
    sampledRemovalOrderDiversity: proofEntry.removalOrderDiversity,
    currentDependencyLinks: proofEntry.dependencies.edgeCount,
    currentDependencyDepth: proofEntry.dependencies.depth,
    previousFingerprint: decision?.previous.catalogContentFingerprint ?? old?.fingerprint ?? null,
    previousGeometryFingerprint: decision?.previous.geometryFingerprint ?? null,
    finalGeometryFingerprint: decision?.final.geometryFingerprint ?? null,
    geometryChanged: [8, 9, 10].includes(entry.number),
    devicePlacementChanged: entry.number === 17,
    ...statusFor(entry.number),
  };
});

const report = {
  schema: 'round17c-campaign-status-v1',
  sourceRevision: decisions.sourceRevision,
  campaignCount: levels.length,
  saveSchema: 5,
  levelStatusCounts: levels.reduce((acc, entry) => { acc[entry.disposition] = (acc[entry.disposition] ?? 0) + 1; return acc; }, {}),
  fullyReconstructed: false,
  levels,
};
writeFileSync('docs/round17c-campaign-status.json', `${JSON.stringify(report, null, 2)}\n`);
console.log(`Wrote docs/round17c-campaign-status.json (${levels.length} levels; all complete proof results present)`);
