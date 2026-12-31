import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const output = resolve(process.argv[2] ?? 'dist');
const expected = process.argv[3];
if (!['enabled', 'disabled'].includes(expected)) throw new Error('Pass enabled or disabled as the second argument.');
if (!statSync(output).isDirectory()) throw new Error(`Build output not found: ${output}`);
const bundle = readdirSync(join(output, 'assets')).filter(file => file.endsWith('.js'))
  .map(file => readFileSync(join(output, 'assets', file), 'utf8')).join('\n');
// Use unique IDs: the campaign also uses the words "Deep Weave".
const markers = [
  'construction-compact-tangle', 'construction-nested-weave', 'construction-mixed-tangle',
  'construction-deep-weave', 'construction-large-tangle', 'construction-cross-stitch', 'construction-seam-junction',
];
const found = markers.filter(marker => bundle.includes(marker));
const contentPresent = found.length === markers.length;
const navigationPresent = bundle.includes('data-action="construction-lab"');
if (expected === 'enabled' && (!contentPresent || !navigationPresent)) {
  throw new Error(`Construction Lab is incomplete in enabled build. Content=${contentPresent}, navigation=${navigationPresent}`);
}
if (expected === 'disabled' && (found.length > 0 || navigationPresent)) {
  throw new Error(`Construction Lab leaked into a disabled build. Markers: ${found.join(', ')}; navigation: ${navigationPresent}`);
}
console.log(JSON.stringify({ constructionLab: expected, verified: true, prototypeCount: expected === 'enabled' ? 7 : 0 }, null, 2));
