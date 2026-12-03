import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const [directory = 'dist', expected = 'disabled'] = process.argv.slice(2);
if (!['enabled', 'disabled'].includes(expected)) throw new Error('Expected enabled or disabled.');
const files = readdirSync(join(directory, 'assets')).filter((file) => file.endsWith('.js'));
const content = files.map((file) => readFileSync(join(directory, 'assets', file), 'utf8')).join('\n');
const entries = [
  ['design-nested-tangle-001', 'Nested Tangle'],
  ['design-interlocking-maze-001', 'Interlocking Maze'],
  ['design-branching-tangle-001', 'Branching Tangle'],
  ['design-locked-tangle-001', 'Locked Tangle'],
  ['design-portal-tangle-001', 'Portal Tangle'],
  ['design-ultimate-knot-001', 'The Ultimate Knot'],
];
const markers = entries.flat();
const missing = markers.filter((marker) => !content.includes(marker));
const present = missing.length === 0;
if (expected === 'enabled' && !present) throw new Error(`Design Lab entries missing from enabled artifact: ${missing.join(', ')}`);
if (expected === 'disabled' && markers.some((marker) => content.includes(marker))) throw new Error('Design Lab catalog shipped in disabled artifact');
if (expected === 'disabled' && content.includes('data-action="design-lab"')) throw new Error('Design Lab navigation shipped in disabled artifact');
console.log(JSON.stringify({ designLab: expected, verified: true, levelCount: expected === 'enabled' ? entries.length : 0, jsFiles: files.length }, null, 2));
