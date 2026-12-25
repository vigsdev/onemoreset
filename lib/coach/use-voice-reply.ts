"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type ListenState = "idle" | "listening" | "thinking";

const SPEECH_RMS = 0.035; // above this = someone is talking
const START_TIMEOUT_MS = 5000; // nobody spoke → give up quietly
const END_SILENCE_MS = 900; // pause after speech → they're done
const MAX_MS = 7000;

/**
 * Hands-free listening for short spoken answers.
 * `prepare()` asks for the mic (call it from a tap). `listen()` records until the user stops talking
 * and resolves with the clip, or null if nobody spoke.
 */
export type ListenOptions = { maxMs?: number; endSilenceMs?: number; startTimeoutMs?: number };

export function useVoiceReply() {
  const stream = useRef<MediaStream | null>(null);
  const ctx = useRef<AudioContext | null>(null);
  const [state, setState] = useState<ListenState>("idle");
  const [level, setLevel] = useState(0);
  const [available, setAvailable] = useState(true);
  const busy = useRef(false);
  const stopNow = useRef<() => void>(() => {});

  const prepare = useCallback(async () => {
    if (stream.current) return true;
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      ctx.current = new AudioContext();
      return true;
    } catch {
      setAvailable(false);
      return false;
    }
  }, []);

  const listen = useCallback(async (opts: ListenOptions = {}): Promise<Blob | null> => {
    const maxMs = opts.maxMs ?? MAX_MS, endSilence = opts.endSilenceMs ?? END_SILENCE_MS, startTimeout = opts.startTimeoutMs ?? START_TIMEOUT_MS;
    if (busy.current) return null;
    if (!(await prepare()) || !stream.current || !ctx.current) return null;
    busy.current = true;
    await ctx.current.resume();
    const source = ctx.current.createMediaStreamSource(stream.current);
    const analyser = ctx.current.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);

    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream.current, mime ? { mimeType: mime } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    setState("listening");

    return new Promise(resolve => {
      const start = performance.now();
      let spokeAt = 0;
      let lastVoice = 0;
      let raf = 0;
      const finish = (keep: boolean) => {
        cancelAnimationFrame(raf);
        source.disconnect();
        setLevel(0);
        rec.onstop = () => {
          busy.current = false;
          setState(keep ? "thinking" : "idle");
          // Plain container type: Saaras rejects "audio/webm;codecs=opus".
          resolve(keep ? new Blob(chunks, { type: (rec.mimeType || "audio/webm").split(";")[0] }) : null);
        };
        rec.stop();
      };
      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += v * v;
        const rms = Math.sqrt(sum / buf.length);
        setLevel(Math.min(1, rms / 0.15));
        const now = performance.now();
        if (rms > SPEECH_RMS) {
          if (!spokeAt) spokeAt = now;
          lastVoice = now;
        }
        if (!spokeAt && now - start > startTimeout) return finish(false);
        if (spokeAt && now - lastVoice > endSilence) return finish(true);
        if (now - start > maxMs) return finish(!!spokeAt);
        raf = requestAnimationFrame(tick);
      };
      stopNow.current = () => finish(!!spokeAt);
      rec.start(100);
      tick();
    });
  }, [prepare]);

  const done = useCallback(() => setState("idle"), []);
  /** Ends the current recording now and keeps what was said (a "done talking" tap). */
  const stop = useCallback(() => stopNow.current(), []);

  useEffect(
    () => () => {
      stream.current?.getTracks().forEach(t => t.stop());
      // StrictMode runs this cleanup twice; closing a closed context throws.
      if (ctx.current && ctx.current.state !== "closed") ctx.current.close().catch(() => {});
    },
    [],
  );

  return { prepare, listen, stop, done, state, level, available };
}
