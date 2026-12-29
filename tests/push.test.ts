import { describe, expect, it } from "vitest";
import { cleanSub } from "@/lib/push/send";
import { ui } from "@/lib/i18n/ui";

describe("morning reminder", () => {
  it("keeps only a real push subscription", () => {
    const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "k", auth: "a" }, expirationTime: null, extra: 1 };
    expect(cleanSub(sub)).toEqual({ endpoint: sub.endpoint, keys: { p256dh: "k", auth: "a" } });
    expect(cleanSub({ endpoint: "http://evil", keys: { p256dh: "k", auth: "a" } })).toBeNull();
    expect(cleanSub({ endpoint: "https://x" })).toBeNull();
    expect(cleanSub(null)).toBeNull();
  });

  it("has the reminder text in every language", () => {
    for (const lang of ["en-IN", "ta-IN", "hi-IN", "te-IN", "kn-IN", "ml-IN", "bn-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN"]) {
      const t = ui(lang);
      if (lang !== "en-IN") expect(t("remind_push")).not.toBe(ui("en-IN")("remind_push"));
      expect(t("remind_title").length).toBeGreaterThan(0);
    }
  });
});
