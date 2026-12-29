import { allReminders, removeReminder } from "@/lib/push/store";
import { sendReminder } from "@/lib/push/send";

// Every morning (vercel.json, about 7 AM India time) Vercel calls this with the CRON_SECRET,
// and Anna's check-in goes out to everyone who turned the reminder on.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const list = await allReminders();
  const results = await Promise.all(
    list.map(async r => {
      const res = await sendReminder(r.sub, r.lang, "morning");
      if (res === "gone") await removeReminder(r.sub.endpoint).catch(() => {});
      return res;
    }),
  );
  const count = (k: string) => results.filter(r => r === k).length;
  return Response.json({ sent: count("ok"), gone: count("gone"), failed: count("fail") });
}
