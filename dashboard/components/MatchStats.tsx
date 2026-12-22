import { Crosshair, ShieldCheck, Timer, Wrench } from "lucide-react";
import type { RunRow } from "@/components/SavedMatches";

const SCENARIO_LABEL: Record<string, string> = {
  sqli: "SQL injection",
  idor: "IDOR (BOLA)",
  traversal: "Path traversal",
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export default function MatchStats({ runs }: { runs: RunRow[] }) {
  if (runs.length === 0) return null;

  const total = runs.length;
  const blueWins = runs.filter((run) => run.winner === "blue").length;
  const winRate = Math.round((blueWins / total) * 100);
  const detectedValues = runs
    .map((run) => run.detected_s)
    .filter((value): value is number => typeof value === "number");
  const medDetected = median(detectedValues);

  const llmPatches = runs.filter((run) => run.patch_source === "llm").length;
  const safetyNetPatches = runs.filter((run) => run.patch_source === "canonical").length;
  const patchTotal = llmPatches + safetyNetPatches;
  const llmShare = patchTotal ? Math.round((llmPatches / patchTotal) * 100) : null;

  const byScenario = new Map<string, { matches: number; blueWins: number }>();
  for (const run of runs) {
    const key = run.scenario ?? "unknown";
    const entry = byScenario.get(key) ?? { matches: 0, blueWins: 0 };
    entry.matches += 1;
    if (run.winner === "blue") entry.blueWins += 1;
    byScenario.set(key, entry);
  }
  const scenarioRows = [...byScenario.entries()].sort((a, b) => b[1].matches - a[1].matches);

  const lastTen = runs.slice(0, 10).map((run) => (run.winner === "blue" ? "W" : run.winner === "red" ? "L" : "D"));

  const statCard = (icon: React.ReactNode, label: string, value: string, hint?: string) => (
    <div className="rounded-[6px] border border-line bg-coal/70 p-4">
      <div className="text-bone-faint">{icon}</div>
      <p className="mt-2 font-serif text-2xl leading-none tabular-nums text-bone">{value}</p>
      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-bone-faint">{label}</p>
      {hint ? <p className="mt-1 text-[11px] text-bone-faint">{hint}</p> : null}
    </div>
  );

  return (
    <section className="rounded-[6px] border border-line bg-coal/70 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-xl text-bone">Match statistics</h2>
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone-faint">
          {runs.filter((run) => run.llm_mode === "groq").length} live-model · {runs.filter((run) => run.llm_mode !== "groq").length} rehearsed
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statCard(<ShieldCheck className="h-4 w-4" />, "Defender win rate", `${winRate}%`, `${blueWins} of ${total} matches`)}
        {statCard(<Timer className="h-4 w-4" />, "Median detection", medDetected !== null ? `${medDetected.toFixed(2)}s` : "—", medDetected !== null ? "from first suspicious line to alert" : "no detections recorded")}
        {statCard(
          <Wrench className="h-4 w-4" />,
          "Model-authored patches",
          llmShare !== null ? `${llmShare}%` : "—",
          patchTotal
            ? `${llmPatches} model · ${safetyNetPatches} safety net${patchTotal < total ? ` (only ${patchTotal} of ${total} matches logged this)` : ""}`
            : "no patch telemetry yet",
        )}
        {statCard(
          <Crosshair className="h-4 w-4" />,
          "Recent form",
          lastTen.length ? `${lastTen.filter((m) => m === "W").length}W–${lastTen.filter((m) => m === "L").length}L` : "—",
          `over your last ${lastTen.length || 0} saved matches`,
        )}
      </div>
      <div className="mt-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone-faint">Last {lastTen.length} results</p>
        <div className="mt-2 flex gap-1.5">
          {lastTen.map((mark, index) => (
            <span
              key={index}
              className={`flex h-6 w-6 items-center justify-center rounded-[3px] font-mono text-[10px] font-semibold ${
                mark === "W"
                  ? "bg-emerald-500/15 text-emerald-300"
                  : mark === "L"
                    ? "bg-rose-500/15 text-rose-300"
                    : "bg-raised text-bone-faint"
              }`}
            >
              {mark}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-line pt-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone-faint">By scenario</p>
        <ul className="mt-2 space-y-2">
          {scenarioRows.map(([scenario, entry]) => {
            const rate = Math.round((entry.blueWins / entry.matches) * 100);
            return (
              <li key={scenario} className="flex items-center gap-3">
                <span className="w-32 truncate text-[12px] text-bone-dim">
                  {SCENARIO_LABEL[scenario] ?? scenario}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-raised">
                  <div
                    className="h-full rounded-full bg-brand"
                    style={{ width: `${Math.max(rate, entry.matches ? 4 : 0)}%` }}
                  />
                </div>
                <span className="w-24 text-right font-mono text-[11px] tabular-nums text-bone-faint">
                  {entry.blueWins}/{entry.matches} · {rate}%
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
