import { LANGUAGES } from "@/lib/sarvam/languages";
import { removeReminder, saveReminder } from "@/lib/push/store";
import { canPush, cleanSub, sendReminder } from "@/lib/push/send";

// Morning reminder on/off. POST { sub, lang } turns it on (or updates the language),
// POST { sub, lang, test: true } sends one now, DELETE { endpoint } turns it off.
export async function POST(req: Request) {
  if (!canPush()) return Response.json({ error: "off" }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { sub?: unknown; lang?: string; test?: boolean } | null;
  const sub = cleanSub(body?.sub);
  const lang = body?.lang && body.lang in LANGUAGES ? body.lang : "en-IN";
  if (!sub) return Response.json({ error: "bad subscription" }, { status: 400 });

  if (body?.test) {
    const r = await sendReminder(sub, lang, "test");
    return Response.json({ ok: r === "ok" }, { status: r === "ok" ? 200 : 502 });
  }
  try {
    await saveReminder({ sub, lang, at: Date.now() });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "store" }, { status: 502 });
  }
}

export async function DELETE(req: Request) {
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (typeof body?.endpoint !== "string") return Response.json({ error: "bad request" }, { status: 400 });
  await removeReminder(body.endpoint).catch(() => {});
  return Response.json({ ok: true });
}
