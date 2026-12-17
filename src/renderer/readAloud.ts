/** Read aloud with the system's voices (Web Speech API), one Book view block at a time. */
import type { Block } from '../core/reflow';

export class ReadAloud {
  private on = false;
  private gen = 0; // cancel() may still deliver onend for an old utterance; ignore old chains

  constructor(private blocks: Block[], private onBlock: (i: number) => void, private onStop: (error?: string) => void) {}

  get active() { return this.on; }

  static get supported() { return 'speechSynthesis' in window; }

  start(from: number) {
    this.on = true;
    speechSynthesis.cancel();
    this.speak(from, ++this.gen);
  }

  stop(error?: string) {
    if (!this.on) return;
    this.on = false;
    speechSynthesis.cancel();
    this.onStop(error);
  }

  private speak(i: number, gen: number) {
    if (!this.on || gen !== this.gen) return;
    if (i >= this.blocks.length) return this.stop();
    this.onBlock(i);
    const u = new SpeechSynthesisUtterance(this.blocks[i].text);
    u.onend = () => this.speak(i + 1, gen);
    u.onerror = (e) => { if (gen === this.gen && e.error !== 'interrupted' && e.error !== 'canceled') this.stop(e.error); };
    speechSynthesis.speak(u);
  }
}
