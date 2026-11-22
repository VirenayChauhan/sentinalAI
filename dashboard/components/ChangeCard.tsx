"use client";

import { Wrench } from "lucide-react";
import type { WarEvent } from "@/lib/types";
import TechnicalDetails from "./TechnicalDetails";

function Diff({ diff }: { diff: string }) {
  return (
    <pre className="soc-scroll max-h-56 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed">
      {diff.split("\n").map((line, index) => {
        const color = line.startsWith("+")
          ? "text-emerald-300"
          : line.startsWith("-")
            ? "text-rose-300"
            : line.startsWith("@@")
              ? "text-sky-300"
              : "text-bone-faint";
        return (
          <div key={index} className={color}>
            {line || " "}
          </div>
        );
      })}
    </pre>
  );
}

export default function ChangeCard({ event }: { event?: WarEvent }) {
  return (
    <section className="panel p-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-emerald-500/30 bg-emerald-500/5 text-emerald-300">
          <Wrench className="h-4 w-4" />
        </span>
        <div>
          <p className="font-serif text-[17px] leading-tight text-bone">The fix, in plain English</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-bone-faint">What the defender changed</p>
        </div>
      </div>

      {event ? (
        <>
          <p className="mt-3 text-[12.5px] leading-relaxed text-bone-dim">
            Before, the app pasted whatever you typed straight into its database command. Now the text is sent
            separately, so quotes and SQL fragments cannot change what the command does.
          </p>
          <div className="mt-3 rounded-[5px] border border-line bg-night/60 px-3 py-2">
            <p className="font-mono text-[11px] text-bone-faint">{String(event.file ?? "app/main.py")}</p>
            <p className="mt-0.5 text-[12.5px] text-bone">{String(event.summary ?? "Harden the search query")}</p>
          </div>
          <TechnicalDetails label="View the code change">
            <Diff diff={String(event.diff ?? "")} />
          </TechnicalDetails>
        </>
      ) : (
        <p className="mt-3 text-[12.5px] leading-relaxed text-bone-faint">
          If the defender confirms an attack, the code change will appear here, with the actual diff.
        </p>
      )}
    </section>
  );
}
