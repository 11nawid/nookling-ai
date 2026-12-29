export const TELEMETRY_KEY='nookling.diagnostics';
export type Telemetry={fps:number;frameMs:number;backend:string;character:string;tier:string;heapBytes:number|null;voiceLatencyMs:number|null;at:number};
let voiceLatencyMs:number|null=null;
export function setVoiceLatency(ms:number){voiceLatencyMs=Math.round(ms)}
export function reportTelemetry(data:Omit<Telemetry,'voiceLatencyMs'|'heapBytes'|'at'>){
 if(import.meta.env.VITE_NOOKLING_EDITION!=='developer')return;
 const memory=(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory;
 const value:Telemetry={...data,voiceLatencyMs,heapBytes:memory?.usedJSHeapSize??null,at:Date.now()};
 try{localStorage.setItem(TELEMETRY_KEY,JSON.stringify(value))}catch{}
}
export function telemetry():Telemetry|null{try{return JSON.parse(localStorage.getItem(TELEMETRY_KEY)||'null')}catch{return null}}
