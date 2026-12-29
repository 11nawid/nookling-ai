import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPRESSIONS,
  RIG_ANCHORS,
  classifyHitZone,
  computeEyeLookVector,
  createInitialRig,
  cycleExpression,
  setExpression,
  stepRig,
  triggerBlink,
  triggerEyeFlinch,
  triggerGasp,
} from './math';
import { ARTICULATOR_POSES } from './lipsync';

test('supports 15 distinct emotions covering laugh, sad, cry, angry, and more', () => {
  assert.ok(EXPRESSIONS.length >= 15);
  for (const id of ['wonder', 'happy', 'laugh', 'sad', 'cry', 'angry', 'surprised', 'shy', 'excited', 'sleepy', 'thinking', 'confused', 'smirk', 'shocked', 'love']) {
    assert.ok((EXPRESSIONS as readonly string[]).includes(id), `missing emotion ${id}`);
  }
});

test('head pose and gaze track pointer within safe anatomical bounds', () => {
  const rig = createInitialRig(42);
  for (let i = 0; i < 60; i++) {
    stepRig(rig, { pointerNormX: 1.0, pointerNormY: -0.8, pointerLocalX: 460, pointerLocalY: -360, pointerActive: true }, 1 / 60);
  }
  assert.ok(rig.yaw > 0.45 && rig.yaw <= 1);
  assert.ok(rig.pitch < -0.25 && rig.pitch >= -1);
  assert.ok(rig.leftGaze.x > 0.5 && rig.rightGaze.x > 0.5);
});

test('eyes converge inward when pointer approaches the nose bridge', () => {
  const left = computeEyeLookVector(RIG_ANCHORS.leftEye.x, RIG_ANCHORS.leftEye.y, 0, 0, 0, 0);
  const right = computeEyeLookVector(RIG_ANCHORS.rightEye.x, RIG_ANCHORS.rightEye.y, 0, 0, 0, 0);
  assert.ok(left.x > 0);
  assert.ok(right.x < 0);
});

test('blink lifecycle closes, holds, and reopens smoothly', () => {
  const rig = createInitialRig(99);
  triggerBlink(rig);
  let maxBlink = 0;
  for (let i = 0; i < 35; i++) {
    stepRig(rig, { pointerNormX: 0, pointerNormY: 0, pointerLocalX: 0, pointerLocalY: 0, pointerActive: false }, 1 / 60);
    maxBlink = Math.max(maxBlink, rig.blink.amount);
  }
  assert.equal(maxBlink, 1);
  assert.ok(rig.blink.amount < 0.05);
});

test('cry emotion spawns falling teardrops and curves mouth downward', () => {
  const rig = createInitialRig(15);
  setExpression(rig, 'cry');
  for (let i = 0; i < 90; i++) {
    stepRig(rig, { pointerNormX: 0, pointerNormY: 0, pointerLocalX: 0, pointerLocalY: 0, pointerActive: false }, 1 / 60);
  }
  assert.ok(rig.expressionBlend.tearLevel > 0.9);
  assert.ok(rig.mouthCurve < -0.75);
  assert.ok(rig.tears.some((t) => t.active && t.y > 48), 'cry should spawn descending teardrops');
});

test('laugh emotion widens smile, squints eyes joyfully, and bounces head', () => {
  const rig = createInitialRig(21);
  setExpression(rig, 'laugh');
  let maxBounce = 0;
  for (let i = 0; i < 60; i++) {
    stepRig(rig, { pointerNormX: 0, pointerNormY: 0, pointerLocalX: 0, pointerLocalY: 0, pointerActive: false }, 1 / 60);
    maxBounce = Math.max(maxBounce, Math.abs(rig.emotionOffsetY));
  }
  assert.ok(rig.mouthCurve > 0.85);
  assert.ok(rig.mouthWidth > 1.2);
  assert.ok(rig.expressionBlend.happySquint > 0.8);
  assert.ok(maxBounce > 2);
});

test('asymmetric emotions produce distinct left/right brow heights and mouth skew', () => {
  const rig = createInitialRig(33);
  setExpression(rig, 'smirk');
  for (let i = 0; i < 50; i++) {
    stepRig(rig, { pointerNormX: 0, pointerNormY: 0, pointerLocalX: 0, pointerLocalY: 0, pointerActive: false }, 1 / 60);
  }
  assert.ok(Math.abs(rig.expressionBlend.browLiftR - rig.expressionBlend.browLiftL) > 10);
  assert.ok(rig.mouthSkew > 0.6);
});

