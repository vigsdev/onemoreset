// Server-side Sarvam API client. Never import this from a client component:
// SARVAM_API_KEY has no NEXT_PUBLIC_ prefix, so it is never sent to the browser.

export const SARVAM_BASE = "https://api.sarvam.ai";

export class SarvamError extends Error {
  constructor(
    message: string,
    public status: number,
    public path: string,
    public requestId?: string,
  ) {
    super(message);
    this.name = "SarvamError";
  }
}

function apiKey(): string {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set (add it to .env.local)");
  return key;
}

export function authHeaders(): Record<string, string> {
  const key = apiKey();
  return { "api-subscription-key": key, Authorization: `Bearer ${key}` };
}

export type CallLog = { product: string; path: string; ms: number; ok: boolean };

/** POST JSON to a Sarvam endpoint and return the parsed JSON response. */
export async function sarvamJson<T>(path: string, body: unknown): Promise<T> {
  const res = await withRetry(() =>
    fetch(`${SARVAM_BASE}${path}`, {
      method: "POST",
      headers: { ...authHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  return parse<T>(res, path);
}

/** POST multipart form data (used for speech-to-text uploads). */
export async function sarvamForm<T>(path: string, form: FormData): Promise<T> {
  const res = await withRetry(() =>
    fetch(`${SARVAM_BASE}${path}`, { method: "POST", headers: authHeaders(), body: form }),
  );
  return parse<T>(res, path);
}

/** Retries rate limits (429) and overloads (503) with backoff. 402 (no credits) is never retried. */
async function withRetry(send: () => Promise<Response>, attempts = 4): Promise<Response> {
  let res = await send();
  for (let i = 1; i < attempts && (res.status === 429 || res.status === 503); i++) {
    const wait = Number(res.headers.get("retry-after")) * 1000 || 800 * 2 ** (i - 1);
    await new Promise(r => setTimeout(r, wait + Math.random() * 200));
    res = await send();
  }
  return res;
}

async function parse<T>(res: Response, path: string): Promise<T> {
  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const err = (data as { error?: { message?: string; request_id?: string } })?.error;
    throw new SarvamError(
      err?.message ?? `HTTP ${res.status}: ${text.slice(0, 300)}`,
      res.status,
      path,
      err?.request_id,
    );
  }
  return data as T;
}
