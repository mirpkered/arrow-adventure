import { readFileSync, writeFileSync } from 'node:fs';

const load=(path)=>JSON.parse(readFileSync(path,'utf8'));
const choose=(path,seed)=>load(path).records.find((entry)=>entry.seed===seed);
const remap=(puzzle,prefix)=>({...puzzle,arrows:puzzle.arrows.map((arrow,index)=>({...arrow,id:`${prefix}-${String(index+1).padStart(2,'0')}`}))});
const devices=(source)=>source.map((device)=>device.kind==='portal'?({...device,id:device.id==='portal-p'?'P':'Q',partner:device.partner==='portal-p'?'P':'Q'}):device);
const lab=(id,title,group,purpose,puzzle,devices=[])=>({id,title,group,purpose,puzzle,devices});
const nested=choose('docs/round16b-diagonal-candidates.json',161630);
const maze=choose('docs/round16b-maze-diagonal-candidates.json',161722);
const branch=load('docs/round16b-branching-extended.json');
const locked=load('docs/round16b-countdown-placement-extended-2.json').results[0].placement.level;
const portal=load('docs/round16b-portal-placement-refined14.json').results[0].selection.level;
const knot=load('docs/round16b-ultimate-16-combined.json').accepted.level;
if(!nested?.puzzle||!maze?.puzzle||!branch?.level||!locked?.puzzle||!portal?.puzzle||!knot?.puzzle)throw new Error('One or more approved candidate sources are unavailable.');
const levels=[
 lab('design-nested-tangle-001','Nested Tangle','Nested Routes','Several independently wound hooks nest around diagonal backbone routes. Try clearing from different regions as new exits emerge.',remap(nested.puzzle,'nest')),
 lab('design-interlocking-maze-001','Interlocking Maze','Interlocking Routes','Long and medium routes thread through shared bend neighborhoods. Read the arrowheads before choosing your next path.',remap(maze.puzzle,'maze')),
 lab('design-branching-tangle-001','Branching Tangle','Branching Dependencies','A locally refined 12×12 route field with several opening branches and converging blockers. Watch opportunities appear in different regions.',remap(branch.level,'branch')),
 lab('design-locked-tangle-001','Locked Tangle','Countdown Weave','Two numbered blockers in separate regions count down after successful clears. Their routes are independently obstructed; failed taps do not advance either value.',remap(locked.puzzle,'locked'),locked.devices),
 lab('design-portal-tangle-001','Portal Tangle','Portal Weave','One separated portal pair connects distinct regions. Enter from either endpoint; the arrow keeps its incoming direction after emergence.',remap(portal.puzzle,'portal'),devices(portal.devices)),
 lab('design-ultimate-knot-001','The Ultimate Knot','Combined Knot','A 16×16 combined-mechanics experiment: two countdown blockers, one distant portal pair, and a black hole. Portal travel can end in absorption.',remap(knot.puzzle,'knot'),devices(knot.devices)),
];
writeFileSync('src/game/designLab/content.json',`${JSON.stringify(levels,null,2)}\n`);
console.log(JSON.stringify(levels.map(({id,title,puzzle,devices})=>({id,title,grid:[puzzle.width,puzzle.height],arrows:puzzle.arrows.length,devices:devices.map(({id,kind,at,initialCount})=>({id,kind,at,initialCount}))})),null,2));
