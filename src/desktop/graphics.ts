import {useSyncExternalStore} from 'react';
export const SETTINGS_KEY='nookling.graphics-accessibility';
export type GraphicsMode='auto'|'battery'|'balanced'|'quality';
export type GraphicsAccess={graphics:GraphicsMode;reducedMotion:boolean;highContrast:boolean;largeText:boolean;trackPointer:boolean;clickThrough:boolean};
export const defaults:GraphicsAccess={graphics:'auto',reducedMotion:false,highContrast:false,largeText:false,trackPointer:true,clickThrough:true};
export function validateSettings(value:unknown):GraphicsAccess{
 const v=(value&&typeof value==='object'?value:{}) as Partial<GraphicsAccess>;
 const d={...defaults};
 if(['auto','battery','balanced','quality'].includes(String(v.graphics)))d.graphics=v.graphics!;
 for(const k of ['reducedMotion','highContrast','largeText','trackPointer','clickThrough'] as const)if(typeof v[k]==='boolean')d[k]=v[k]!;
 return d;
}
function load(){try{return validateSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}'))}catch{return {...defaults}}}
let state=load();const listeners=new Set<()=>void>();
export function settings(){return state}
export function subscribeSettings(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn)}}
export function applySettings(value:unknown){state=validateSettings(value);try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(state))}catch{}listeners.forEach(f=>f());}
export function updateSettings(patch:Partial<GraphicsAccess>){applySettings({...state,...patch})}
export function useGraphicsSettings(){return useSyncExternalStore(subscribeSettings,settings,settings)}
if(typeof window!=='undefined')window.addEventListener('storage',e=>{if(e.key===SETTINGS_KEY){state=load();listeners.forEach(fn=>fn());}});
export type Tier=Exclude<GraphicsMode,'auto'>;
export function graphicsPlan(tier:Tier,realistic:boolean,active:boolean){
 const fps=tier==='battery'?(active?24:12):tier==='quality'?(active?(realistic?45:60):30):(active?(realistic?30:60):20);
 return {fps,scale:tier==='battery'?.75:tier==='quality'?2:1.25,headDensity:tier==='battery'?.75:tier==='quality'?1.5:1};
}
export class GraphicsGovernor{
 private tier:Tier='balanced';private ema=0;private ticks=0;private lastChange=0;
 get(mode:GraphicsMode):Tier{return mode==='auto'?this.tier:mode}
 observe(ms:number,now:number,realistic:boolean):boolean{
  this.ema=this.ema?this.ema*.92+ms*.08:ms;this.ticks++;
  if(this.ticks<25||now-this.lastChange<2500)return false;
  const old=this.tier;
  if(this.ema>(realistic?29:18))this.tier='battery';
  else if(this.ema<(realistic?11:7))this.tier=this.tier==='battery'?'balanced':'quality';
  else if(this.tier==='quality'&&this.ema>(realistic?20:13))this.tier='balanced';
  if(old!==this.tier){this.lastChange=now;return true}return false;
 }
}
