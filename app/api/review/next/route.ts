import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";

export async function GET(req: Request) {
  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const url = new URL(req.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 10), 50);
  const now = new Date().toISOString();

  const { data, error: qErr } = await supabase
    .from("vocab_srs")
    .select("due_at,interval_days,ease_factor,repetitions,vocab_items(id,french,english,example,bucket)")
    .eq("user_id", user.id)
    .lte("due_at", now)
    .order("due_at", { ascending: true })
    .limit(limit);

  if (qErr) return NextResponse.json({ error: "DB_ERROR", details: qErr.message }, { status: 500 });

  const items = (data ?? []).map((row: any) => {
    const bucket = row.vocab_items.bucket as "beginner" | "intermediate" | "expert";
    const promptType = bucket === "beginner" ? "recognition" : (bucket === "intermediate" ? "cloze" : "production");
    return { vocabItem: row.vocab_items, srs: { dueAt: row.due_at, intervalDays: row.interval_days, easeFactor: Number(row.ease_factor), repetitions: row.repetitions }, promptType };
  });

  return NextResponse.json({ items });
}
