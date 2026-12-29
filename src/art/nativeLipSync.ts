import { ARTICULATOR_POSES, ArticulatorPose, buildVisemeTimeline, sampleArticulatorPose, VisemeId, VisemeSegment } from './lipsync';
import type { SpeechDrive } from './math';

export type PhonemeTiming = [phoneme:string,start:number,end:number];
export type PcmEnvelope = { rms: Float32Array; peak: number; step: number };
export type TimedSpeechSegment = { start:number; end:number; timeline:VisemeSegment[]; envelope:PcmEnvelope };

const ipaGroups: [VisemeId,string][] = [
  ['PP','pbm'], ['FF','fv'], ['TH','\u03b8\u00f0'], ['DD','tdn\u027e\u0273\u0272'],
  ['LL','l\u026b'], ['KK','kg\u0261\u014b\u028b\u0263\u0294x'],
  ['CH','\u0283\u0292\u02a7\u02a4\u0255\u0291'], ['SS','sz'], ['RR','r\u0279\u027b\u027d\u025a\u025d'],
  ['AA','a\u00e6\u0251\u0250\u028c\u0259\u025c\u025e\u025b\u0252h\u0265'],
  ['EE','ei\u026a\u0268\u026f\u028fj\u1d7b'], ['OO','ou\u028a\u0254\u00f8\u0153w\u0289'],
];
const modifiers = /^[\u02c8\u02cc\u02d0\u02d1\u02b0\u02b2\u0300-\u036f]+$/;
const quiet = /^[\s,.;:!?"'()\-\u2013\u2014\u2026]+$/;
function phonemeViseme(symbol:string): VisemeId | null {
  if (!symbol || quiet.test(symbol)) return 'SIL';
  if (modifiers.test(symbol)) return null;
  for (const char of symbol) for (const [viseme,group] of ipaGroups) if(group.includes(char)) return viseme;
  return 'SIL';
}

/** Use phoneme durations emitted by the same model that generated the waveform. */
export function buildTimedVisemeTimeline(text:string, duration:number, marks:readonly PhonemeTiming[]):VisemeSegment[] {
  const safe = marks.filter(m=>Array.isArray(m)&&typeof m[0]==='string'&&Number.isFinite(m[1])&&Number.isFinite(m[2])&&m[2]>m[1]&&m[1]<duration&&m[2]>0)
    .map(([phoneme,start,end])=>({phoneme,start:Math.max(0,start),end:Math.min(duration,end),viseme:phonemeViseme(phoneme)})).sort((a,b)=>a.start-b.start);
  if(!safe.some(m=>m.viseme && m.viseme!=='SIL'))return buildVisemeTimeline(text,duration);
  const segments:VisemeSegment[]=[];let cursor=0;
  const append=(viseme:VisemeId,start:number,end:number)=>{
    if(end<=start)return;
    const last=segments.at(-1);if(last?.viseme===viseme && Math.abs(last.endSec-start)<.002)last.endSec=end;
    else segments.push({viseme,startSec:start,endSec:end});
  };
  for(let i=0;i<safe.length;i++){
    const mark=safe[i];const start=Math.max(cursor,mark.start);if(mark.end<=start)continue;
    if(start>cursor)append('SIL',cursor,start);
    // A stress mark belongs to the next sound; a length mark extends the previous one.
    const viseme=mark.viseme ?? (/^[\u02d0\u02d1]/.test(mark.phoneme)?segments.at(-1)?.viseme:safe.slice(i+1).find(m=>m.viseme!==null)?.viseme) ?? 'SIL';
    append(viseme,start,mark.end);cursor=mark.end;
  }
  if(cursor<duration)append('SIL',cursor,duration);
  return segments;
}

export function makePcmEnvelope(pcm:Float32Array, sampleRate=24000):PcmEnvelope {
  const size=Math.max(1,Math.round(sampleRate*.01)), rms=new Float32Array(Math.ceil(pcm.length/size));let peak=0;
  for(let i=0;i<rms.length;i++){
    let sum=0;const end=Math.min(pcm.length,(i+1)*size);for(let j=i*size;j<end;j++)sum+=pcm[j]*pcm[j];
    rms[i]=Math.sqrt(sum/Math.max(1,end-i*size));peak=Math.max(peak,rms[i]);
  }
  return {rms,peak,step:size/sampleRate};
}

const idle=():SpeechDrive=>({speaking:false,pose:ARTICULATOR_POSES.SIL,energy:0,lowMid:0,highSib:0});
/** The audio clock is authoritative: even though the renderer ticks independently,
 * a native phrase uses its own playback-relative time, never a browser TTS timer. */
export function sampleNativeSpeech(segments:readonly TimedSpeechSegment[], clock:number, lowMid=0,highSib=0):SpeechDrive {
  const segment=segments.find(s=>clock>=s.start&&clock<s.end);
  if(!segment)return idle();
  const t=clock-segment.start;const env=segment.envelope;
  const pos=t/env.step,i=Math.max(0,Math.min(env.rms.length-1,Math.floor(pos))),j=Math.min(env.rms.length-1,i+1);
  const frame=(env.rms[i]||0)+((env.rms[j]||0)-(env.rms[i]||0))*Math.max(0,Math.min(1,pos-i));
  const energy=Math.max(0,Math.min(1,Math.sqrt(frame/Math.max(.002,env.peak*.60))));
  let pose:ArticulatorPose=sampleArticulatorPose(segment.timeline,t);
  const active=segment.timeline.find(s=>t>=s.startSec&&t<s.endSec)?.viseme;
  // Timings shape consonants and vowels; waveform energy supplies visible motion
  // in any tiny alignment gap. Never override a true bilabial seal or F/V tuck.
  if(active==='SIL' && frame<Math.max(.001,env.peak*.025))pose=ARTICULATOR_POSES.SIL;
  else if(pose.bilabialClose<.25&&pose.lipTuck<.6&&energy>.16){
    pose={...pose,jawDrop:Math.max(pose.jawDrop,.28*energy),teethGap:Math.max(pose.teethGap,.17*energy)};
  }
  return {speaking:true,pose,energy,lowMid:Math.max(lowMid*.75,energy*.32),highSib:highSib*.75};
}
