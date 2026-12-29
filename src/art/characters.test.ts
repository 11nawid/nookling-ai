import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { CHARACTERS, getCharacterMeta } from './characters.ts';
import { EXPRESSIONS, EXPRESSION_TARGETS } from './math.ts';

test('defines all 4 unique characters with valid open-eye default expressions and thumbnails', () => {
  assert.equal(CHARACTERS.length, 4);
  const ids = new Set(CHARACTERS.map((c) => c.id));
  assert.equal(ids.size, 4);

  for (const ch of CHARACTERS) {
    assert.ok(EXPRESSIONS.includes(ch.defaultExpression), `${ch.id} has valid default expression`);
    assert.ok(
      EXPRESSION_TARGETS[ch.defaultExpression].lidOpenness >= 0.75,
      `${ch.id} starts with open eyes by default`
    );
    assert.ok(!ch.sleepyBarEyes, `${ch.id} does not force eyes closed as static bars`);
    assert.ok(!ch.playfulWinkIdle, `${ch.id} does not force one eye shut by default`);
    assert.ok(ch.thumbnail.startsWith('/assets/previews/') && existsSync('public'+ch.thumbnail), `${ch.id} has a packaged cached preview`);
    assert.ok(ch.pitchScale >= 0.8 && ch.pitchScale <= 1.3, `${ch.id} pitchScale in safe natural range`);
    assert.ok(ch.rateScale >= 0.8 && ch.rateScale <= 1.2, `${ch.id} rateScale in safe natural range`);
  }
});

test('getCharacterMeta returns matching character and falls back to cobalt', () => {
  assert.equal(getCharacterMeta('sunflower').name, 'Sunny');
  assert.equal(getCharacterMeta('sleepy').id, 'cobalt');
  assert.equal(getCharacterMeta('whimi').id, 'cobalt');
  assert.equal(getCharacterMeta('unknown-id').id, 'cobalt');
});
