import webpush, { type PushSubscription } from "web-push";
import { ui } from "@/lib/i18n/ui";

const PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const PRIVATE = process.env.VAPID_PRIVATE_KEY;
let ready = false;

export const canPush = () => Boolean(PUBLIC && PRIVATE);

/** Sends the morning check-in (or the test) in the user's language. Returns "gone" when the browser has dropped the subscription. */
export async function sendReminder(sub: PushSubscription, lang: string, kind: "morning" | "test"): Promise<"ok" | "gone" | "fail"> {
  if (!canPush()) return "fail";
  if (!ready) {
    webpush.setVapidDetails("https://oms.vigs.dev", PUBLIC!, PRIVATE!);
    ready = true;
  }
  const t = ui(lang);
  const payload = JSON.stringify({ title: "OneMoreSet", body: t(kind === "test" ? "remind_test_push" : "remind_push"), url: "/" });
  try {
    await webpush.sendNotification(sub, payload, { TTL: 6 * 3600, urgency: "normal" });
    return "ok";
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    return code === 404 || code === 410 ? "gone" : "fail";
  }
}

/** A subscription as the browser serialises it; anything else is rejected. */
export function cleanSub(x: unknown): PushSubscription | null {
  const s = x as PushSubscription | null;
  if (!s || typeof s.endpoint !== "string" || !s.endpoint.startsWith("https://") || s.endpoint.length > 1000) return null;
  if (typeof s.keys?.p256dh !== "string" || typeof s.keys?.auth !== "string") return null;
  return { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } };
}
