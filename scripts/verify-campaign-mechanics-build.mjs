import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const directory = resolve(process.argv[2] ?? 'dist');
if (!statSync(directory).isDirectory()) throw new Error(`Build output not found: ${directory}`);
const assets = readdirSync(join(directory, 'assets')).filter((file) => file.endsWith('.js'));
const bundle = assets.map((file) => readFileSync(join(directory, 'assets', file), 'utf8')).join('\n');
const permanentMarkers = [
  ...Array.from({ length: 20 }, (_, index) => `first-flight-${String(index + 1).padStart(3, '0')}`),
  'Into the Void', 'The Hungry Weave', 'Against the Count', 'Locked Paths',
  'The Other Side', 'Crossroads', 'The Gathering', 'Through the Void', 'The Grand Escape',
];
const missing = permanentMarkers.filter((marker) => !bundle.includes(marker));
if (missing.length) throw new Error(`Permanent campaign content missing from ${directory}: ${missing.join(', ')}`);
for (const mechanic of ['countdown', 'portal', 'hole']) {
  if (!bundle.includes(mechanic)) throw new Error(`Permanent campaign runtime is missing ${mechanic} behavior`);
}
console.log(JSON.stringify({ campaignLevels: 20, permanentMechanics: ['countdown', 'portal', 'hole'], verified: true, jsAssets: assets.length }, null, 2));
