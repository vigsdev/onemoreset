import { NextResponse, type NextRequest } from "next/server";

// The coach's API routes spend Sarvam credits, so on the public site they only answer
// the app's own pages and a limited number of calls per visitor. Per instance and in
// memory: a speed bump against scripts, not a full rate limiter.
const WINDOW_MS = 10 * 60_000;
const MAX_CALLS = 60; // a full workout with replies uses about 15
const hits = new Map<string, { n: number; since: number }>();

export function proxy(req: NextRequest) {
  if (process.env.NODE_ENV !== "production") return NextResponse.next();
  // The morning reminder job is called by Vercel, not a page; it checks its own secret.
  if (req.nextUrl.pathname.startsWith("/api/cron/")) return NextResponse.next();

  // Browsers send this on fetch(); "same-origin" means the call came from our own pages.
  if (req.headers.get("sec-fetch-site") !== "same-origin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.since > WINDOW_MS) hits.set(ip, { n: 1, since: now });
  else if (++h.n > MAX_CALLS) return NextResponse.json({ error: "slow down" }, { status: 429 });
  if (hits.size > 5000) hits.clear();

  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
