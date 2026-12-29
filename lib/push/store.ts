// Who wants the morning reminder: one entry per browser, keyed by its push address.
// Saved in Upstash Redis (added from the Vercel Marketplace, which sets KV_REST_API_URL and
// KV_REST_API_TOKEN). Without it, as in local dev, entries live in memory until the server restarts.
import type { PushSubscription } from "web-push";

export type Reminder = { sub: PushSubscription; lang: string; at: number };

const KEY = "oms:push";
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const memory = new Map<string, string>();

export const hasStore = () => Boolean(URL_ && TOKEN);

async function redis(cmd: (string | number)[]): Promise<unknown> {
  const res = await fetch(URL_!, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`store ${res.status}`);
  return ((await res.json()) as { result: unknown }).result;
}

export async function saveReminder(r: Reminder) {
  const v = JSON.stringify(r);
  if (hasStore()) await redis(["HSET", KEY, r.sub.endpoint, v]);
  else memory.set(r.sub.endpoint, v);
}

export async function removeReminder(endpoint: string) {
  if (hasStore()) await redis(["HDEL", KEY, endpoint]);
  else memory.delete(endpoint);
}

export async function allReminders(): Promise<Reminder[]> {
  let values: string[];
  if (hasStore()) {
    const flat = ((await redis(["HGETALL", KEY])) as string[]) ?? [];
    values = flat.filter((_, i) => i % 2 === 1);
  } else values = [...memory.values()];
  return values.flatMap(v => {
    try {
      return [JSON.parse(v) as Reminder];
    } catch {
      return [];
    }
  });
}
