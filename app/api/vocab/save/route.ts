import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const Body = z.object({
  french: z.string().min(1).max(200),
  english: z.string().max(200).nullable().optional(),
  example: z.string().max(400).nullable().optional(),
  bucket: z.enum(["beginner", "intermediate", "expert"]),
  sourceMessageId: z.string().uuid().nullable().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "BAD_REQUEST", issues: parsed.error.issues }, { status: 400 });

  const { supabase, user, error } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status: 401 });

  const { french, english, example, bucket, sourceMessageId } = parsed.data;

  const { data: item, error: iErr } = await supabase
    .from("vocab_items")
    .insert({ user_id: user.id, french, english: english ?? null, example: example ?? null, bucket, source_message_id: sourceMessageId ?? null })
    .select("*")
    .single();

  if (iErr) return NextResponse.json({ error: "DB_ERROR", details: iErr.message }, { status: 500 });

  const { data: srs, error: sErr } = await supabase
    .from("vocab_srs")
    .insert({ vocab_item_id: item.id, user_id: user.id, due_at: new Date().toISOString(), interval_days: 0, ease_factor: 2.5, repetitions: 0 })
    .select("*")
    .single();

  if (sErr) return NextResponse.json({ error: "DB_ERROR", details: sErr.message }, { status: 500 });

  return NextResponse.json({ vocabItem: item, srs }, { status: 201 });
}
