import { NextResponse } from "next/server";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/shared";

export async function GET() {
  await connection();
  const configured = isSupabaseConfigured();
  return NextResponse.json(
    {
      status: configured ? "ready" : "configuration_required",
      databaseConfigured: configured,
    },
    { status: configured ? 200 : 503 },
  );
}
