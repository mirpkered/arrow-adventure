import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const [dir='dist',expected='disabled']=process.argv.slice(2);
const files=readdirSync(join(dir,'assets')).filter(f=>f.endsWith('.js'));
const content=files.map(f=>readFileSync(join(dir,'assets',f),'utf8')).join('\n');
// Check stable lab-only content IDs and copy. Generic mechanic labels also
// appear in the campaign selector, so they are not reliable exclusion markers.
const markers=['lab-countdown-001','lab-portal-diagonal-001','lab-hole-001','lab-combined-all-001','Beyond the Block'];
const present=markers.every(marker=>content.includes(marker));
if(expected==='enabled'&&!present)throw new Error(`Mechanics Lab content missing from enabled artifact: ${markers.filter(marker=>!content.includes(marker)).join(', ')}`);
if(expected==='disabled'&&markers.some(marker=>content.includes(marker)))throw new Error('Mechanics Lab shipped in disabled artifact');
if(expected!=='enabled'&&expected!=='disabled')throw new Error(`Unknown expected mode: ${expected}`);
console.log({mechanicsLab:expected,verified:true,jsFiles:files.length});
