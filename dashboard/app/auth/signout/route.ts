import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = createSupabaseServerClient();
  if (supabase) await supabase.auth.signOut();
  return NextResponse.redirect(`${new URL(request.url).origin}/`, { status: 303 });
}
