import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const output = resolve(process.argv[2] ?? 'dist');
const expected = process.argv[3];
if (!['enabled', 'disabled'].includes(expected)) throw new Error('Pass enabled or disabled as the second argument.');
if (!statSync(output).isDirectory()) throw new Error(`Build output not found: ${output}`);
const bundle = readdirSync(join(output, 'assets')).filter(file => file.endsWith('.js'))
  .map(file => readFileSync(join(output, 'assets', file), 'utf8')).join('\n');
const markers = [
  'construction-compact-tangle', 'construction-nested-weave', 'construction-mixed-tangle',
  'construction-deep-weave', 'construction-large-tangle', 'Compact Tangle', 'Large Tangle',
];
const contentPresent = markers.every(marker => bundle.includes(marker));
const navigationPresent = bundle.includes('data-action="construction-lab"');
if (expected === 'enabled' && (!contentPresent || !navigationPresent)) {
  throw new Error(`Construction Lab is incomplete in enabled build. Content=${contentPresent}, navigation=${navigationPresent}`);
}
if (expected === 'disabled' && (contentPresent || navigationPresent)) {
  throw new Error('Construction Lab content or navigation leaked into a disabled build.');
}
console.log(JSON.stringify({ constructionLab: expected, verified: true, prototypeCount: expected === 'enabled' ? 5 : 0 }, null, 2));
