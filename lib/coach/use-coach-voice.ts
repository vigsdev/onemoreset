"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LangCode } from "../sarvam/languages";
import type { Utterance } from "./brain";
import { LINES, MAX_COUNT, type LineId } from "./lines";
import { SpeechQueue } from "./queue";
import { clipUrl } from "./voice-config";

/**
 * Plays the coach's pre-made clips through one speech queue, so lines never overlap.
 * Call `unlock()` from a tap first: browsers block audio until the user interacts.
 */
export function useCoachVoice(lang: LangCode) {
  const queue = useRef(new SpeechQueue());
  const cache = useRef(new Map<string, HTMLAudioElement>());
  const playing = useRef<HTMLAudioElement | null>(null);
  /** Whether a new count may cut off what's playing. */
  const cuttable = useRef(false);
  const [speaking, setSpeaking] = useState(false);

  const clip = useCallback(
    (u: Utterance) => {
      const url = clipUrl(u, lang);
      let el = cache.current.get(url);
      if (!el) {
        el = new Audio(url);
        el.preload = "auto";
        cache.current.set(url, el);
      }
      return el;
    },
    [lang],
  );

  // Preload every clip for this language so the first count plays instantly.
  useEffect(() => {
    queue.current.clear();
    for (let n = 1; n <= MAX_COUNT; n++) clip({ kind: "count", n, priority: 0 });
    for (const id of Object.keys(LINES) as LineId[]) clip({ kind: "line", id, priority: 2 });
  }, [clip]);

  const pumpRef = useRef<() => void>(() => {});
  const pump = useCallback(() => {
    if (playing.current) return;
    const next = queue.current.next(performance.now());
    if (!next) return setSpeaking(false);
    const el = clip(next);
    playing.current = el;
    cuttable.current = next.kind === "line" && !!next.cut;
    setSpeaking(true);
    // A clip that stalls (slow network, background tab) must not block the queue or hands-free listening.
    // The timeout follows the clip's real length: live lines run 8–10 s, and a fixed 8 s timeout cut them off.
    const limit = () => (Number.isFinite(el.duration) && el.duration > 0 ? el.duration * 1000 + 3000 : 20_000);
    let stall = setTimeout(() => done(), limit());
    el.onloadedmetadata = () => {
      clearTimeout(stall);
      stall = setTimeout(() => done(), limit());
    };
    const done = () => {
      clearTimeout(stall);
      el.onloadedmetadata = null;
      if (playing.current !== el) return;
      el.pause();
      el.onended = el.onerror = null;
      playing.current = null;
      pumpRef.current();
    };
    el.onended = done;
    el.onerror = done;
    el.currentTime = 0;
    el.play().catch(done);
  }, [clip]);
  useEffect(() => {
    pumpRef.current = pump;
  }, [pump]);

  const say = useCallback(
    (utterances: Utterance[]) => {
      const now = performance.now();
      for (const u of utterances) queue.current.push(u, now);
      // A rep landed while a cuttable line plays: stop the line and say the count now.
      if (cuttable.current && playing.current && utterances.some(u => u.kind === "count")) {
        const el = playing.current;
        el.onended = el.onerror = el.onloadedmetadata = null;
        el.pause();
        playing.current = null;
        cuttable.current = false;
      }
      pump();
    },
    [pump],
  );

  const unlock = useCallback(() => {
    const el = clip({ kind: "count", n: 1, priority: 0 });
    el.muted = true;
    el.play()
      .then(() => {
        el.pause();
        el.currentTime = 0;
      })
      .catch(() => {})
      .finally(() => (el.muted = false));
  }, [clip]);

  const stop = useCallback(() => {
    queue.current.clear();
    playing.current?.pause();
    playing.current = null;
    setSpeaking(false);
  }, []);

  return { say, unlock, stop, speaking };
}
