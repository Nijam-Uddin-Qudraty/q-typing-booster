// Race typing rules (SPEC §8.3): wrong letters stay at the cursor until removed with Backspace.
// Correct text is locked, so progress never goes backwards. After 8 wrong letters, keys are ignored.

export const MAX_WRONG = 8;
export const NITRO_WORDS = 10;

export type RaceKeyResult = 'correct' | 'wrong' | 'blocked' | 'done' | 'nitro' | 'ignored';

export class RaceTyping {
  readonly text: string;
  i = 0;
  wrong: string[] = [];
  typed = 0;
  errors = 0;
  nitro = 0;
  /** ms after GO for each correct character (used to save a ghost). */
  readonly times: number[] = [];
  private wordClean = true;

  constructor(text: string) {
    this.text = text;
  }

  get done(): boolean {
    return this.i >= this.text.length;
  }

  key(ch: string, ms: number): RaceKeyResult {
    if (this.done || ch.length !== 1) return 'ignored';
    if (this.wrong.length >= MAX_WRONG) return 'blocked';
    this.typed++;
    if (this.wrong.length > 0 || ch !== this.text[this.i]) {
      this.wrong.push(ch);
      this.errors++;
      this.wordClean = false;
      this.nitro = 0;
      return 'wrong';
    }
    this.i++;
    this.times.push(Math.round(ms));
    if (this.done) return 'done';
    if (ch === ' ') {
      const clean = this.wordClean;
      this.wordClean = true;
      if (clean) {
        this.nitro++;
        if (this.nitro >= NITRO_WORDS) {
          this.nitro = 0;
          return 'nitro';
        }
      }
    }
    return 'correct';
  }

  /** Removes one wrong letter. Correct text can't be deleted. */
  backspace(): boolean {
    if (!this.wrong.length) return false;
    this.wrong.pop();
    return true;
  }

  get accuracy(): number {
    return this.typed ? Math.round(((this.typed - this.errors) / this.typed) * 100) : 100;
  }
}
