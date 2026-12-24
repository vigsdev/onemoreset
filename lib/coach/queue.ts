import type { Utterance } from "./brain";

// Ordering rules for speech, separate from the audio element so they can be tested.
// - Counts always win: a new count drops any waiting lower-priority lines.
// - Only the newest count matters: waiting older counts are dropped (no "3… 4… 5" catch-up).
// - Encouragement (priority 2) is dropped if it waits longer than `maxWaitMs`.

export type Queued = Utterance & { at: number };

export class SpeechQueue {
  private items: Queued[] = [];
  constructor(private maxWaitMs = 1500) {}

  push(u: Utterance, now: number) {
    if (u.kind === "count") {
      this.items = this.items.filter(i => i.priority === 0 && i.kind !== "count");
    }
    this.items.push({ ...u, at: now });
    this.items.sort((a, b) => a.priority - b.priority || a.at - b.at);
  }

  /** Next utterance to play, or undefined. Drops stale low-priority items. */
  next(now: number): Queued | undefined {
    this.items = this.items.filter(i => i.priority < 2 || now - i.at <= this.maxWaitMs);
    return this.items.shift();
  }

  clear() {
    this.items = [];
  }

  get size() {
    return this.items.length;
  }
}
