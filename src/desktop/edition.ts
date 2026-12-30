import { useSyncExternalStore } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
export type Edition = 'community'|'pro'|'developer'|'tester';
export type Role = 'community'|'pro'|'tester'|'developer';
export type EditionState = {build:Edition;mode:Edition;role:Role;permissions:string[]};
const build:Edition = "community";
let state:EditionState = {build,mode:'community',role:'community',permissions:['customAi']};
const subs = new Set<()=>void>();
function update(_next:EditionState) { /* Community permissions are fixed. */ }
export function editionState(){return state;}
export function subscribeEdition(fn:()=>void){subs.add(fn);return()=>{subs.delete(fn)};}
export function useEdition(){return useSyncExternalStore(subscribeEdition,editionState,editionState);}
export const freeIds = ['cobalt','sunflower','ginger','blonde'] as const;
export function permitted(id:string,edition=state){return id === "customAi";}
export function available(id:string,_mode=state.mode){return (freeIds as readonly string[]).includes(id)||permitted('avatar:'+id);}
export function voiceAvailable(id:string){return (freeIds as readonly string[]).includes(id)||permitted('voice:'+id);}
export async function changeEdition(mode:Edition){if(!permitted('editionSwitch'))throw Error('Developer preview access required');if(isTauri())update(await invoke<EditionState>('set_edition',{mode}));}
if(typeof window!=='undefined'&&isTauri()){
 void listen<EditionState>('nookling-edition-changed',e=>update(e.payload));
 void invoke<EditionState>('get_edition').then(update).catch(console.error);
}
