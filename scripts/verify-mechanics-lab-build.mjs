import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const [dir='dist',expected='disabled']=process.argv.slice(2);
const files=readdirSync(join(dir,'assets')).filter(f=>f.endsWith('.js'));
const content=files.map(f=>readFileSync(join(dir,'assets',f),'utf8')).join('\n');
const present=content.includes('lab-combined-002')&&content.includes('MECHANICS LAB');
if(expected==='enabled'&&!present)throw new Error('Mechanics Lab missing');
if(expected==='disabled'&&(present||content.includes('lab-portal-001')||content.includes('Mechanical Maze')))throw new Error('Mechanics Lab shipped in disabled artifact');
console.log({mechanicsLab:expected,verified:true});
