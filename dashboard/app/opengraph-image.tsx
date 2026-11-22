import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Sentinel Arena: an AI tries to break in, another AI stops it";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0b0b09",
          color: "#ede7d8",
          padding: "64px 72px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 24,
            letterSpacing: 6,
            color: "#867f6d",
          }}
        >
          <span>SENTINEL ARENA</span>
          <span>RED VS BLUE</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 82, lineHeight: 1.02, letterSpacing: -2 }}>An AI tries to break in.</div>
          <div style={{ fontSize: 82, lineHeight: 1.02, letterSpacing: -2, color: "#f2a93b" }}>
            Another AI stops it.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 22,
            fontSize: 26,
            letterSpacing: 4,
            color: "#b7af9c",
          }}
        >
          <span>ATTACK</span>
          <span style={{ color: "#f2a93b" }}>→</span>
          <span>DETECT</span>
          <span style={{ color: "#f2a93b" }}>→</span>
          <span>PATCH</span>
          <span style={{ color: "#f2a93b" }}>→</span>
          <span>PROVE</span>
        </div>
      </div>
    ),
    size,
  );
}
