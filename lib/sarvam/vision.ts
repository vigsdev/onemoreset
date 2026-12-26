import { SARVAM_BASE, SarvamError } from "./client";

// Sarvam Vision, through Document AI's Extract job: send a photo and a schema,
// wait for the job, read back the fields and where on the photo each was found.
export const VISION_MODEL = "sarvam-vision-v1";

const DONE = ["completed", "partially_completed", "failed", "rejected"];

function key() {
  const k = process.env.SARVAM_API_KEY;
  if (!k) throw new Error("SARVAM_API_KEY is not set (add it to .env.local)");
  return k;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  // Document AI takes only the subscription key header, not Bearer.
  const res = await fetch(`${SARVAM_BASE}${path}`, { ...init, headers: { "api-subscription-key": key() } });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new SarvamError(data?.message ?? data?.detail ?? `HTTP ${res.status}`, res.status, path, data?.request_id);
  return data as T;
}

export type Extracted<T> = {
  result: Partial<T>;
  annotations: Partial<Record<keyof T, { confidence: number; sources?: { bbox_norm?: number[] }[] }>>;
  ms: number;
};

/** Run one Extract job on an image and wait for it (about 4 s for a label). */
export async function extract<T>(opts: {
  image: Blob;
  filename: string;
  schema: Record<string, unknown>;
  instructions?: string;
  language?: string;
  timeoutMs?: number;
}): Promise<Extracted<T>> {
  const t0 = Date.now();
  const form = new FormData();
  form.append("file", opts.image, opts.filename);
  form.append("schema", JSON.stringify(opts.schema));
  form.append("model", VISION_MODEL);
  form.append("language", opts.language ?? "en-IN");
  if (opts.instructions) form.append("instructions", opts.instructions);
  const job = await call<{ job_id: string }>("/doc-ai/v1/job/extract", { method: "POST", body: form });

  const deadline = t0 + (opts.timeoutMs ?? 25_000);
  let status = "pending";
  while (!DONE.includes(status)) {
    if (Date.now() > deadline) throw new SarvamError("timed out", 504, "/doc-ai/v1/job/status");
    await new Promise(r => setTimeout(r, 900));
    status = (await call<{ status: string }>(`/doc-ai/v1/job/${job.job_id}/status`)).status;
  }
  if (status === "failed" || status === "rejected") throw new SarvamError(`job ${status}`, 422, "/doc-ai/v1/job/status");
  const r = await call<{ result?: Partial<T>; annotations?: Extracted<T>["annotations"] }>(`/doc-ai/v1/job/${job.job_id}/results`);
  return { result: r.result ?? {}, annotations: r.annotations ?? {}, ms: Date.now() - t0 };
}
