import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Noto_Sans_Devanagari, Noto_Sans_Kannada, Noto_Sans_Malayalam, Noto_Sans_Tamil, Noto_Sans_Telugu } from "next/font/google";
import "@/components/arc/foundation.css";
import "./globals.css";

// One look on every device: Inter for English and numbers, Noto Sans for each Indian script.
// The browser picks per letter, so mixed lines ("10 squats பண்ணுங்க") work. Each script font only
// downloads when its letters appear (unicode-range), so English users never fetch Tamil.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const tamil = Noto_Sans_Tamil({ variable: "--font-noto-tamil", subsets: ["tamil"], preload: false });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-noto-devanagari", subsets: ["devanagari"], preload: false });
const telugu = Noto_Sans_Telugu({ variable: "--font-noto-telugu", subsets: ["telugu"], preload: false });
const kannada = Noto_Sans_Kannada({ variable: "--font-noto-kannada", subsets: ["kannada"], preload: false });
const malayalam = Noto_Sans_Malayalam({ variable: "--font-noto-malayalam", subsets: ["malayalam"], preload: false });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const fonts = [inter, tamil, devanagari, telugu, kannada, malayalam, geistMono].map(f => f.variable).join(" ");

export const metadata: Metadata = {
  title: "OneMoreSet",
  description: "A workout coach that watches you, counts your reps and talks to you in your language.",
  applicationName: "OneMoreSet",
  // iPhone "Add to Home Screen": opens full screen with the OMS icon.
  appleWebApp: { title: "OMS", statusBarStyle: "black" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-accent="lime"
      className={`${fonts} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
