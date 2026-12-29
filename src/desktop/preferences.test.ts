import test from 'node:test';
import assert from 'node:assert/strict';
import { canvasPoint, frameInterval, validCharacter } from './preferences';

test('desktop choices preserve all existing character IDs and safely restore settings', () => {
  for (const id of ['cobalt', 'sunflower', 'ginger', 'blonde']) assert.equal(validCharacter(id), id);
  assert.equal(validCharacter('removed-character'), 'cobalt');
  assert.equal(validCharacter(null), 'cobalt');
});

test('transparent pixel hit testing handles DPI and points outside every edge', () => {
  assert.deepEqual(canvasPoint(100, 150, 340, 400, 680, 800), { x: 200, y: 300 });
  for (const [x, y] of [[-1, 5], [1, -1], [340, 5], [5, 400]]) assert.equal(canvasPoint(x, y, 340, 400, 680, 800), null);
  assert.equal(canvasPoint(0, 0, 0, 0, 0, 0), null);
});

test('idle frame rate is lower while input and speech stay responsive', () => {
  assert.equal(frameInterval(false, false), 1000 / 20);
  assert.equal(frameInterval(true, false), 1000 / 60);
  assert.equal(frameInterval(false, true), 1000 / 60);
});
