import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Live match",
  description: "The attacker and the defender run against the sandbox in real time. Start a match and watch the request log.",
};

export default function ArenaLayout({ children }: { children: React.ReactNode }) {
  return children;
}
