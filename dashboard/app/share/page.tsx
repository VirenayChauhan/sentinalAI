import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://sentinal-ai-delta.vercel.app";

const SCENARIO_LABEL: Record<string, string> = {
  sqli: "SQL injection",
  idor: "IDOR (BOLA)",
  traversal: "Path traversal",
};

type ShareParams = {
  scenario: string;
  winner: "blue" | "red" | "draw";
  breach_at_s: number | null;
  remediated_in_s: number | null;
  detected_s: number | null;
  patch: "llm" | "canonical" | null;
};

function parse(searchParams: Record<string, string | string[] | undefined>): ShareParams {
  const get = (key: string) =>
    typeof searchParams[key] === "string" ? (searchParams[key] as string) : null;
  const num = (key: string) => {
    const value = Number.parseFloat(get(key) ?? "");
    return Number.isFinite(value) && value >= 0 && value <= 3600 ? Math.round(value * 10) / 10 : null;
  };
  const scenario = get("scenario") ?? "sqli";
  const winner = get("winner");
  return {
    scenario: scenario in SCENARIO_LABEL ? scenario : "sqli",
    winner: winner === "blue" || winner === "red" ? winner : "draw",
    breach_at_s: num("breach_at_s"),
    remediated_in_s: num("remediated_in_s"),
    detected_s: num("detected_s"),
    patch: get("patch") === "llm" || get("patch") === "canonical" ? (get("patch") as "llm" | "canonical") : null,
  };
}

function ogQuery(params: ShareParams): string {
  const query = new URLSearchParams();
  query.set("scenario", params.scenario);
  query.set("winner", params.winner);
  if (params.breach_at_s !== null) query.set("breach_at_s", String(params.breach_at_s));
  if (params.remediated_in_s !== null) query.set("remediated_in_s", String(params.remediated_in_s));
  if (params.detected_s !== null) query.set("detected_s", String(params.detected_s));
  if (params.patch) query.set("patch", params.patch);
  return query.toString();
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}): Promise<Metadata> {
  const params = parse(searchParams);
  const ogImage = `${SITE}/api/og?${ogQuery(params)}`;
  const headline =
    params.winner === "blue"
      ? "The defender won the match"
      : params.winner === "red"
        ? "The attacker won the match"
        : "No verdict";
  return {
    title: `SentinelArena — ${SCENARIO_LABEL[params.scenario]} result`,
    description: `${headline} (${SCENARIO_LABEL[params.scenario]}). An autonomous AI attacker vs an autonomous AI defender, live on SentinelArena.`,
    openGraph: {
      title: `SentinelArena — ${SCENARIO_LABEL[params.scenario]}`,
      description: headline,
      images: [{ url: ogImage, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      images: [ogImage],
    },
  };
}

export default function SharePage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const params = parse(searchParams);
  const isBlue = params.winner === "blue";
  const isRed = params.winner === "red";
  const shell = isBlue
    ? "border-emerald-500/30 bg-emerald-500/[0.04]"
    : isRed
      ? "border-rose-500/30 bg-rose-500/[0.04]"
      : "border-line bg-coal/60";
  const stampTone = isBlue ? "text-emerald-300" : isRed ? "text-rose-300" : "text-bone-dim";
  const headline = isBlue ? "The defender won" : isRed ? "The attacker won" : "No clear winner";

  const rows: { label: string; value: string }[] = [
    { label: "Scenario", value: SCENARIO_LABEL[params.scenario] },
    params.breach_at_s !== null
      ? { label: "Break-in", value: `${params.breach_at_s}s` }
      : { label: "Break-in", value: "none" },
    params.remediated_in_s !== null ? { label: "Fix verified", value: `${params.remediated_in_s}s` } : null,
    params.detected_s !== null ? { label: "Detected in", value: `${params.detected_s}s` } : null,
    params.patch
      ? { label: "Patch written by", value: params.patch === "llm" ? "the model" : "the safety-net fix" }
      : null,
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <main className="mx-auto flex min-h-[72vh] w-full max-w-3xl flex-col items-center justify-center px-4 py-16">
      <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-bone-faint">
        <span className="h-px w-8 bg-brand" />
        Shared match
      </p>

      <div className={`mt-4 w-full rounded-[6px] border p-6 sm:p-8 ${shell}`}>
        <span className={`stamp inline-flex ${stampTone}`}>
          {isBlue ? "defender wins" : isRed ? "attacker wins" : "no verdict"}
        </span>
        <h1 className="mt-3 font-serif text-4xl leading-[1.05] text-bone">{headline}</h1>
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line/60 pt-5 sm:grid-cols-3">
          {rows.map((row) => (
            <div key={row.label}>
              <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-bone-faint">{row.label}</dt>
              <dd className="mt-1 text-lg text-bone">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="mt-6 max-w-md text-center text-[14px] leading-relaxed text-bone-dim">
        Two autonomous AI agents: one attacks a deliberately vulnerable app, the other detects, patches and
        proves the fix — live.
      </p>
      <Link
        href="/arena"
        className="ignite mt-6 inline-flex items-center gap-2 rounded-[5px] bg-brand px-5 py-2.5 text-sm font-semibold text-[#181610] transition hover:bg-brand-strong"
      >
        Run the arena yourself
      </Link>
    </main>
  );
}
