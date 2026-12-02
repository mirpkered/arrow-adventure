import type { Level, Point } from '../types';
export type Device =
 | { id:string; kind:'blocker'; at:Point }
 | { id:string; kind:'hole'; at:Point }
 | { id:string; kind:'portal'; at:Point; partner:string }
 | { id:string; kind:'gate'; at:Point; direction:Point; open:boolean }
 | { id:string; kind:'switch'; at:Point; gate:string };
export type LabLevel = { id:string; title:string; group:string; purpose:string; puzzle:Level; devices:Device[] };
export type LabState = { remaining:string[]; activated:string[] };
export type RouteSegment = { a:Point; b:Point; start:number; end:number };
export type LabMove = { kind:'blocked'|'exit'|'absorbed'|'activated'; distance:number; segments:RouteSegment[]; routeLength:number; bodyLength:number; switchId?:string; blockedBy?:string; portals:string[] };
export const DEVICE_RADIUS = .28;
export const SAMPLE_STEP = .025;
export const initialLabState = (level:LabLevel):LabState => ({remaining:level.puzzle.arrows.map(a=>a.id),activated:[]});
