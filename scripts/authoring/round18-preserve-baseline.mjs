import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'vite';

const archive = 'docs/archive/round-18-original-campaign';
const previews = 'docs/previews/round-18-controlled-diagonals/starting';
mkdirSync(archive, { recursive: true });
mkdirSync(previews, { recursive: true });
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const raw = readFileSync('src/game/adventure-catalog.json', 'utf8');
const catalog = JSON.parse(raw);
writeFileSync(`${archive}/adventure-catalog.json`, `${JSON.stringify(catalog, null, 2)}\n`);
copyFileSync('src/game/designLab/content.json', `${archive}/design-lab-content.json`);
copyFileSync('src/game/mechanicsLab/frozen-campaign-routes.json', `${archive}/mechanics-lab-frozen-routes.json`);
copyFileSync('docs/ROUND_17D_CAMPAIGN_COMPLETION.md', `${archive}/round-17d-campaign-completion.md`);
const server = await createServer({ configFile: './vite.config.ts', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'silent' });
const hash = (value) => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
try {
  const [campaign, mechanics, quality, diagonal, weave] = await Promise.all([
    server.ssrLoadModule('/src/game/catalog.ts'),
    server.ssrLoadModule('/src/game/mechanicsLab/catalog.ts'),
    server.ssrLoadModule('/src/game/authoring/puzzleQuality.ts'),
    server.ssrLoadModule('/src/game/authoring/diagonalGuidepost.ts'),
    server.ssrLoadModule('/src/game/authoring/weaveQuality.ts'),
  ]);
  writeFileSync(`${archive}/mechanics-lab-content.json`, `${JSON.stringify(mechanics.LAB_LEVELS, null, 2)}\n`);
  const levels = campaign.CURATED_LEVELS.map((entry) => ({
    number: entry.number,
    id: entry.id,
    title: entry.title,
    contentVersion: entry.contentVersion,
    dimensions: [entry.puzzle.width, entry.puzzle.height],
    arrowCount: entry.puzzle.arrows.length,
    devices: entry.devices ?? [],
    geometryFingerprint: hash(entry.puzzle),
    catalogContentFingerprint: hash(campaign.catalogContentSignature(entry)),
    routeMetrics: quality.routeMetrics(entry.puzzle),
    diagonalUsage: diagonal.analyzeDiagonalUsage(entry.puzzle),
    weaveRelationships: weave.analyzeWeaveRelationships(entry.puzzle),
  }));
  const approvals = {
    sourceRevision: sha,
    productionRevision: 'cd075c70cdfa4a564598928c73a6ae6865ca4d57',
    decisionHistory: {
      '5-10': 'Developer approved in prior physical iPhone review; freeze as present at the Round 18 baseline.',
      '12': 'Round 17D replacement later rejected by developer as spaced and not weaving.',
      '14': 'Round 17D replacement later rejected by developer as spaced and not weaving.',
      '16': 'Round 17D replacement later rejected by developer as spaced and not weaving.',
      '17.portalPositions': 'Approved; preserve portal endpoints in any candidate.',
      mechanicsLab: 'Ten original mechanics experiments preserved as approved references.',
      designLab: 'Six original Design Lab experiments preserved as approved references.',
    },
    saveSchema: 5,
    campaignLevelCount: campaign.CURATED_LEVELS.length,
    mechanicsLabCount: mechanics.LAB_LEVELS.length,
    designLabCount: JSON.parse(readFileSync('src/game/designLab/content.json', 'utf8')).length,
  };
  writeFileSync(`${archive}/baseline-manifest.json`, `${JSON.stringify({ approvals, levels, fingerprints: {
    adventureCatalog: hash(catalog), mechanicsLab: hash(mechanics.LAB_LEVELS), designLab: hash(JSON.parse(readFileSync('src/game/designLab/content.json', 'utf8'))),
  } }, null, 2)}\n`);
  process.stdout.write(JSON.stringify({ sourceRevision: sha, levels: levels.length, mechanicsLab: approvals.mechanicsLabCount, designLab: approvals.designLabCount, archive, fingerprints: levels.map(({ number, geometryFingerprint }) => ({ number, geometryFingerprint })) }, null, 2));
} finally { await server.close(); }
