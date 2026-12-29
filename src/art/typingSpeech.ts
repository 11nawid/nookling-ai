export interface TypingSpeechDelta {
  /** New complete word(s) or phrase chunk ready to be spoken immediately. */
  chunk: string;
  /** Updated character offset in the text that has now been dispatched. */
  nextSpokenIndex: number;
}

/**
 * Compute newly completed words as a user types so each word is spoken aloud
 * once, in real time, without repeating already-spoken text.
 *
 * When `flushTrailing` is true (e.g. after a short typing pause), any remaining
 * unfinished word at the end is also emitted.
 */
export function extractSpeakableDelta(
  prevText: string,
  nextText: string,
  spokenIndex: number,
  flushTrailing = false
): TypingSpeechDelta {
  if (!nextText) {
    return { chunk: '', nextSpokenIndex: 0 };
  }

  // If the user deleted or edited text before the already-spoken cursor, rewind safely
  let cursor = Math.max(0, Math.min(spokenIndex, prevText.length, nextText.length));
  if (nextText.slice(0, cursor) !== prevText.slice(0, cursor)) {
    // Find longest matching prefix, then snap back to previous whitespace boundary
    let common = 0;
    const limit = Math.min(cursor, nextText.length);
    while (common < limit && prevText[common] === nextText[common]) {
      common++;
    }
    const lastSpace = nextText.slice(0, common).lastIndexOf(' ');
    cursor = lastSpace >= 0 ? lastSpace + 1 : 0;
  }

  const tail = nextText.slice(cursor);
  if (!tail) {
    return { chunk: '', nextSpokenIndex: cursor };
  }

  if (flushTrailing) {
    const trimmed = tail.trim();
    return {
      chunk: trimmed,
      nextSpokenIndex: nextText.length,
    };
  }

  // Speak immediately once a word ends with whitespace or sentence punctuation
  let lastBoundary = -1;
  for (let i = 0; i < tail.length; i++) {
    const ch = tail[i];
    if (/\s/.test(ch) || ch === '.' || ch === '!' || ch === '?' || ch === ',' || ch === ';' || ch === ':') {
      lastBoundary = i;
    }
  }

  if (lastBoundary < 0) {
    return { chunk: '', nextSpokenIndex: cursor };
  }

  const rawChunk = tail.slice(0, lastBoundary + 1).trim();
  const nextIndex = cursor + lastBoundary + 1;
  return {
    chunk: rawChunk,
    nextSpokenIndex: nextIndex,
  };
}
