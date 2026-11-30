import { ImageResponse } from "next/og";
import { logoSvgString } from "@/components/brand/logo-geometry";

export const alt = "DOOMARKET — Launch in the dark.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const mark = `data:image/svg+xml;base64,${Buffer.from(logoSvgString({ outline: "rgba(167,139,250,0.35)" })).toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 56,
          background: "#0A0A0B",
          backgroundImage:
            "radial-gradient(circle at 30% 50%, rgba(124,58,237,0.35) 0%, rgba(124,58,237,0.08) 35%, rgba(10,10,11,0) 60%)",
          color: "#FFFFFF",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={mark} width={380} height={380} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 112, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>DOOMARKET</div>
          <div style={{ marginTop: 24, fontSize: 44, color: "#A78BFA", textShadow: "0 0 24px rgba(124,58,237,0.8)" }}>
            Launch in the dark.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
