import Link from "next/link";
import { EX } from "@/lib/exercises";
import { sessionMinutes, type Block } from "@/lib/progress/session";
import type { ui } from "@/lib/i18n/ui";

type T = ReturnType<typeof ui>;

/** URL that starts one block of a session. */
export const blockHref = (b: Block, lang: string) => `/workout?ex=${b.exercise}&sets=${b.sets}&reps=${b.reps}&lang=${lang}&session=1`;

/** Today's session as a list: warm-up, main, finisher, with the time it takes. */
/** `minutes`: the time they picked. Early days run shorter on purpose, and the list says so. */
export function SessionList({ t, blocks, done = [], minutes }: { t: T; blocks: Block[]; done?: boolean[]; minutes?: number }) {
  if (!blocks.length) return null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-medium uppercase tracking-wide text-white/50">{t("session_title")}</p>
        <p className="text-sm text-white/50">{t("about_min", { n: sessionMinutes(blocks) })}</p>
      </div>
      <ol className="flex flex-col gap-2">
        {blocks.map((b, i) => (
          <li
            key={`${b.role}-${b.exercise}`}
            className="flex items-center gap-4 rounded-2xl border px-4 py-3"
            style={{ borderColor: b.role === "main" ? "rgb(184 244 8 / .35)" : "rgb(255 255 255 / .08)", background: "rgb(255 255 255 / .03)" }}
          >
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-bold tabular-nums"
              style={done[i] ? { background: "var(--accent)", color: "#000" } : { background: "rgb(255 255 255 / .08)" }}
            >
              {done[i] ? "✓" : String(i + 1).padStart(2, "0")}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={`font-semibold ${done[i] ? "text-white/50 line-through" : ""}`}>{t(EX[b.exercise].label)}</span>
              <span className="text-sm text-white/50">
                {b.sets} × {b.reps} · {t(`role_${b.role}`)}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {minutes && sessionMinutes(blocks) <= minutes - 3 && <p className="text-sm text-white/45">{t("session_grows", { n: minutes })}</p>}
    </div>
  );
}

export function StartSession({ t, href, label }: { t: T; href: string; label?: string }) {
  return (
    <Link href={href} className="rounded-full px-8 py-4 text-center text-xl font-semibold text-black" style={{ background: "var(--accent)" }}>
      {label ?? t("start_session")}
    </Link>
  );
}
