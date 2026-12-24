"use client";

import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

// Pinned to the installed @mediapipe/tasks-vision version (package.json).
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let pending: Promise<PoseLandmarker> | null = null;

/** Loads the pose model once; later calls reuse it. Start early to hide the download. */
export function loadLandmarker(): Promise<PoseLandmarker> {
  if (!pending) {
    pending = (async () => {
      const files = await FilesetResolver.forVisionTasks(WASM_URL);
      const create = (delegate: "GPU" | "CPU") =>
        PoseLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: "VIDEO",
          numPoses: 1,
        });
      try {
        return await create("GPU");
      } catch {
        return await create("CPU");
      }
    })();
    pending.catch(() => (pending = null));
  }
  return pending;
}
