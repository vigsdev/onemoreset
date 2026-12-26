import type { MetadataRoute } from "next";

// Lets people add OMS to their home screen and open it like an app (full screen, no browser bar).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OneMoreSet",
    short_name: "OMS",
    description: "A workout coach that counts your reps and talks to you in Tamil, Hindi, Telugu, Kannada, Malayalam or English.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#000000",
    theme_color: "#000000",
    categories: ["health", "fitness"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