test('live speech drive drives real muscle springs for OO, bilabial M/B/P, and TH tongue', () => {
  const rig = createInitialRig(77);
  // Rounded vowel OO
  for (let i = 0; i < 36; i++) {
    stepRig(
      rig,
      {
        pointerNormX: 0,
        pointerNormY: 0,
        pointerLocalX: 0,
        pointerLocalY: 0,
        pointerActive: false,
        speech: { speaking: true, pose: ARTICULATOR_POSES.OO, energy: 0.9, lowMid: 0.8, highSib: 0.0 },
      },
      1 / 60
    );
  }
  assert.equal(rig.isSpeaking, true);
  assert.ok(rig.articulators.pos.lipRound > 0.78);
  assert.ok(rig.mouthWidth < 0.86);

  // Bilabial seal M/B/P forces mouth firmly shut
  for (let i = 0; i < 24; i++) {
    stepRig(
      rig,
      {
        pointerNormX: 0,
        pointerNormY: 0,
        pointerLocalX: 0,
        pointerLocalY: 0,
        pointerActive: false,
        speech: { speaking: true, pose: ARTICULATOR_POSES.PP, energy: 0.9, lowMid: 0.2, highSib: 0.0 },
      },
      1 / 60
    );
  }
  assert.ok(rig.articulators.pos.bilabialClose > 0.8);
  assert.ok(rig.mouthOpen < 0.12);

  // Interdental TH raises & protrudes tongue tip
  for (let i = 0; i < 24; i++) {
    stepRig(
      rig,
      {
        pointerNormX: 0,
        pointerNormY: 0,
        pointerLocalX: 0,
        pointerLocalY: 0,
        pointerActive: false,
        speech: { speaking: true, pose: ARTICULATOR_POSES.TH, energy: 0.85, lowMid: 0.3, highSib: 0.5 },
      },
      1 / 60
    );
  }
  assert.ok(rig.articulators.pos.tongueTip > 0.8);
  assert.ok(rig.articulators.pos.tongueProtrude > 0.7);
});

test('clicking triggers gasp pulse, eye flinch, and cycles cleanly through emotions', () => {
  const rig = createInitialRig(7);
  triggerGasp(rig, 0.9);
  triggerEyeFlinch(rig, 'left');
  assert.ok(rig.surprisePulse >= 0.85);
  assert.equal(rig.leftWink, 1);
  assert.equal(cycleExpression(rig), 'happy');
});

test('hit zone classification identifies all facial regions accurately', () => {
  assert.equal(classifyHitZone(RIG_ANCHORS.leftEye.x, RIG_ANCHORS.leftEye.y), 'left-eye');
  assert.equal(classifyHitZone(RIG_ANCHORS.rightEye.x, RIG_ANCHORS.rightEye.y), 'right-eye');
  assert.equal(classifyHitZone(RIG_ANCHORS.mouth.x, RIG_ANCHORS.mouth.y), 'mouth');
  assert.equal(classifyHitZone(RIG_ANCHORS.nose.x, RIG_ANCHORS.nose.y), 'nose');
  assert.equal(classifyHitZone(0, -310), 'hair');
  assert.equal(classifyHitZone(155, 115), 'cheek');
  assert.equal(classifyHitZone(-480, 420), 'background');
});

test('speech springs stay stable at 20 fps and visibly alternate closed and open vowels', () => {
  const rig=createInitialRig(172);
  const drive=(pose:typeof ARTICULATOR_POSES.AA,frames:number)=>{
    for(let i=0;i<frames;i++)stepRig(rig,{pointerNormX:0,pointerNormY:0,pointerLocalX:0,pointerLocalY:0,pointerActive:false,speech:{speaking:true,pose,energy:.85,lowMid:.6,highSib:.1}},.05);
  };
  for(let i=0;i<8;i++){
    drive(ARTICULATOR_POSES.PP,3);assert.ok(rig.mouthOpen<.12);
    drive(ARTICULATOR_POSES.AA,4);assert.ok(rig.mouthOpen>.60);
    assert.ok(Number.isFinite(rig.articulators.vel.jawDrop));
  }
});
