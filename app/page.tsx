import Link from "next/link";

// Placeholder home until the real Home screen is designed (Day 3–4).
export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-5xl font-bold">
        <span style={{ color: "var(--accent)" }}>⚡</span> OneMoreSet
      </h1>
      <p className="max-w-md text-lg text-white/70">
        A workout coach that watches you, counts your reps and talks to you in your language.
      </p>
      <Link
        href="/dev/pose"
        className="rounded-full px-8 py-4 text-lg font-semibold text-black"
        style={{ background: "var(--accent)" }}
      >
        Try the squat counter
      </Link>
    </main>
  );
}
