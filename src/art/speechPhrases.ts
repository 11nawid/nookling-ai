/** Incremental speech chunks: never pass unfinished words or token fragments to TTS. */
export class SpeechPhrases implements AsyncIterable<string> {
  private buffer = '';
  private queue: string[] = [];
  private waiter: (() => void) | undefined;
  private ended = false;
  private emit(text: string) {
    const clean = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`#~]/g, '').replace(/\s+/g, ' ').trim();
    if (clean) this.queue.push(clean);
    this.waiter?.(); this.waiter = undefined;
  }
  push(delta: string) {
    if (this.ended) return;
    this.buffer += delta;
    for (;;) {
      // Wait for a space after punctuation so a streamed decimal or word is not split.
      let end = -1;
      for (const match of this.buffer.matchAll(/[.!?]+["'”’)]*\s+/g)) {
        const before = this.buffer.slice(0, match.index! + 1);
        if (/\b(?:Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e)\.$/i.test(before) || /\b[A-Z]\.$/.test(before)) continue;
        end = match.index! + match[0].length; break;
      }
      if (end < 0 && this.buffer.length > 55) {
        const clause = [...this.buffer.slice(0,90).matchAll(/[,;:]\s+/g)].find(m => m.index! >= 24 && this.buffer.slice(0,m.index).trim().split(/\s+/).length >= 4);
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
  }
  finish() { if (this.ended) return; this.emit(this.buffer); this.buffer = ''; this.ended = true; this.waiter?.(); }
  cancel() { this.queue = []; this.buffer = ''; this.ended = true; this.waiter?.(); }
  async *[Symbol.asyncIterator]() {
    while (!this.ended || this.queue.length) {
      if (this.queue.length) yield this.queue.shift()!;
      else await new Promise<void>(resolve => { this.waiter = resolve; });
    }
  }
}
