import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVisemeTimeline,
  buildWordTimeline,
  computeSpeechBandLevels,
  sampleArticulatorPose,
  wordToVisemes,
} from './lipsync';

test('wordToVisemes decomposes real English words phonetically (digraphs & silent e)', () => {
  const mother = wordToVisemes('mother');
  assert.equal(mother[0], 'PP', 'mother begins with bilabial M');
  assert.ok(mother.includes('TH'), 'mother includes interdental TH');
  assert.equal(mother[mother.length - 1], 'RR', 'mother ends with R');

  const phone = wordToVisemes('phone');
  assert.equal(phone[0], 'FF', 'ph maps to labiodental FF');
  assert.ok(phone.includes('OO'), 'phone has O vowel');
  assert.equal(phone[phone.length - 1], 'DD', 'silent trailing e is stripped after n');

  const think = wordToVisemes('think');
  assert.equal(think[0], 'TH', 'think begins with tongue-between-teeth TH');
  assert.equal(think[think.length - 1], 'KK', 'think ends with velar K');

  const hello = wordToVisemes('hello');
  assert.ok(hello.includes('LL'), 'double l collapses to single LL');
  assert.equal(hello[hello.length - 1], 'OO', 'hello finishes on rounded OO');

  const love = wordToVisemes('love');
  assert.equal(love[0], 'LL', 'love begins with alveolar L');
  assert.equal(love[love.length - 1], 'FF', 'love ends on labiodental V after silent e');
});

test('buildWordTimeline locks exact word duration monotonically', () => {
  const tl = buildWordTimeline('beautiful', 0.52);
  assert.ok(tl.length >= 4);
  assert.equal(tl[0].startSec, 0);
  assert.ok(Math.abs(tl[tl.length - 1].endSec - 0.52) < 1e-6);
  for (let i = 1; i < tl.length; i++) {
    assert.ok(Math.abs(tl[i].startSec - tl[i - 1].endSec) < 1e-6);
    assert.ok(tl[i].endSec > tl[i].startSec);
  }
});

test('buildVisemeTimeline covers sentence duration and inserts pauses at punctuation', () => {
  const tl = buildVisemeTimeline('Wait, stop!', 1.6);
  assert.ok(tl.some((seg) => seg.viseme === 'SIL'));
  assert.ok(Math.abs(tl[tl.length - 1].endSec - 1.6) < 1e-6);
  assert.equal(tl[tl.length - 1].viseme, 'SIL');
});

test('sampleArticulatorPose distinguishes bilabial M, labiodental F, interdental TH, and open A', () => {
  const mPose = sampleArticulatorPose(buildWordTimeline('m', 0.3), 0.1);
  assert.ok(mPose.bilabialClose > 0.9);
  assert.ok(mPose.jawDrop < 0.15);

  const fPose = sampleArticulatorPose(buildWordTimeline('f', 0.3), 0.1);
  assert.ok(fPose.lipTuck > 0.9);

  const thPose = sampleArticulatorPose(buildWordTimeline('th', 0.3), 0.1);
  assert.ok(thPose.tongueProtrude > 0.8);
  assert.ok(thPose.tongueTip > 0.8);

  const aPose = sampleArticulatorPose(buildWordTimeline('a', 0.3), 0.1);
  assert.ok(aPose.jawDrop > 0.85);
});

test('computeSpeechBandLevels separates silent vs formant-active audio bins', () => {
  const silent = new Uint8Array(128).fill(0);
  assert.equal(computeSpeechBandLevels(silent, 24000, 256).energy, 0);

  const vocal = new Uint8Array(128).fill(0);
  for (let i = 4; i <= 12; i++) vocal[i] = 190;
  const levels = computeSpeechBandLevels(vocal, 24000, 256);
  assert.ok(levels.energy > 0.35);
  assert.ok(levels.lowMid > 0.6);
});
