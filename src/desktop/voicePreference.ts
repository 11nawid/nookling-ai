import { available,voiceAvailable,permitted } from './edition';
import { CHARACTERS } from '../art/characters';
export const VOICE_PREF='nookling.voice';
export const CHARACTER_VOICES='nookling.character-voices';
export function voiceOverrides():Record<string,string>{return {}}
export function setCharacterVoice(_character:string,_voice:string):never {throw Error("Per-character voice overrides are not included in Community")}
export function selectedVoice(character:string) {
 try{
  const id=localStorage.getItem(VOICE_PREF);if(id&&id!=='character'&&voiceAvailable(id)&&CHARACTERS.some(c=>c.id===id))return id;
 }catch{}
 return voiceAvailable(character)&&CHARACTERS.some(c=>c.id===character)?character:'cobalt';
}
