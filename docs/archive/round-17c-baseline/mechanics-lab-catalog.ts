import frozenCampaignRoutes from './frozen-campaign-routes.json';
import type { Arrow, Point } from '../types';
import type { Device, LabLevel } from './types';

const point=(x:number,y:number):Point=>({x,y});
const path=(id:string,points:number[][]):Arrow=>({id,path:points.map(([x,y])=>point(x,y))});
const grid={spacing:1,origin:point(0,0),pathOffset:0,includeOuterBoundary:true};
function make(id:string,title:string,group:LabLevel['group'],width:number,height:number,arrows:Arrow[],devices:Device[],purpose:string,portalDemonstrations?:Record<string,string>):LabLevel {
  return {id,title,group,purpose,devices,portalDemonstrations,puzzle:{number:1,width,height,grid,arrows}};
}
function campaignArrows(levelNumber:number,count:number):Arrow[] {
  const source=frozenCampaignRoutes[String(levelNumber) as keyof typeof frozenCampaignRoutes];
  if(!source||source.length<count)throw new Error('Missing frozen Mechanics Lab source routes for campaign level '+levelNumber);
  return source.slice(0,count).map((arrow)=>({id:arrow.id,path:arrow.path.map(({x,y})=>({x,y}))}));
}
const countFive=[
  path('locked',[[0,3],[1,3],[2,3]]),
  path('top-a',[[0,0],[1,0],[2,0]]), path('top-b',[[5,1],[4,1]]),
  path('low-a',[[2,5],[1,5]]), path('low-b',[[6,6],[6,5]]), path('bottom',[[2,6],[1,6]]),
];
const doubleBlock=[
  path('lock-three',[[0,2],[1,2],[2,2]]), path('lock-six',[[5,4],[5,5]]),
  path('a',[[0,0],[1,0]]),path('b',[[7,1],[6,1]]),path('c',[[7,3],[6,3]]),path('d',[[1,4],[0,4]]),
  path('e',[[6,6],[7,6]]),path('f',[[0,6],[0,7]]),
];
const cardinalArrows=[
  path('east',[[2,4],[3,4]]),path('west',[[6,4],[5,4]]),
  path('north',[[4,6],[4,5]]),path('south',[[4,2],[4,3]]),
];
const diagonalArrows=[
  path('northeast',[[2,6],[3,5]]),path('northwest',[[6,6],[5,5]]),
  path('southeast',[[2,2],[3,3]]),path('southwest',[[6,2],[5,3]]),
];

/** Frozen lab content; selected campaign routes are copied so lab edits cannot mutate campaign data. */
export const LAB_LEVELS:readonly LabLevel[]=[
  make('lab-countdown-001','Countdown 5','Countdown Blockers',7,7,countFive,[{id:'count-5',kind:'countdown',at:point(5,3),initialCount:5}], 'This exit opens after five arrows are fully removed. The blocked arrow does not affect the count.'),
  make('lab-countdown-002','Double Block','Countdown Blockers',8,8,doubleBlock,[{id:'count-3',kind:'countdown',at:point(6,2),initialCount:3},{id:'count-6',kind:'countdown',at:point(5,7),initialCount:6}], 'Two exits open at different removal milestones: three, then six.'),
  make('lab-countdown-003','Locked Weave','Countdown Blockers',10,10,campaignArrows(6,16),[{id:'count-3',kind:'countdown',at:point(0,8),initialCount:3},{id:'count-7',kind:'countdown',at:point(8,10),initialCount:7}], 'A compact 10×10 weave. Clear three arrows to open the west lane and seven to open the lower lane.'),
  make('lab-portal-cardinal-001','Cardinal Portal','Portals',9,9,cardinalArrows,[{id:'P',kind:'portal',at:point(4,4),partner:'Q'},{id:'Q',kind:'portal',at:point(0,0),partner:'P'}], 'Try all four cardinal approaches. Each arrow enters P and keeps its incoming direction through the same linked pair.',{east:'east',west:'west',north:'north',south:'south'}),
  make('lab-portal-diagonal-001','Diagonal Portal','Portals',10,10,diagonalArrows,[{id:'P',kind:'portal',at:point(4,4),partner:'Q'},{id:'Q',kind:'portal',at:point(7,6),partner:'P'}], 'Each approach uses a true 45° route. Emergence preserves the arrow’s diagonal direction.',{northeast:'northeast',northwest:'northwest',southeast:'southeast',southwest:'southwest'}),
  make('lab-portal-junction-001','Portal Junction','Portals',12,12,campaignArrows(7,16),[{id:'P',kind:'portal',at:point(6,7),partner:'Q'},{id:'Q',kind:'portal',at:point(8,8),partner:'P'}], 'Sixteen woven routes share one pair. Clear the nearby arrows before using the southbound portal approaches.'),
  make('lab-hole-001','Into the Void','Black Holes',6,6,[path('a',[[0,2],[1,2],[2,2]]),path('b',[[4,1],[4,2],[4,3],[4,4]]),path('c',[[2,5],[1,5],[0,5]])],[{id:'void',kind:'hole',at:point(5,2)}], 'Arrows that reach the black hole head-first are absorbed without losing a heart. Clear the crossing arrow first.'),
  make('lab-hole-weave-001','The Hungry Weave','Black Holes',12,12,campaignArrows(7,16),[{id:'void',kind:'hole',at:point(8,8)}], 'A dense weave with several ordinary exits and one arrow aimed into the black hole. The hole remains available.'),
  make('lab-combined-countdown-hole-001','Unlock the Void','Combined Mechanics',10,10,campaignArrows(6,12),[{id:'count-3',kind:'countdown',at:point(0,6),initialCount:3},{id:'void',kind:'hole',at:point(8,8)}], 'Every completed exit and absorption advances the countdown once. The west exit opens after three removals.'),
  make('lab-combined-all-001','Beyond the Block','Combined Mechanics',12,12,[...campaignArrows(6,14),path('portal-seeker',[[3,10],[4,10],[5,10]]),path('hole-relay',[[12,3],[12,2],[12,1]])],[
    {id:'count-3',kind:'countdown',at:point(6,10),initialCount:3},
    {id:'P',kind:'portal',at:point(7,10),partner:'Q'},{id:'Q',kind:'portal',at:point(9,10),partner:'P'},
    {id:'void',kind:'hole',at:point(11,10)},{id:'void-side',kind:'hole',at:point(12,0)},
  ], 'Remove three arrows, including an upper-right black-hole absorption, to open the countdown blocker in front of the portal approach. Then portal-seeker travels through P→Q and into the lower black hole.'),
];

export const LAB_GROUPS:readonly LabLevel['group'][]=['Countdown Blockers','Portals','Black Holes','Combined Mechanics'];
