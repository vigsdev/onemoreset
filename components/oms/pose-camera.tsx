"use client";

import { useEffect, useRef, useState } from "react";
import { loadLandmarker } from "@/lib/pose/landmarker";
import { BONES, LM, type Landmark } from "@/lib/pose/landmarks";
import type { EngineEvent, EngineFrame, RepEngine } from "@/lib/pose/engines/types";

export type CameraStatus = "loading" | "denied" | "unsupported" | "error" | "running";

type Props = {
  engine: RepEngine;
  onFrame?: (frame: EngineFrame) => void;
  onEvent?: (event: EngineEvent) => void;
  onStatus?: (status: CameraStatus, message?: string) => void;
  /** Which joint gets the angle chip (e.g. knees for squats). */
  angleJoints?: number[];
  /** Draw the tracked body lines over the video. Counting works the same either way. */
  skeleton?: boolean;
};

const ACCENT = "#b8f408";
const KNEES = [LM.leftKnee, LM.rightKnee];
const GOOD = "#3ddc84";
const BAD = "#ff5a4f";

export function PoseCamera({ engine, onFrame, onEvent, onStatus, angleJoints = KNEES, skeleton = true }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Callbacks and options live in a ref so a parent re-render (e.g. on every rep) never restarts the camera.
  const cb = useRef({ onFrame, onEvent, onStatus, angleJoints });
  const [status, setStatus] = useState<CameraStatus>("loading");

  useEffect(() => {
    cb.current = { onFrame, onEvent, onStatus, angleJoints };
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    const report = (s: CameraStatus, m?: string) => {
      setStatus(s);
      cb.current.onStatus?.(s, m);
    };

    (async () => {
      // Missing in insecure (http) pages and some in-app browsers.
      if (!navigator.mediaDevices?.getUserMedia) return report("unsupported");
      try {
        const [media, landmarker] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          }),
          loadLandmarker(),
        ]);
        if (stopped) return media.getTracks().forEach(t => t.stop());
        stream = media;
        const video = videoRef.current!;
        video.srcObject = media;
        await video.play();
        report("running");

        let lastVideoTime = -1;
        const loop = () => {
          if (stopped) return;
          raf = requestAnimationFrame(loop);
          if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
          lastVideoTime = video.currentTime;
          const now = performance.now();
          const result = landmarker.detectForVideo(video, now);
          const landmarks = (result.landmarks[0] ?? []) as Landmark[];
          const frame = engine.update(landmarks, now);
          draw(canvasRef.current, video, landmarks, frame, cb.current.angleJoints);
          cb.current.onFrame?.(frame);
          frame.events.forEach(e => cb.current.onEvent?.(e));
        };
        loop();
      } catch (e) {
        const err = e as DOMException;
        if (err?.name === "NotAllowedError") report("denied", "Camera permission was denied.");
        else {
          console.error("[camera]", e);
          report("error", err?.message ?? String(e));
        }
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, [engine]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-black" data-status={status}>
      {/* Mirrored like a selfie view; the canvas is mirrored the same way so the skeleton lines up. */}
      <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
      <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full -scale-x-100 object-cover ${skeleton ? "" : "invisible"}`} />
    </div>
  );
}

function draw(
  canvas: HTMLCanvasElement | null,
  video: HTMLVideoElement,
  lm: Landmark[],
  frame: EngineFrame,
  angleJoints: number[],
) {
  if (!canvas) return;
  const w = video.videoWidth, h = video.videoHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);
  if (!lm.length) return;

  const ok = (p?: Landmark) => !!p && (p.visibility ?? 1) > 0.5;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(3, w / 300);
  ctx.strokeStyle = ACCENT;
  ctx.shadowColor = ACCENT;
  ctx.shadowBlur = 12;
  for (const [a, b] of BONES) {
    if (!ok(lm[a]) || !ok(lm[b])) continue;
    ctx.beginPath();
    ctx.moveTo(lm[a].x * w, lm[a].y * h);
    ctx.lineTo(lm[b].x * w, lm[b].y * h);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff";
  for (const [a, b] of BONES)
    for (const i of [a, b])
      if (ok(lm[i])) {
        ctx.beginPath();
        ctx.arc(lm[i].x * w, lm[i].y * h, ctx.lineWidth * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

  // Angle chip next to the most visible tracked joint. Text is drawn un-mirrored.
  if (frame.angle === null) return;
  const joint = angleJoints.map(i => lm[i]).filter(ok).sort((p, q) => (q.visibility ?? 1) - (p.visibility ?? 1))[0];
  if (!joint) return;
  const label = `${Math.round(frame.angle)}°`;
  const fs = Math.max(18, w / 45);
  ctx.save();
  ctx.translate(joint.x * w, joint.y * h);
  ctx.scale(-1, 1);
  ctx.font = `600 ${fs}px ui-sans-serif, system-ui`;
  const tw = ctx.measureText(label).width;
  const px = fs * 0.5, bw = tw + px * 2, bh = fs * 1.6;
  const x = fs * 0.8, y = -bh / 2;
  ctx.fillStyle = "rgba(10,10,10,0.75)";
  ctx.strokeStyle = frame.depthReached ? GOOD : BAD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, bw, bh, bh / 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = frame.depthReached ? GOOD : "#fff";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + px, 0);
  ctx.restore();
}
