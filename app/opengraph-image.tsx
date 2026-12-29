import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The picture shown when someone shares oms.vigs.dev on X, WhatsApp, LinkedIn or Slack.
export const alt = "OneMoreSet: a workout coach that counts your reps and talks with you in your language";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LIME = "#B8F408";

export default async function Image() {
  const logo = await readFile(join(process.cwd(), "public/brand/oms-logo-512.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;
  const pills = ["Counts your reps", "Talks back", "11 languages"];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 80px",
          gap: 64,
          background: "#000",
          backgroundImage: "radial-gradient(circle at 85% 15%, rgba(184,244,8,0.18), rgba(0,0,0,0) 55%)",
          color: "#fff",
        }}
      >
        <img src={src} width={340} height={340} alt="" />
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: 88, fontWeight: 700, letterSpacing: -2, lineHeight: 1 }}>OneMoreSet</div>
          <div style={{ fontSize: 36, color: "#c4c4c4", marginTop: 24, lineHeight: 1.3 }}>
            A workout coach in your browser that counts your reps and talks with you in your language.
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 40 }}>
            {pills.map(p => (
              <div
                key={p}
                style={{
                  display: "flex",
                  alignItems: "center",
                  lineHeight: 1,
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                  fontSize: 26,
                  padding: "10px 22px",
                  borderRadius: 999,
                  border: `2px solid ${LIME}`,
                  color: LIME,
                }}
              >
                {p}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 28, color: "#8a8a8a", marginTop: 40 }}>oms.vigs.dev</div>
        </div>
      </div>
    ),
    size,
  );
}
