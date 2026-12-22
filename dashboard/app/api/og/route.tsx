import { ImageResponse } from "next/og";

export const runtime = "edge";

const size = { width: 1200, height: 630 };

const SCENARIO_LABEL: Record<string, string> = {
  sqli: "SQL INJECTION",
  idor: "IDOR (BOLA)",
  traversal: "PATH TRAVERSAL",
};

function clamp01(value: string | null, min: number, max: number): number | null {
  if (!value) return null;
  const num = Number.parseFloat(value);
  if (Number.isNaN(num)) return null;
  return Math.min(max, Math.max(min, num));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawScenario = searchParams.get("scenario") ?? "sqli";
  const scenario = rawScenario in SCENARIO_LABEL ? rawScenario : "sqli";
  const winner = ["blue", "red", "draw"].includes(searchParams.get("winner") ?? "")
    ? (searchParams.get("winner") as "blue" | "red" | "draw")
    : "draw";
  const breachAt = clamp01(searchParams.get("breach_at_s"), 0, 3600);
  const remediatedIn = clamp01(searchParams.get("remediated_in_s"), 0, 3600);
  const detected = clamp01(searchParams.get("detected_s"), 0, 3600);
  const patch = ["llm", "canonical"].includes(searchParams.get("patch") ?? "")
    ? (searchParams.get("patch") as "llm" | "canonical")
    : null;

  const headline = winner === "blue" ? "The defender won." : winner === "red" ? "The attacker won." : "No clear winner.";
  const accent = winner === "blue" ? "#34d399" : winner === "red" ? "#fb7185" : "#b7af9c";
  const chip = winner === "blue" ? "DEFENDER WINS" : winner === "red" ? "ATTACKER WINS" : "NO VERDICT";

  const stat = (label: string, value: string) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 20, letterSpacing: 4, color: "#867f6d" }}>{label}</span>
      <span style={{ fontSize: 40, color: "#ede7d8" }}>{value}</span>
    </div>
  );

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
          padding: "56px 64px",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 22,
            letterSpacing: 6,
            color: "#867f6d",
          }}
        >
          <span>SENTINEL ARENA</span>
          <span style={{ color: accent }}>{chip}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 26, letterSpacing: 6, color: "#f2a93b" }}>{SCENARIO_LABEL[scenario]}</div>
          <div style={{ fontSize: 84, lineHeight: 1.02, letterSpacing: -2 }}>{headline}</div>
        </div>

        <div style={{ display: "flex", gap: 72 }}>
          {breachAt !== null ? stat("BREAK-IN", `${breachAt}s`) : stat("BREAK-IN", "none")}
          {remediatedIn !== null ? stat("FIX VERIFIED", `${remediatedIn}s`) : stat("FIX VERIFIED", "—")}
          {detected !== null ? stat("DETECTED IN", `${detected}s`) : null}
          {patch ? stat("PATCH BY", patch === "llm" ? "MODEL" : "SAFETY NET") : null}
        </div>
      </div>
    ),
    size,
  );
}
