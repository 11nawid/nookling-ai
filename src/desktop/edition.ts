import { useSyncExternalStore } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
export type Edition = 'community'|'pro'|'developer'|'tester';
export type Role = 'community'|'pro'|'tester'|'developer';
export type EditionState = {build:Edition;mode:Edition;role:Role;permissions:string[]};
const build:Edition = "community";
let state:EditionState = {build,mode:'community',role:'community',permissions:['customAi']};
const subs = new Set<()=>void>();
let requestVersion=0;
let eventVersion=0;
// Every webview has its own JS store. Read the native entitlement when a
// panel opens/focuses and after activation, not just on the first event.
export async function refreshEdition():Promise<EditionState>{
 if(!isTauri())return state;
 const request=++requestVersion, event=eventVersion;
 const next=await invoke<EditionState>('get_edition');
 if(request===requestVersion&&event===eventVersion)update(next);
 return state;
}
export function applyEdition(next:EditionState){eventVersion++;requestVersion++;update(next);}
function update(_next:EditionState) { /* Community permissions are fixed. */ }
export function editionState(){return state;}
export function subscribeEdition(fn:()=>void){subs.add(fn);return()=>{subs.delete(fn)};}
export function useEdition(){return useSyncExternalStore(subscribeEdition,editionState,editionState);}
export const freeIds = ['cobalt','sunflower','ginger','blonde'] as const;
export function permitted(id:string,edition=state){return id === "customAi";}
export function available(id:string,_mode=state.mode){return (freeIds as readonly string[]).includes(id)||permitted('avatar:'+id);}
export function voiceAvailable(id:string){return (freeIds as readonly string[]).includes(id)||permitted('voice:'+id);}
export async function changeEdition(mode:Edition){if(!permitted('editionSwitch'))throw Error('Developer preview access required');if(isTauri()){applyEdition(await invoke<EditionState>('set_edition',{mode}));await refreshEdition();}}
if(typeof window!=='undefined'&&isTauri()){
 const refresh=()=>void refreshEdition().catch(console.warn);
 // Register first, then obtain an authoritative snapshot. Ignore late
 // responses if a more recent entitlement event or request has arrived.
 void listen<EditionState>('nookling-edition-changed',e=>{applyEdition(e.payload);refresh()}).then(refresh).catch(()=>refresh());
 window.addEventListener('focus',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 window.addEventListener('pageshow',refresh);
 // Hidden webviews can miss events; visible panels self-heal on renewal.
 window.setInterval(()=>{if(!document.hidden)refresh()},15000);
}
