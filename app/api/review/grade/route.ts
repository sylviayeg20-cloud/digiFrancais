import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { updateSrs } from "@/lib/srs";

const Body = z.object({
  vocabItemId: z.string().uuid(),
  result: z.enum(["correct", "incorrect"]),
  confidence: z.number().int().min(1).max(4).nullable().optional(),
  responseMs: z.number().int().min(0).max(600000).nullable().optional(),
  promptType: z.enum(["recognition", "cloze", "production"]).optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const { vocabItemId, result, confidence, responseMs, promptType } = parsed.data;
  const correct = result === "correct";

  const { data: current, error: cErr } = await supabase
    .from("vocab_srs")
    .select("due_at,interval_days,ease_factor,repetitions")
    .eq("user_id", user.id)
    .eq("vocab_item_id", vocabItemId)
    .single();

  if (cErr) return NextResponse.json({ error: "DB_ERROR", details: cErr.message }, { status: 500 });

  const next = updateSrs(
    { due_at: current.due_at, interval_days: current.interval_days, ease_factor: Number(current.ease_factor), repetitions: current.repetitions },
    correct,
    confidence ?? null
  );

  const now = new Date().toISOString();

  const { error: uErr } = await supabase.from("vocab_srs").update({
    due_at: next.due_at,
    interval_days: next.interval_days,
    ease_factor: next.ease_factor,
    repetitions: next.repetitions,
    last_reviewed_at: now,
    last_result: correct,
    last_confidence: confidence ?? null,
  }).eq("user_id", user.id).eq("vocab_item_id", vocabItemId);

  const { error: logErr } = await supabase.from("review_logs").insert({
    user_id: user.id,
    vocab_item_id: vocabItemId,
    result: correct,
    confidence: confidence ?? null,
    response_ms: responseMs ?? null,
    prompt_type: promptType ?? null,
  });

  if (uErr || logErr) return NextResponse.json({ error: "DB_ERROR", details: (uErr ?? logErr)?.message }, { status: 500 });

  return NextResponse.json({ srs: { dueAt: next.due_at, intervalDays: next.interval_days, easeFactor: next.ease_factor, repetitions: next.repetitions, lastReviewedAt: now, lastResult: correct } });
}
