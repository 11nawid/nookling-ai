/** Keep display text independent from the speakable version. Preserve contractions,
 * numbers, and natural pauses; do not pronounce formatting, emoticons or URLs. */
export function normalizeSpeechText(text: string): string {
  return text.normalize('NFKC')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/[^\s]+/gi, 'the link')
    .replace(/(?:\*|\(|\[)\s*(?:laughs?|giggles?|sighs?|smiles?|chuckles?|whispers?|pauses?|gasps?|clears throat)\s*(?:\*|\)|\])/gi, '')
    .replace(/(?:^|\s)(?:[:;=8][-^']?[)(DPpOo/\\]|<3)(?=\s|$)/g, ' ')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u20E3]/gu, '')
    .replace(/[‘’]/g, "'").replace(/[“”"«»]/g, '')
    .replace(/(?:^|\n)\s*(?:[-*•]+|\d+[.)])\s+/g, ' ')
    .replace(/[*_`#~]/g, '').replace(/\s*[—–]\s*/g, ', ')
    .replace(/\(([^()]*)\)/g, ', $1, ')
    .replace(/\[([^\]]*)\]/g, '$1')
    .replace(/[;:](?=\s|$)/g, ',').replace(/\.{2,}|…+/g, '.')
    .replace(/[!?]{2,}/g, s => s.includes('?') ? '?' : '!')
    .replace(/\s+([,.!?])/g, '$1').replace(/,{2,}/g, ',')
    .replace(/,\s*([.!?])/g, '$1').replace(/^[\s,.;:!?]+/, '')
    .replace(/\s+/g, ' ').trim();
}

/** Incremental speech chunks: never pass unfinished words or token fragments to TTS. */
export class SpeechPhrases implements AsyncIterable<string> {
  private buffer = '';
  private queue: string[] = [];
  private waiter: (() => void) | undefined;
  private ended = false;
  private emitted = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private emit(text: string) {
    const clean = normalizeSpeechText(text);
    if (clean && /[\p{L}\p{N}]/u.test(clean)) { this.queue.push(clean); this.emitted = true; }
    this.waiter?.(); this.waiter = undefined;
  }
  push(delta: string) {
    if (this.ended) return;
    clearTimeout(this.timer);
    this.buffer += delta;
    for (;;) {
      // Wait for a space after punctuation so a streamed decimal or word is not split.
      let end = -1;
      for (const match of this.buffer.matchAll(/[.!?]+["'”’)]*\s+/g)) {
        const before = this.buffer.slice(0, match.index! + 1);
        if (/\b(?:Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e)\.$/i.test(before) || /\b[A-Z]\.$/.test(before)) continue;
        end = match.index! + match[0].length; break;
      }
      if (end < 0 && this.buffer.length > (this.emitted ? 55 : 24)) {
        const clause = [...this.buffer.slice(0,90).matchAll(/[,;:]\s+/g)].find(m => m.index! >= (this.emitted ? 24 : 18) && this.buffer.slice(0,m.index).trim().split(/\s+/).length >= 4);
        if (clause) end = clause.index! + clause[0].length;
      }
      if (end < 0 && this.buffer.length > 100) {
        const prefix = this.buffer.slice(0, 100);
        const clause = Math.max(prefix.lastIndexOf(', '), prefix.lastIndexOf('; '), prefix.lastIndexOf(': '));
        const space = prefix.lastIndexOf(' ');
        end = clause > 45 ? clause + 1 : space > 35 ? space : -1;
      }
      if (end < 0) break;
      this.emit(this.buffer.slice(0, end)); this.buffer = this.buffer.slice(end).trimStart();
    }
    // Providers often pause after punctuation without sending the following space.
    // Only flush a complete word/sentence, never a numeric decimal or abbreviation.
    const candidate = this.buffer.trimEnd();
    if (/[!?]$/.test(candidate) || /[\p{L}]{2,}\.$/u.test(candidate) && !/\b(?:Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e)\.$/i.test(candidate)) {
      this.timer = setTimeout(() => { if (!this.ended && this.buffer.trimEnd() === candidate) { this.emit(this.buffer); this.buffer = ''; } }, 210);
    }
  }
  finish() { if (this.ended) return; clearTimeout(this.timer); this.emit(this.buffer); this.buffer = ''; this.ended = true; this.waiter?.(); }
  cancel() { clearTimeout(this.timer); this.queue = []; this.buffer = ''; this.ended = true; this.waiter?.(); }
  async *[Symbol.asyncIterator]() {
    while (!this.ended || this.queue.length) {
      if (this.queue.length) yield this.queue.shift()!;
      else await new Promise<void>(resolve => { this.waiter = resolve; });
    }
  }
}
