import test from 'node:test';
import assert from 'node:assert/strict';
import { SpeechPhrases, normalizeSpeechText } from './speechPhrases';

test('streams complete phrases without losing or duplicating words', async () => {
  const stream = new SpeechPhrases();
  const it = stream[Symbol.asyncIterator]();
  stream.push('Hey, I am Cob'); stream.push('alt! How are');
  assert.equal((await it.next()).value, 'Hey, I am Cobalt!');
  stream.push(' you today?'); stream.finish();
  assert.equal((await it.next()).value, 'How are you today?');
  assert.equal((await it.next()).done, true);
});
test('preserves abbreviations and decimal numbers', async () => {
  const stream = new SpeechPhrases(); stream.push('Dr. Smith said 3.'); stream.push('14 is pi. Nice!'); stream.finish();
  const phrases = []; for await (const p of stream) phrases.push(p);
  assert.deepEqual(phrases, ['Dr. Smith said 3.14 is pi.', 'Nice!']);
});
test('cancel releases a pending reader', async () => {
  const stream = new SpeechPhrases(); const pending = stream[Symbol.asyncIterator]().next(); stream.cancel();
  assert.equal((await pending).done, true);
});

test('voice preserves contractions and natural punctuation without reading decoration', () => {
  assert.equal(normalizeSpeechText('“I’m fine!!” 😊 How about you? ;) (smiles)'), "I'm fine! How about you?");
  assert.equal(normalizeSpeechText('**Settings:** choose [Local AI](https://example.com), then continue.'), 'Settings, choose Local AI, then continue.');
  assert.equal(normalizeSpeechText('The number is 3.14, not 314.'), 'The number is 3.14, not 314.');
});
test('first complete sentence is available before AI finishes', async () => {
  const stream = new SpeechPhrases(); const it = stream[Symbol.asyncIterator]();
  stream.push("I'm doing well!");
  assert.equal((await it.next()).value, "I'm doing well!");
  stream.push(' How are you?'); stream.finish();
  assert.equal((await it.next()).value, 'How are you?');
});

test('long streaming replies preserve all words when split into manageable phrases', async () => {
  const original = 'I think we should start with the smaller task, then we can see whether it works and decide what to improve afterward. This is another little sentence.';
  const stream = new SpeechPhrases();
  for(let i=0;i<original.length;i+=3)stream.push(original.slice(i,i+3));
  stream.finish();const chunks=[];for await(const chunk of stream) chunks.push(chunk);
  assert.ok(chunks.length>=2);
  assert.equal(chunks.join(' '),original);
});
