import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTimedVisemeTimeline, makePcmEnvelope, sampleNativeSpeech } from './nativeLipSync';

test('native clock drives real timed vowel, closed M, and silence independent of browser timers',()=>{
 const timeline=buildTimedVisemeTimeline('mom',.8,[['m',.10,.20],['\u0251',.20,.52],['m',.52,.62]]);
 const pcm=new Float32Array(19200);for(let i=4800;i<12480;i++)pcm[i]=Math.sin(i*.1)*.1;
 const segment={start:10,end:10.8,timeline,envelope:makePcmEnvelope(pcm)};
 assert.equal(sampleNativeSpeech([segment],9.9).speaking,false);
 const closed=sampleNativeSpeech([segment],10.13);assert.ok(closed.pose.bilabialClose>.9);assert.ok(closed.pose.jawDrop<.1);
 const open=sampleNativeSpeech([segment],10.34);assert.equal(open.speaking,true);assert.ok(open.pose.jawDrop>.7);assert.ok(open.energy>.5);
 const rest=sampleNativeSpeech([segment],10.74);assert.ok(rest.pose.jawDrop<.07);
 assert.equal(sampleNativeSpeech([segment],10.81).speaking,false);
});
test('phoneme map covers rounded vowels, labiodentals, tongue and gaps',()=>{
 const tl=buildTimedVisemeTimeline('foo',1,[['f',.1,.2],['u',.2,.5],['\u03b8',.55,.75]]);
 assert.deepEqual(tl.map(t=>t.viseme),['SIL','FF','OO','SIL','TH','SIL']);
 assert.equal(tl.at(-1)?.endSec,1);
});
