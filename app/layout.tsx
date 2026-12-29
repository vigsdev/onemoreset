import type { Metadata, Viewport } from "next";
import {
  Geist_Mono,
  Inter,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_Gujarati,
  Noto_Sans_Gurmukhi,
  Noto_Sans_Kannada,
  Noto_Sans_Malayalam,
  Noto_Sans_Oriya,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
} from "next/font/google";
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
const bengali = Noto_Sans_Bengali({ variable: "--font-noto-bengali", subsets: ["bengali"], preload: false });
const gujarati = Noto_Sans_Gujarati({ variable: "--font-noto-gujarati", subsets: ["gujarati"], preload: false });
const gurmukhi = Noto_Sans_Gurmukhi({ variable: "--font-noto-gurmukhi", subsets: ["gurmukhi"], preload: false });
const oriya = Noto_Sans_Oriya({ variable: "--font-noto-oriya", subsets: ["oriya"], preload: false });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const fonts = [inter, tamil, devanagari, telugu, kannada, malayalam, bengali, gujarati, gurmukhi, oriya, geistMono].map(f => f.variable).join(" ");

const SITE = "https://oms.vigs.dev";
const DESCRIPTION =
  "A workout coach in your browser that counts your reps and talks with you in 10 Indian languages or English. It asks how you feel each morning, changes today’s plan to match and remembers you tomorrow.";

// Icons come from app/favicon.ico, app/icon.png and app/apple-icon.png; the share picture
// from app/opengraph-image.tsx. Next adds those tags itself.
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "OneMoreSet: your workout coach, in your language", template: "%s · OneMoreSet" },
  description: DESCRIPTION,
  applicationName: "OneMoreSet",
  keywords: [
    "home workout", "workout coach", "rep counter", "squats", "push-ups", "fitness habit",
    "Tamil", "Hindi", "Indian languages", "voice coach", "Sarvam AI",
  ],
  authors: [{ name: "vigsdev", url: "https://github.com/vigsdev" }],
  category: "fitness",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE,
    siteName: "OneMoreSet",
    title: "OneMoreSet: your workout coach, in your language",
    description: DESCRIPTION,
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "OneMoreSet: your workout coach, in your language",
    description: "Counts your reps, talks back in 11 languages, and checks on you every morning.",
  },
  // iPhone "Add to Home Screen": opens full screen with the OMS icon.
  appleWebApp: { title: "OMS", statusBarStyle: "black" },
  formatDetection: { telephone: false },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "OneMoreSet",
  url: SITE,
  description: DESCRIPTION,
  applicationCategory: "HealthApplication",
  operatingSystem: "Any (web browser)",
  inLanguage: ["en", "ta", "hi", "te", "kn", "ml", "bn", "mr", "gu", "pa", "or"],
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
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
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          // Tells search engines this is a free web app, not an article.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
