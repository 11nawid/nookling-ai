import test from 'node:test';
import assert from 'node:assert/strict';
import { CompanionMind, interpretMessage } from './companionMind';
test('an idle companion settles down and wakes on approach, without selecting an expression', () => {
  const mind = new CompanionMind();
  let mood = '';
  for (let i=0;i<3600;i++) mood = mind.step(1/60,false,'blonde') ?? mood;
  assert.equal(mood,'sleepy');
  for (let i=0;i<240;i++) mood = mind.step(1/60,true,'blonde') ?? mood;
  assert.notEqual(mood,'sleepy');
  mind.tap(); mind.tap();
  assert.ok(['surprised','excited','confused'].includes(mind.step(1/60,true,'blonde') ?? ''));
});
test('message classifier picks a facial response from recognized vocabulary', () => {
  assert.equal(interpretMessage('I am feeling really lonely and sad').expression,'sad');
  assert.equal(interpretMessage('yay I finally won').expression,'excited');
  assert.equal(interpretMessage('zzzzzz').expression,'wonder');
});
