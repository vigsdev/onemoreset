import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";

/** The bar at the top of every screen: the logo (home), and whatever the page puts on the right. */
export function NavBar({ right }: { right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/85 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="text-[1.375rem] font-bold tracking-tight" aria-label="OneMoreSet home">
          <Logo size={46} nameClass="hidden min-[420px]:inline" />
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">{right}</div>
      </div>
    </header>
  );
}

/** Page width and padding shared by every screen under the nav bar. */
export const PAGE = "mx-auto w-full max-w-6xl px-5 py-6 sm:px-8 lg:py-10";
