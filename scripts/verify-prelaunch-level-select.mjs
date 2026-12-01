import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const output = resolve(process.argv[2] ?? 'dist');
const expected = process.argv[3];
if (!['enabled', 'disabled'].includes(expected)) throw new Error('Pass enabled or disabled as the second argument.');
if (!statSync(output).isDirectory()) throw new Error(`Build output not found: ${output}`);
const assets = readdirSync(join(output, 'assets')).filter((file) => file.endsWith('.js'));
const bundle = assets.map((file) => readFileSync(join(output, 'assets', file), 'utf8')).join('\n');
const selectorPresent = bundle.includes('SELECT LEVEL') && bundle.includes('SELECT ANOTHER LEVEL')
  && bundle.includes('prelaunch-level-select');
if (expected === 'enabled' && !selectorPresent) throw new Error('Prelaunch build is missing its selectable test-session interface.');
if (expected === 'disabled' && selectorPresent) throw new Error('Public-launch build still contains the Level Select flow.');
console.log(JSON.stringify({ levelSelect: expected, selectorPresent }, null, 2));
