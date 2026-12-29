import test from 'node:test';
import assert from 'node:assert/strict';
import { extractSpeakableDelta } from './typingSpeech';

test('waits until a word completes with space or punctuation before speaking', () => {
  const step1 = extractSpeakableDelta('Hel', 'Hell', 0, false);
  assert.equal(step1.chunk, '');
  assert.equal(step1.nextSpokenIndex, 0);

  const step2 = extractSpeakableDelta('Hello', 'Hello ', 0, false);
  assert.equal(step2.chunk, 'Hello');
  assert.equal(step2.nextSpokenIndex, 6);

  const step3 = extractSpeakableDelta('Hello ', 'Hello world!', 6, false);
  assert.equal(step3.chunk, 'world!');
  assert.equal(step3.nextSpokenIndex, 12);
});

test('never repeats already spoken words as new characters arrive', () => {
  const step = extractSpeakableDelta('Hello world ', 'Hello world how', 12, false);
  assert.equal(step.chunk, '');
  assert.equal(step.nextSpokenIndex, 12);

  const stepDone = extractSpeakableDelta('Hello world how', 'Hello world how ', 12, false);
  assert.equal(stepDone.chunk, 'how');
  assert.equal(stepDone.nextSpokenIndex, 16);
});

test('flushTrailing emits unfinished final word after typing pause', () => {
  const res = extractSpeakableDelta('Hello world', 'Hello world', 6, true);
  assert.equal(res.chunk, 'world');
  assert.equal(res.nextSpokenIndex, 11);
});

test('handles clearing and backward editing cleanly without getting stuck', () => {
  const cleared = extractSpeakableDelta('Hello world', '', 11, false);
  assert.equal(cleared.chunk, '');
  assert.equal(cleared.nextSpokenIndex, 0);

  const edited = extractSpeakableDelta('Hello world ', 'Hello there ', 12, false);
  assert.equal(edited.chunk, 'there');
  assert.equal(edited.nextSpokenIndex, 12);
});
