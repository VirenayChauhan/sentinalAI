import { cookies } from "next/headers";
import ArenaClient from "./ArenaClient";
import type { ArenaTheme } from "@/components/ArenaBackdrop";

export const dynamic = "force-dynamic";

export default function ArenaPage() {
  const stored = cookies().get("arena-theme")?.value;
  const initialTheme: ArenaTheme = stored === "light" ? "light" : "dark";
  return <ArenaClient initialTheme={initialTheme} />;
}
