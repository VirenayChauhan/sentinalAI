"use client";

import { Printer } from "lucide-react";

export default function PrintButton({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`inline-flex items-center gap-2 rounded-[5px] border border-line px-3.5 py-2 text-sm text-bone-dim transition hover:border-bone-faint hover:text-bone ${className}`}
      title="Print a one-page match record for your applications or portfolio"
    >
      <Printer className="h-4 w-4" />
      Download report
    </button>
  );
}
