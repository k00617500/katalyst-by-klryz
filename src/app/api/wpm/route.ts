import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getWpmTarget } from "@/lib/site-settings";
import { MAX_WPM, NAME_MAX, type WpmBoard } from "@/lib/typing-test";

async function readStats(target: number): Promise<WpmBoard["stats"]> {
  if (!supabase) return null;
  const table = () => supabase!.from("wpm_attempts");
  const [top, attempts, beaten] = await Promise.all([
    table().select("id, name, wpm, accuracy").order("wpm", { ascending: false }).order("accuracy", { ascending: false }).order("created_at").limit(5),
    table().select("id", { count: "exact", head: true }),
    table().select("id", { count: "exact", head: true }).gt("wpm", target),
  ]);
  if (top.error || attempts.error || beaten.error) return null;
  return { top: top.data, attempts: attempts.count ?? 0, beaten: beaten.count ?? 0 };
}

export async function GET() {
  const target = await getWpmTarget();
  const board: WpmBoard = { target, stats: await readStats(target) };
  return NextResponse.json(board, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!supabase) return new Response(null, { status: 503 });
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ").slice(0, NAME_MAX) : "";
  if (!body || !Number.isInteger(body.wpm) || body.wpm < 1 || body.wpm > MAX_WPM ||
    !Number.isInteger(body.accuracy) || body.accuracy < 0 || body.accuracy > 100) {
    return new Response(null, { status: 400 });
  }
  const { error } = await supabase.from("wpm_attempts").insert({ name: name || "Guest", wpm: body.wpm, accuracy: body.accuracy });
  return new Response(null, { status: error ? 503 : 204 });
}
